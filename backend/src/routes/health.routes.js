const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/', async (req, res) => {
  if (process.env.USE_MOCK_DATA === 'true') {
    return res.json({
      ok: true,
      message: 'API is running in mock mode'
    });
  }

  try {
    await db.execute('SELECT 1');
    res.json({
      ok: true,
      message: 'API and DB are running'
    });
  } catch (error) {
    console.error('Health check failed:', error);

    res.status(503).json({
      ok: false,
      message: 'Database connection failed'
    });
  }
});

module.exports = router;