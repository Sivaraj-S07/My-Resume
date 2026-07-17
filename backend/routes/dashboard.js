const express = require('express');
const { pool } = require('../db/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [{ rows: p }, { rows: c }, { rows: r }] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS c FROM projects'),
      pool.query('SELECT COUNT(*)::int AS c FROM certificates'),
      pool.query('SELECT COUNT(*)::int AS c FROM resumes'),
    ]);

    const { rows: recentUploads } = await pool.query(
      `SELECT 'certificate' AS type, title AS name, created_at FROM certificates
       UNION ALL
       SELECT 'resume' AS type, original_name AS name, created_at FROM resumes
       UNION ALL
       SELECT 'project' AS type, name, created_at FROM projects
       ORDER BY created_at DESC LIMIT 8`
    );

    const { rows: recentActivity } = await pool.query(
      'SELECT action, entity, detail, created_at FROM activity_logs ORDER BY id DESC LIMIT 15'
    );

    res.json({
      totals: {
        projects: p[0].c,
        certificates: c[0].c,
        resumes: r[0].c,
      },
      recentUploads,
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
