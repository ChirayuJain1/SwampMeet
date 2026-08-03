const db = require('../config/db');

const getWishlist = async (userId) => {
  const [rows] = await db.execute(
    'SELECT listing_id FROM wishlists WHERE user_id = ? ORDER BY date_saved DESC',
    [userId]
  );
  return rows.map(r => String(r.listing_id));
};

const addToWishlist = async (userId, listingId) => {
  await db.execute(
    'INSERT IGNORE INTO wishlists (user_id, listing_id) VALUES (?, ?)',
    [userId, listingId]
  );
};

const removeFromWishlist = async (userId, listingId) => {
  await db.execute(
    'DELETE FROM wishlists WHERE user_id = ? AND listing_id = ?',
    [userId, listingId]
  );
};

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
