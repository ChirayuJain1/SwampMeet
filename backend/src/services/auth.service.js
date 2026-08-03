'use strict';

const db = require('../config/db');
const bcrypt = require('bcrypt');
const {
  normalizeEmail,
  validateDisplayName,
} = require('../utils/validation');

const SALT_ROUNDS = 12;
const normalizeRole = (role) => (role === 'student' ? 'member' : role);

const registerUser = async (email, displayName, password) => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedDisplayName = validateDisplayName(displayName);

  const [existing] = await db.execute(
    'SELECT user_id FROM users WHERE email_address = ?',
    [normalizedEmail]
  );

  if (existing.length > 0) {
    const err = new Error('An account with this email already exists');
    err.status = 409;
    throw err;
  }

  const [nameTaken] = await db.execute(
    'SELECT user_id FROM users WHERE LOWER(display_name) = LOWER(?)',
    [normalizedDisplayName]
  );

  if (nameTaken.length > 0) {
    const err = new Error('This username is already taken. Please choose another.');
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const [result] = await db.execute(
    'INSERT INTO users (email_address, display_name, password_hash) VALUES (?, ?, ?)',
    [normalizedEmail, normalizedDisplayName, passwordHash]
  );

  return {
    id: String(result.insertId),
    email: normalizedEmail,
    name: normalizedDisplayName,
    role: 'member',
  };
};

const loginUser = async (email, password) => {
  const normalizedEmail = normalizeEmail(email);
  const [rows] = await db.execute(
    'SELECT user_id, email_address, display_name, password_hash, user_role FROM users WHERE email_address = ?',
    [normalizedEmail]
  );

  if (rows.length === 0 || !(await bcrypt.compare(password, rows[0].password_hash))) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  const row = rows[0];
  return {
    id: String(row.user_id),
    email: row.email_address,
    name: row.display_name,
    role: normalizeRole(row.user_role),
  };
};

module.exports = { registerUser, loginUser };
