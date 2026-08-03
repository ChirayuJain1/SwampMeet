const express = require('express');
const router = express.Router();
const { getListing, getAllListings, createListing, updateListing, updateListingStatus, deleteListing } = require('../controllers/listing.controller');

router.get('/', getAllListings);
router.get('/:id', getListing);
router.post('/', createListing);
router.put('/:id', updateListing);
router.patch('/:id/status', updateListingStatus);
router.delete('/:id', deleteListing);

module.exports = router;
