const express = require('express');
const { pool, logActivity, DEFAULT_SITE_CONTENT } = require('../db/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Public: current Home/About page content. Always returns something
// sensible — if the row is somehow missing (should only happen if a
// migration hasn't run yet), fall back to the built-in defaults instead of
// 404ing and breaking the public site.
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT content FROM site_content WHERE id = 1');
    res.json(rows[0]?.content || DEFAULT_SITE_CONTENT);
  } catch (err) {
    next(err);
  }
});

// Admin: replace the Home/About page content. The frontend always sends the
// full content object (it starts from the current value and edits in
// place), so this is a straightforward whole-document replace rather than a
// partial patch.
router.put('/', requireAuth, async (req, res, next) => {
  try {
    const content = req.body;
    if (!content || typeof content !== 'object' || Array.isArray(content)) {
      return res.status(400).json({ error: 'Content must be an object.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO site_content (id, content, updated_at)
       VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
       RETURNING content`,
      [JSON.stringify(content)]
    );

    await logActivity('update', 'content', 'Home & About content');
    res.json(rows[0].content);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
