'use strict';

const searchService = require('../services/search.service');

const formatRow = (row) => ({
  id: String(row.listing_id),
  title: row.title,
  description: row.description,
  price: Number(row.price),
  category: row.category_name,
  images: row.image_paths?.length
    ? row.image_paths
    : [row.file_path || 'https://placehold.co/800x600?text=No+Image'],
  sellerId: String(row.seller_id),
  sellerName: row.seller_name || row.seller_email,
  sellerEmail: row.seller_email,
  location: row.location || 'SFSU Campus',
  condition: row.condition_label || 'Used',
  courseCode: row.course_label || undefined,
  status: row.listing_status,
  createdAt: row.created_at,
});

const searchListings = async (req, res) => {
  try {
    const keyword = String(req.query.q || req.query.keyword || '').trim();
    const category = String(req.query.category || '').trim();

    if (keyword.length > 100 || category.length > 100) {
      return res.status(400).json({ error: 'Search parameters must be 100 characters or fewer' });
    }

    const results = await searchService(keyword, category);
    return res.json(results.map(formatRow));
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Search failed' });
  }
};

module.exports = { searchListings };
