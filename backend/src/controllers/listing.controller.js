'use strict';

const listingService = require('../services/listing.service');
const { emitListingUpdated } = require('../config/socket');

const REQUIRED_TEXT_FIELDS = ['title', 'description', 'category', 'condition'];

function parsePrice(value) {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? price : null;
}

function validateListingPayload(body = {}, { priceOnly = false } = {}) {
  const price = parsePrice(body.price);
  if (price === null) {
    return { error: 'Price must be a positive number' };
  }

  if (priceOnly) {
    return { value: { price, priceOnly: true } };
  }

  const missingField = REQUIRED_TEXT_FIELDS.find(
    (field) => typeof body[field] !== 'string' || !body[field].trim()
  );

  if (missingField) {
    return { error: `${missingField} is required` };
  }

  return {
    value: {
      ...body,
      title: body.title.trim(),
      description: body.description.trim(),
      category: body.category.trim(),
      condition: body.condition.trim(),
      courseCode: typeof body.courseCode === 'string' ? body.courseCode.trim() : body.courseCode,
      price,
      priceOnly: false,
    },
  };
}

const pushListingLiveUpdate = (listing, options) => {
  if (listing) emitListingUpdated(listing, options);
};

const getListing = async (req, res) => {
  try {
    const listing = await listingService.getListingById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    return res.json(listing);
  } catch (err) {
    console.error('Get listing error:', err);
    return res.status(500).json({ error: 'Failed to fetch listing' });
  }
};

const getAllListings = async (req, res) => {
  try {
    const { seller_id: sellerId } = req.query;
    const listings = sellerId
      ? await listingService.getListingsBySeller(sellerId)
      : await listingService.getAllListings();
    return res.json(listings);
  } catch (err) {
    console.error('Get listings error:', err);
    return res.status(500).json({ error: 'Failed to fetch listings' });
  }
};

const createListing = async (req, res) => {
  try {
    const { sellerId } = req.body || {};
    if (!sellerId) {
      return res.status(400).json({ error: 'sellerId is required' });
    }

    const parsed = validateListingPayload(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const listing = await listingService.createListing({
      sellerId,
      ...parsed.value,
    });
    pushListingLiveUpdate(listing);
    return res.status(201).json(listing);
  } catch (err) {
    console.error('Create listing error:', err);
    return res.status(500).json({ error: 'Failed to create listing' });
  }
};

const updateListing = async (req, res) => {
  try {
    const priceOnly = req.body?.priceOnly === true;
    const parsed = validateListingPayload(req.body, { priceOnly });
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const listing = await listingService.updateListing(req.params.id, parsed.value);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });

    pushListingLiveUpdate(listing);
    return res.json(listing);
  } catch (err) {
    console.error('Update listing error:', err);
    return res.status(500).json({ error: 'Failed to update listing' });
  }
};

const updateListingStatus = async (req, res) => {
  try {
    const { status, rejectionReasons } = req.body || {};
    const allowed = ['pending', 'approved', 'rejected', 'sold', 'removed'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const listing = await listingService.updateListingStatus(req.params.id, status, rejectionReasons);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });

    pushListingLiveUpdate(listing);
    return res.json(listing);
  } catch (err) {
    console.error('Update listing status error:', err);
    return res.status(500).json({ error: 'Failed to update listing status' });
  }
};

const deleteListing = async (req, res) => {
  try {
    const { sellerId } = req.body || {};
    const listing = await listingService.getListingById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (sellerId && String(listing.sellerId) !== String(sellerId)) {
      return res.status(403).json({ error: 'You do not own this listing' });
    }

    await listingService.deleteListing(req.params.id);
    pushListingLiveUpdate(listing, { deleted: true });
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete listing error:', err);
    return res.status(500).json({ error: 'Failed to delete listing' });
  }
};

module.exports = {
  getListing,
  getAllListings,
  createListing,
  updateListing,
  updateListingStatus,
  deleteListing,
};
