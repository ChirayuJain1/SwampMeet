'use strict';

const express = require('express');
const router = express.Router();

router.use('/health', require('./health.routes'));
router.use('/auth', require('./auth.routes'));
router.use('/listings', require('./listing.routes'));
router.use('/search', require('./search.routes'));
router.use('/categories', require('./category.routes'));
router.use('/messages', require('./message.routes'));
router.use('/wishlists', require('./wishlist.routes'));
router.use('/users', require('./user.routes'));
router.use('/upload', require('./upload.routes'));

module.exports = router;
