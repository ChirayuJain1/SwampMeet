const messageService = require('../services/message.service');
const { emitMessageToUsers, emitMessageDeletedToUsers } = require('../config/socket');

const getMessages = async (req, res) => {
  try {
    const { user_id } = req.query;

    if (!user_id) {
      return res.status(400).json({ error: 'user_id query param required' });
    }

    const messages = await messageService.getMessagesForUser(user_id);
    res.json(messages);
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
};

const getAdminMessages = async (req, res) => {
  try {
    const messages = await messageService.getMessagesForAdmin();
    res.json(messages);
  } catch (err) {
    console.error('Get admin messages error:', err);
    res.status(500).json({ error: 'Failed to fetch admin messages' });
  }
};

const sendMessage = async (req, res) => {
  try {
    const { senderId, recipientId, listingId, content } = req.body;

    if (!senderId || !recipientId || !content?.trim()) {
      return res.status(400).json({
        error: 'senderId, recipientId, and content are required',
      });
    }

    const message = await messageService.sendMessage({
      senderId,
      recipientId,
      listingId: listingId || null,
      content: content.trim(),
    });

    emitMessageToUsers(message);

    res.status(201).json(message);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
};

const markAsRead = async (req, res) => {
  try {
    await messageService.markMessageAsRead(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error('Mark read error:', err);
    res.status(500).json({ error: 'Failed to mark message as read' });
  }
};

const deleteConversation = async (req, res) => {
  try {
    const { userId, otherUserId, listingId } = req.body;

    if (!userId || !otherUserId) {
      return res.status(400).json({
        error: 'userId and otherUserId are required',
      });
    }

    await messageService.deleteConversation(userId, otherUserId, listingId);
    res.json({ success: true });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Delete conversation error:', err);
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    const message = await messageService.deleteMessage(req.params.id, userId);
    emitMessageDeletedToUsers(message);
    res.json(message);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Delete message error:', err);
    res.status(500).json({ error: 'Failed to delete message' });
  }
};

const sendAdminReply = async (req, res) => {
  try {
    const { adminId, recipientId, content } = req.body;
    if (!adminId || !recipientId || !content?.trim()) {
      return res.status(400).json({ error: 'adminId, recipientId, and content are required' });
    }
    const message = await messageService.sendAdminReply({ adminId, recipientId, content: content.trim() });
    emitMessageToUsers(message);
    res.status(201).json(message);
  } catch (err) {
    console.error('Send admin reply error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to send reply' });
  }
};

const sendSupportMessage = async (req, res) => {
  try {
    const { senderId, content, source } = req.body;
    if (!senderId || !content?.trim()) {
      return res.status(400).json({ error: 'senderId and content are required' });
    }
    const message = await messageService.sendSupportMessage({ senderId, content: content.trim(), source });
    emitMessageToUsers(message);
    res.status(201).json(message);
  } catch (err) {
    console.error('Send support message error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to send support message' });
  }
};

module.exports = { getMessages, getAdminMessages, sendMessage, sendAdminReply, sendSupportMessage, markAsRead, deleteConversation, deleteMessage };
