const db = require('../config/db');

const formatMessage = (row) => ({
  id: String(row.message_id),
  senderId: String(row.sender_id),
  senderName: row.sender_name || row.sender_email,
  senderEmail: row.sender_email,
  senderRole: row.sender_role,
  recipientId: String(row.receiver_id),
  recipientName: row.recipient_name || row.recipient_email,
  recipientEmail: row.recipient_email,
  recipientRole: row.recipient_role,
  itemId: row.listing_id ? String(row.listing_id) : null,
  itemTitle: row.listing_title || 'Direct Message',
  listingSellerId: row.listing_seller_id ? String(row.listing_seller_id) : null,
  content: row.is_deleted ? 'This message has been deleted.' : row.content,
  isDeleted: row.is_deleted === 1,
  read: row.is_read === 1,
  createdAt: row.created_at,
});

const MESSAGE_SELECT = `
  SELECT
    m.message_id, m.sender_id, m.receiver_id, m.listing_id,
    m.content, m.is_read, m.is_deleted, m.created_at,
    s.display_name AS sender_name,   s.email_address AS sender_email, s.user_role AS sender_role,
    r.display_name AS recipient_name, r.email_address AS recipient_email, r.user_role AS recipient_role,
    l.title AS listing_title,
    l.seller_id AS listing_seller_id
  FROM messages m
  JOIN users s ON m.sender_id   = s.user_id
  JOIN users r ON m.receiver_id = r.user_id
  LEFT JOIN listings l ON m.listing_id = l.listing_id
`;

const assertMarketplaceMessaging = async (senderId, recipientId) => {
  const [rows] = await db.execute(
    'SELECT user_id, user_role FROM users WHERE user_id IN (?, ?)',
    [senderId, recipientId]
  );
  if (rows.length < 2) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }
  const sender = rows.find(r => String(r.user_id) === String(senderId));
  if (sender?.user_role === 'admin') {
    const err = new Error('Admins must use the admin reply channel');
    err.status = 403;
    throw err;
  }
};

const getMessagesForUser = async (userId) => {
  const [rows] = await db.execute(
    `${MESSAGE_SELECT}
     WHERE (m.sender_id = ? OR m.receiver_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM deleted_conversations dc
         WHERE dc.user_id = ?
           AND (
             (m.sender_id = ? AND dc.other_user_id = m.receiver_id)
             OR
             (m.receiver_id = ? AND dc.other_user_id = m.sender_id)
           )
           AND dc.listing_id <=> m.listing_id
       )
     ORDER BY m.created_at ASC`,
    [userId, userId, userId, userId, userId]
  );
  return rows.map(formatMessage);
};

const getMessagesForAdmin = async () => {
  const [rows] = await db.execute(
    `${MESSAGE_SELECT}
     WHERE (s.user_role = 'admin' OR r.user_role = 'admin')
     ORDER BY m.created_at ASC`
  );
  return rows.map(formatMessage);
};

const sendMessage = async ({ senderId, recipientId, listingId, content }) => {
  await assertMarketplaceMessaging(senderId, recipientId);

  const [result] = await db.execute(
    'INSERT INTO messages (sender_id, receiver_id, listing_id, content) VALUES (?, ?, ?, ?)',
    [senderId, recipientId, listingId || null, content]
  );
  const [rows] = await db.execute(
    `${MESSAGE_SELECT} WHERE m.message_id = ?`,
    [result.insertId]
  );
  return formatMessage(rows[0]);
};

const markMessageAsRead = async (messageId) => {
  await db.execute('UPDATE messages SET is_read = TRUE WHERE message_id = ?', [messageId]);
};

const getUserRole = async (userId) => {
  const [rows] = await db.execute(
    'SELECT user_role FROM users WHERE user_id = ?',
    [userId]
  );
  return rows[0]?.user_role || null;
};

// Soft-delete: hides the conversation from this user's view. Admins only.
const deleteConversation = async (userId, otherUserId, listingId) => {
  const role = await getUserRole(userId);
  if (role !== 'admin') {
    const err = new Error('Only admins can delete conversations');
    err.status = 403;
    throw err;
  }

  await db.execute(
    `INSERT INTO deleted_conversations (user_id, other_user_id, listing_id)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE deleted_at = CURRENT_TIMESTAMP`,
    [userId, otherUserId, listingId || null]
  );
};

const fetchMessageById = async (messageId) => {
  const [rows] = await db.execute(
    `${MESSAGE_SELECT} WHERE m.message_id = ?`,
    [messageId]
  );
  if (rows.length === 0) return null;
  return formatMessage(rows[0]);
};

// Soft-delete a single message. Only the sender can delete it;
// the receiver still sees "This message has been deleted."
const deleteMessage = async (messageId, userId) => {
  const [rows] = await db.execute(
    'SELECT sender_id, is_deleted FROM messages WHERE message_id = ?',
    [messageId]
  );
  if (rows.length === 0) {
    const err = new Error('Message not found');
    err.status = 404;
    throw err;
  }
  if (String(rows[0].sender_id) !== String(userId)) {
    const err = new Error('You can only delete messages you sent');
    err.status = 403;
    throw err;
  }
  if (rows[0].is_deleted) {
    return fetchMessageById(messageId);
  }

  await db.execute('UPDATE messages SET is_deleted = 1 WHERE message_id = ?', [messageId]);

  return fetchMessageById(messageId);
};

const sendAdminReply = async ({ adminId, recipientId, content }) => {
  const [result] = await db.execute(
    'INSERT INTO messages (sender_id, receiver_id, listing_id, content) VALUES (?, ?, NULL, ?)',
    [adminId, recipientId, content]
  );
  const [rows] = await db.execute(`${MESSAGE_SELECT} WHERE m.message_id = ?`, [result.insertId]);
  return formatMessage(rows[0]);
};

const SOURCE_LABELS = {
  'contact-support': '[Contact Support]',
  'contact-support-buyer': '[Contact Support - Buyer]',
  'contact-support-seller': '[Contact Support - Seller]',
  'report-issue': '[Report an Issue]',
};

const sendSupportMessage = async ({ senderId, content, source }) => {
  const [adminRows] = await db.execute(
    "SELECT user_id FROM users WHERE user_role = 'admin' ORDER BY user_id ASC LIMIT 1"
  );
  if (adminRows.length === 0) {
    const err = new Error('Support unavailable');
    err.status = 503;
    throw err;
  }
  const adminId = adminRows[0].user_id;
  const prefix = SOURCE_LABELS[source] || '';
  const storedContent = prefix ? `${prefix}\n${content}` : content;
  const [result] = await db.execute(
    'INSERT INTO messages (sender_id, receiver_id, listing_id, content) VALUES (?, ?, NULL, ?)',
    [senderId, adminId, storedContent]
  );
  const [rows] = await db.execute(`${MESSAGE_SELECT} WHERE m.message_id = ?`, [result.insertId]);
  return formatMessage(rows[0]);
};

module.exports = {
  getMessagesForUser,
  getMessagesForAdmin,
  sendMessage,
  sendAdminReply,
  sendSupportMessage,
  markMessageAsRead,
  deleteConversation,
  deleteMessage,
  fetchMessageById,
};
