const express = require('express');
const { pool, logActivity } = require('../db/db');
const { requireAuth } = require('../middleware/auth');
const { uploadResume, uploadToResume, destroyCloudinaryAsset } = require('../middleware/upload');

const router = express.Router();

function serialize(row) {
  if (!row) return null;
  return {
    id: row.id,
    file: row.file_path,
    originalName: row.original_name,
    createdAt: row.created_at,
  };
}

// Builds a Cloudinary delivery URL that forces a browser download (via
// Content-Disposition: attachment) with a chosen filename, instead of
// opening inline in the browser's PDF viewer. Cloudinary supports this
// natively through the `fl_attachment:<filename>` delivery flag inserted
// right after `/upload/` in the asset URL — no need to proxy/stream the
// file through this server ourselves.
function attachmentUrl(secureUrl, downloadName) {
  const base = (downloadName || 'Resume').replace(/\.[^/.]+$/, '');
  const safeName = encodeURIComponent(base).replace(/%20/g, '_');
  return secureUrl.replace('/upload/', `/upload/fl_attachment:${safeName}/`);
}

// Public: get the currently active resume
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM resumes WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
    );
    res.json(serialize(rows[0]));
  } catch (err) {
    next(err);
  }
});

// Public: force-download the active resume as an attachment.
//
// The public "Download Resume" buttons used to link straight to the static
// /uploads/resume/<file>.pdf URL with an <a download> attribute. That works
// fine when frontend and backend share an origin, but this project deploys
// them separately (frontend on Vercel, backend on Render) — and browsers
// only honor the `download` attribute for same-origin links. Cross-origin,
// they ignore it and open the PDF in the browser's built-in viewer instead
// of downloading it, which is exactly the "preview" behaviour we don't want.
//
// Now that the file lives on Cloudinary, this route redirects to a
// Cloudinary URL carrying the `fl_attachment` flag, which makes Cloudinary
// itself send Content-Disposition: attachment — so this still works
// regardless of where frontend and backend are hosted.
router.get('/download', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM resumes WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
    );
    const resume = rows[0];
    if (!resume || !resume.file_path) {
      return res.status(404).json({ error: 'No resume available.' });
    }

    const downloadName = resume.original_name || 'Resume.pdf';
    res.redirect(302, attachmentUrl(resume.file_path, downloadName));
  } catch (err) {
    next(err);
  }
});

// Admin: upload a new resume (replaces the active one)
router.post('/', requireAuth, uploadResume.single('file'), uploadToResume, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'A PDF file is required.' });

    // There's no "resume history" UI, so replacing the resume should fully
    // remove the old one — asset and row — instead of leaving it as an
    // orphaned is_active=0 row whose PDF sits on Cloudinary forever.
    const { rows: previousRows } = await pool.query('SELECT * FROM resumes WHERE is_active = 1');
    for (const prev of previousRows) {
      await destroyCloudinaryAsset(prev.public_id, 'raw');
    }
    await pool.query('DELETE FROM resumes WHERE is_active = 1');

    const { rows } = await pool.query(
      'INSERT INTO resumes (file_path, public_id, original_name, is_active) VALUES ($1, $2, $3, 1) RETURNING *',
      [req.file.cloudinaryUrl, req.file.publicId, req.file.originalname]
    );

    await logActivity('upload', 'resume', req.file.originalname);
    res.status(201).json(serialize(rows[0]));
  } catch (err) {
    next(err);
  }
});

// Admin: delete the active resume
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM resumes WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Resume not found.' });

    await destroyCloudinaryAsset(existing.public_id, 'raw');
    await pool.query('DELETE FROM resumes WHERE id = $1', [req.params.id]);
    await logActivity('delete', 'resume', existing.original_name);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
