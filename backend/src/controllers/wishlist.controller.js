const wishlistService = require('../services/wishlist.service');
const listingService = require('../services/listing.service');

const getWishlistListings = async (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) return res.status(400).json({ error: 'user_id required' });
    const listings = await listingService.getListingsForWishlistUser(user_id);
    res.json(listings);
  } catch (err) {
    console.error('Get wishlist listings error:', err);
    res.status(500).json({ error: 'Failed to get wishlist listings' });
  }
};

const getWishlist = async (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) return res.status(400).json({ error: 'user_id required' });
    const ids = await wishlistService.getWishlist(user_id);
    res.json(ids);
  } catch (err) {
    console.error('Get wishlist error:', err);
    res.status(500).json({ error: 'Failed to get wishlist' });
  }
};

const addToWishlist = async (req, res) => {
  try {
    const { userId, listingId } = req.body;
    if (!userId || !listingId) return res.status(400).json({ error: 'userId and listingId required' });
    await wishlistService.addToWishlist(userId, listingId);
    res.json({ success: true });
  } catch (err) {
    console.error('Add wishlist error:', err);
    res.status(500).json({ error: 'Failed to add to wishlist' });
  }
};

const removeFromWishlist = async (req, res) => {
  try {
    const { userId, listingId } = req.body;
    if (!userId || !listingId) return res.status(400).json({ error: 'userId and listingId required' });
    await wishlistService.removeFromWishlist(userId, listingId);
    res.json({ success: true });
  } catch (err) {
    console.error('Remove wishlist error:', err);
    res.status(500).json({ error: 'Failed to remove from wishlist' });
  }
};

module.exports = { getWishlist, getWishlistListings, addToWishlist, removeFromWishlist };
