const express = require('express');
const pool = require('../db/pool');

const router = express.Router();

// GET /subjects — public
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT subject_id, name, description FROM subjects WHERE is_active = TRUE ORDER BY name'
    );
    res.json({ subjects: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

module.exports = router;
