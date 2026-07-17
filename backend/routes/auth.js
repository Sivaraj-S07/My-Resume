const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const { pool, logActivity } = require('../db/db');
const { requireAuth } = require('../middleware/auth');
const { uploadAvatar, uploadToAvatar, destroyCloudinaryAsset } = require('../middleware/upload');

const router = express.Router();

function serializeAdmin(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name || '',
    avatar: row.avatar_path || null,
  };
}

// Slow down brute-force attempts against the admin login.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

router.post(
  '/login',
  loginLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isString().isLength({ min: 6 }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Invalid email or password format.' });
      }

      const { email, password } = req.body;
      const { rows } = await pool.query('SELECT * FROM admins WHERE email = $1', [email]);
      const admin = rows[0];

      if (!admin) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }

      const valid = bcrypt.compareSync(password, admin.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }

      const token = jwt.sign(
        { id: admin.id, email: admin.email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
      );

      await logActivity('login', 'admin', admin.email);

      // Never return the password hash.
      res.json({ token, admin: serializeAdmin(admin) });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM admins WHERE id = $1', [req.admin.id]);
    if (!rows[0]) return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
    res.json({ admin: serializeAdmin(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// Change the admin password (requires being logged in already).
router.post(
  '/change-password',
  requireAuth,
  [body('currentPassword').isString(), body('newPassword').isString().isLength({ min: 8 })],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'New password must be at least 8 characters.' });
      }

      const { rows } = await pool.query('SELECT * FROM admins WHERE id = $1', [req.admin.id]);
      const admin = rows[0];
      const valid = bcrypt.compareSync(req.body.currentPassword, admin.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }

      const newHash = bcrypt.hashSync(req.body.newPassword, 12);
      await pool.query('UPDATE admins SET password_hash = $1 WHERE id = $2', [newHash, admin.id]);
      await logActivity('password_change', 'admin', admin.email);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// Update the admin's full name and/or email address. The updated values are
// usable immediately — this route re-signs a fresh JWT (embedding the new
// email) so the client's existing session keeps working without forcing a
// re-login, and every other route already looks the admin up by id, so an
// email change alone never breaks auth.
router.put(
  '/profile',
  requireAuth,
  [
    body('name').trim().notEmpty().withMessage('Full name is required.').isLength({ max: 100 }),
    body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg });
      }

      const { name, email } = req.body;

      const { rows: clashRows } = await pool.query(
        'SELECT id FROM admins WHERE email = $1 AND id != $2',
        [email, req.admin.id]
      );
      if (clashRows.length > 0) {
        return res.status(409).json({ error: 'That email address is already in use.' });
      }

      const { rows } = await pool.query(
        'UPDATE admins SET name = $1, email = $2 WHERE id = $3 RETURNING *',
        [name, email, req.admin.id]
      );
      const admin = rows[0];

      const token = jwt.sign(
        { id: admin.id, email: admin.email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '2h' }
      );

      await logActivity('profile_update', 'admin', admin.email);
      res.json({ admin: serializeAdmin(admin), token });
    } catch (err) {
      next(err);
    }
  }
);

// Upload/replace the admin's profile picture.
router.post('/profile/avatar', requireAuth, uploadAvatar.single('file'), uploadToAvatar, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'An image file is required.' });

    const { rows: existingRows } = await pool.query('SELECT avatar_public_id FROM admins WHERE id = $1', [
      req.admin.id,
    ]);
    const previousPublicId = existingRows[0]?.avatar_public_id;

    const { rows } = await pool.query(
      'UPDATE admins SET avatar_path = $1, avatar_public_id = $2 WHERE id = $3 RETURNING *',
      [req.file.cloudinaryUrl, req.file.publicId, req.admin.id]
    );

    if (previousPublicId && previousPublicId !== req.file.publicId) {
      await destroyCloudinaryAsset(previousPublicId);
    }

    await logActivity('avatar_update', 'admin', rows[0].email);
    res.json({ admin: serializeAdmin(rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
