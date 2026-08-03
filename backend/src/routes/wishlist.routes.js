const express = require('express');
const router = express.Router();
const { getWishlist, getWishlistListings, addToWishlist, removeFromWishlist } = require('../controllers/wishlist.controller');

router.get('/listings', getWishlistListings);
router.get('/', getWishlist);
router.post('/', addToWishlist);
router.delete('/', removeFromWishlist);

module.exports = router;
