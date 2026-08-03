'use strict';

const { registerUser, loginUser } = require('../services/auth.service');
const {
  normalizeEmail,
  validatePassword,
  validateSfsuEmail,
} = require('../utils/validation');

const register = async (req, res) => {
  try {
    const { email, name, password } = req.body || {};

    if (!email || !name || !password) {
      return res.status(400).json({ error: 'email, name, and password are required' });
    }

    const normalizedEmail = validateSfsuEmail(email);
    validatePassword(password);

    const user = await registerUser(normalizedEmail, name, password);
    return res.status(201).json(user);
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.status ? err.message : 'Registration failed',
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const user = await loginUser(normalizeEmail(email), password);
    return res.json(user);
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.status ? err.message : 'Login failed',
    });
  }
};

module.exports = { register, login };
