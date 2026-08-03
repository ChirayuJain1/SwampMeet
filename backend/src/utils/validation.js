'use strict';

const Filter = require('bad-words');

const profanityFilter = new Filter();

function httpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validateSfsuEmail(value) {
  const email = normalizeEmail(value);
  const sfsuEmailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@sfsu\.edu$/i;

  if (!sfsuEmailPattern.test(email)) {
    throw httpError('Only valid @sfsu.edu email addresses are allowed');
  }

  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string') {
    throw httpError('Password is required');
  }

  if (Buffer.byteLength(value, 'utf8') > 72) {
    throw httpError('Password must be 72 bytes or fewer');
  }

  const requirements = [
    value.length >= 8,
    /[A-Z]/.test(value),
    /[a-z]/.test(value),
    /[0-9]/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ];

  if (!requirements.every(Boolean)) {
    throw httpError(
      'Password must be at least 8 characters and include uppercase, lowercase, number, and special characters'
    );
  }

  return value;
}

function containsProfanity(value) {
  const normalized = value.toLowerCase();
  return profanityFilter.isProfane(normalized)
    || profanityFilter.list.some((word) => normalized.includes(word.toLowerCase()));
}

function validateDisplayName(value) {
  const displayName = typeof value === 'string' ? value.trim() : '';

  if (displayName.length < 2) {
    throw httpError('Username must be at least 2 characters');
  }

  if (displayName.length > 30) {
    throw httpError('Username must be 30 characters or fewer');
  }

  if (/\s/.test(displayName)) {
    throw httpError('Username cannot contain spaces');
  }

  if (containsProfanity(displayName)) {
    throw httpError('Username contains inappropriate language. Please choose another.');
  }

  return displayName;
}

module.exports = {
  normalizeEmail,
  validateDisplayName,
  validatePassword,
  validateSfsuEmail,
};
