'use strict';

jest.mock('../config/db', () => ({
  execute: jest.fn(),
}));

const bcrypt = require('bcrypt');
jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed_password_stub');

const request = require('supertest');
const app = require('../app');
const db = require('../config/db');

const REGISTER_URL = '/api/auth/register';
const VALID_PAYLOAD = {
  email: 'testuser@sfsu.edu',
  name: 'TestUser',
  password: 'SecurePass123!',
};

function mockFreshInsert(insertId = 42) {
  db.execute
    .mockResolvedValueOnce([[]])
    .mockResolvedValueOnce([[]])
    .mockResolvedValueOnce([{ insertId }]);
}

beforeEach(() => {
  jest.clearAllMocks();
  bcrypt.hash.mockResolvedValue('hashed_password_stub');
});

describe('POST /api/auth/register', () => {
  it('registers a valid SFSU user', async () => {
    mockFreshInsert();

    const response = await request(app).post(REGISTER_URL).send(VALID_PAYLOAD);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: '42',
      email: 'testuser@sfsu.edu',
      name: 'TestUser',
      role: 'member',
    });
  });

  it('normalizes email casing and surrounding whitespace', async () => {
    mockFreshInsert();

    const response = await request(app).post(REGISTER_URL).send({
      ...VALID_PAYLOAD,
      email: '  TestUser@SFSU.EDU  ',
    });

    expect(response.status).toBe(201);
    expect(response.body.email).toBe('testuser@sfsu.edu');
    expect(db.execute.mock.calls[0][1][0]).toBe('testuser@sfsu.edu');
  });

  it('hashes the password and never stores plaintext', async () => {
    mockFreshInsert();

    await request(app).post(REGISTER_URL).send(VALID_PAYLOAD);

    expect(bcrypt.hash).toHaveBeenCalledWith(VALID_PAYLOAD.password, 12);
    const insertParameters = db.execute.mock.calls[2][1];
    expect(insertParameters[2]).toBe('hashed_password_stub');
    expect(insertParameters[2]).not.toBe(VALID_PAYLOAD.password);
  });

  it.each([
    [{ name: 'TestUser', password: 'SecurePass123!' }],
    [{ email: 'testuser@sfsu.edu', password: 'SecurePass123!' }],
    [{ email: 'testuser@sfsu.edu', name: 'TestUser' }],
    [{}],
  ])('rejects missing required fields: %p', async (payload) => {
    const response = await request(app).post(REGISTER_URL).send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'email, name, and password are required' });
    expect(db.execute).not.toHaveBeenCalled();
  });

  it.each([
    'user@gmail.com',
    'user@sfsu.edu.evil.com',
    'attacker@evil.com@sfsu.edu',
    'not-an-email',
  ])('rejects invalid institutional email %s', async (email) => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send({ ...VALID_PAYLOAD, email });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Only valid @sfsu.edu email addresses are allowed',
    });
    expect(db.execute).not.toHaveBeenCalled();
  });

  it.each([
    '   ',
    'short1!',
    'nouppercase1!',
    'NOLOWERCASE1!',
    'NoNumber!',
    'NoSpecial123',
  ])('rejects weak password %p before querying the database', async (password) => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send({ ...VALID_PAYLOAD, password });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/Password must be/);
    expect(db.execute).not.toHaveBeenCalled();
    expect(bcrypt.hash).not.toHaveBeenCalled();
  });

  it('returns 409 for an existing email', async () => {
    db.execute.mockResolvedValueOnce([[{ user_id: 1 }]]);

    const response = await request(app).post(REGISTER_URL).send(VALID_PAYLOAD);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'An account with this email already exists' });
    expect(bcrypt.hash).not.toHaveBeenCalled();
  });

  it('returns 409 for an existing username', async () => {
    db.execute
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ user_id: 2 }]]);

    const response = await request(app).post(REGISTER_URL).send(VALID_PAYLOAD);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: 'This username is already taken. Please choose another.',
    });
    expect(bcrypt.hash).not.toHaveBeenCalled();
  });

  it('uses a bound parameter for email lookup', async () => {
    const unusualButValidLocalPart = "'or1=1--@sfsu.edu";
    db.execute.mockResolvedValueOnce([[{ user_id: 1 }]]);

    await request(app)
      .post(REGISTER_URL)
      .send({ ...VALID_PAYLOAD, email: unusualButValidLocalPart });

    expect(db.execute.mock.calls[0][0]).toContain('email_address = ?');
    expect(db.execute.mock.calls[0][1]).toEqual([unusualButValidLocalPart]);
  });

  it('does not expose unexpected database errors', async () => {
    db.execute.mockRejectedValueOnce(new Error('database host and password details'));

    const response = await request(app).post(REGISTER_URL).send(VALID_PAYLOAD);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Registration failed' });
  });
});
