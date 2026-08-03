const db = require('../config/db');
const bcrypt = require('bcrypt');
const { validateDisplayName, validatePassword } = require('../utils/validation');

const SALT_ROUNDS = 12;
const normalizeRole = (role) => (role === 'student' ? 'member' : role);

const formatUser = (row) => ({
  id: String(row.user_id),
  email: row.email_address,
  name: row.display_name || row.email_address,
  role: normalizeRole(row.user_role),
  createdAt: row.created_at,
});

const getAllUsers = async () => {
  const [rows] = await db.execute(
    'SELECT user_id, email_address, display_name, user_role, created_at FROM users ORDER BY created_at DESC'
  );
  return rows.map(formatUser);
};

const deleteUser = async (userId) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('SET foreign_key_checks = 0');

    await conn.execute('DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?', [userId, userId]);
    await conn.execute(
      `DELETE m FROM messages m
       INNER JOIN listings l ON m.listing_id = l.listing_id
       WHERE l.seller_id = ?`,
      [userId]
    );
    // wishlists and listing_photos may not exist on all deployments — ignore if missing
    await conn.execute('DELETE FROM listing_photos WHERE listing_id IN (SELECT listing_id FROM listings WHERE seller_id = ?)  ', [userId]).catch(e => { if (e.code !== 'ER_NO_SUCH_TABLE') throw e; });
    await conn.execute('DELETE FROM wishlists WHERE user_id = ?', [userId]).catch(e => { if (e.code !== 'ER_NO_SUCH_TABLE') throw e; });
    await conn.execute('DELETE FROM listings WHERE seller_id = ?', [userId]);
    await conn.execute('DELETE FROM users WHERE user_id = ?', [userId]);

    await conn.execute('SET foreign_key_checks = 1');
    await conn.commit();
  } catch (err) {
    await conn.execute('SET foreign_key_checks = 1').catch(() => {});
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const updateUser = async (userId, displayName) => {
  const normalizedDisplayName = validateDisplayName(displayName);

  const [nameTaken] = await db.execute(
    'SELECT user_id FROM users WHERE LOWER(display_name) = LOWER(?) AND user_id != ?',
    [normalizedDisplayName, userId]
  );
  if (nameTaken.length > 0) {
    const err = new Error('This username is already taken. Please choose another.');
    err.status = 409;
    throw err;
  }

  const [result] = await db.execute(
    'UPDATE users SET display_name = ? WHERE user_id = ?',
    [normalizedDisplayName, userId]
  );
  if (result.affectedRows === 0) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const [rows] = await db.execute(
    'SELECT user_id, email_address, display_name, user_role, created_at FROM users WHERE user_id = ?',
    [userId]
  );
  return formatUser(rows[0]);
};

const changePassword = async (userId, currentPassword, newPassword) => {
  validatePassword(newPassword);
  const [rows] = await db.execute(
    'SELECT password_hash FROM users WHERE user_id = ?',
    [userId]
  );
  if (!rows.length) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }
  const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!match) {
    const err = new Error('Current password is incorrect');
    err.status = 401;
    throw err;
  }
  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await db.execute(
    'UPDATE users SET password_hash = ? WHERE user_id = ?',
    [newHash, userId]
  );
};

const promoteToAdmin = async (userId) => {
  await db.execute("UPDATE users SET user_role = 'admin' WHERE user_id = ?", [userId]);
};

const demoteFromAdmin = async (userId) => {
  await db.execute("UPDATE users SET user_role = 'member' WHERE user_id = ?", [userId]);
};

module.exports = { getAllUsers, deleteUser, updateUser, changePassword, promoteToAdmin, demoteFromAdmin };
