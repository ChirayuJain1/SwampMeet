const express = require('express');
const router = express.Router();
const { getMessages, getAdminMessages, sendMessage, sendAdminReply, sendSupportMessage, markAsRead, deleteConversation, deleteMessage } = require('../controllers/message.controller');

router.get('/', getMessages);
router.get('/admin', getAdminMessages);
router.post('/', sendMessage);
router.post('/admin-reply', sendAdminReply);
router.post('/support', sendSupportMessage);
router.patch('/:id/read', markAsRead);
router.delete('/conversation', deleteConversation);
router.delete('/:id', deleteMessage);

module.exports = router;
