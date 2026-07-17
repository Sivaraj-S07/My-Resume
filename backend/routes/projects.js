const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool, logActivity } = require('../db/db');
const { requireAuth } = require('../middleware/auth');
const { uploadProjectImage, uploadToProjects, destroyCloudinaryAsset } = require('../middleware/upload');

const router = express.Router();

function serialize(row) {
  return {
    id: row.id,
    name: row.name,
    tag: row.tag,
    description: row.description,
    stack: row.stack ? JSON.parse(row.stack) : [],
    liveUrl: row.live_url,
    githubUrl: row.github_url,
    image: row.image_path || null,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Public: list all projects
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM projects ORDER BY sort_order ASC, id DESC');
    res.json(rows.map(serialize));
  } catch (err) {
    next(err);
  }
});

// Admin: create project
router.post(
  '/',
  requireAuth,
  uploadProjectImage.single('image'),
  uploadToProjects,
  [body('name').trim().notEmpty().withMessage('Project name is required.')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        if (req.file?.publicId) await destroyCloudinaryAsset(req.file.publicId);
        return res.status(400).json({ error: errors.array()[0].msg });
      }

      const { name, tag = '', description = '', liveUrl = '', githubUrl = '' } = req.body;
      let stack = [];
      try {
        stack = req.body.stack ? JSON.parse(req.body.stack) : [];
      } catch {
        stack = String(req.body.stack || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }

      const { rows } = await pool.query(
        `INSERT INTO projects (name, tag, description, stack, live_url, github_url, image_path, image_public_id, image_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          name,
          tag,
          description,
          JSON.stringify(stack),
          liveUrl,
          githubUrl,
          req.file ? req.file.cloudinaryUrl : null,
          req.file ? req.file.publicId : null,
          req.file ? req.file.contentHash : null,
        ]
      );

      await logActivity('create', 'project', name);
      res.status(201).json(serialize(rows[0]));
    } catch (err) {
      next(err);
    }
  }
);

// Admin: update project
router.put('/:id', requireAuth, uploadProjectImage.single('image'), uploadToProjects, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM projects WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) {
      if (req.file?.publicId) await destroyCloudinaryAsset(req.file.publicId);
      return res.status(404).json({ error: 'Project not found.' });
    }

    const { name, tag, description, liveUrl, githubUrl } = req.body;
    let stack = existing.stack;
    if (req.body.stack !== undefined) {
      try {
        stack = JSON.stringify(JSON.parse(req.body.stack));
      } catch {
        stack = JSON.stringify(
          String(req.body.stack || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        );
      }
    }

    let imagePath = existing.image_path;
    let imagePublicId = existing.image_public_id;
    let imageHash = existing.image_hash;
    if (req.file) {
      // Re-uploading the exact same image content is a no-op: keep the
      // existing asset instead of storing an identical duplicate.
      if (existing.image_hash && req.file.contentHash === existing.image_hash) {
        await destroyCloudinaryAsset(req.file.publicId);
      } else {
        await destroyCloudinaryAsset(existing.image_public_id);
        imagePath = req.file.cloudinaryUrl;
        imagePublicId = req.file.publicId;
        imageHash = req.file.contentHash || null;
      }
    }

    const { rows } = await pool.query(
      `UPDATE projects SET name = $1, tag = $2, description = $3, stack = $4, live_url = $5, github_url = $6, image_path = $7, image_public_id = $8, image_hash = $9, updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        name ?? existing.name,
        tag ?? existing.tag,
        description ?? existing.description,
        stack,
        liveUrl ?? existing.live_url,
        githubUrl ?? existing.github_url,
        imagePath,
        imagePublicId,
        imageHash,
        req.params.id,
      ]
    );

    await logActivity('update', 'project', name ?? existing.name);
    res.json(serialize(rows[0]));
  } catch (err) {
    next(err);
  }
});

// Admin: remove a project's image without deleting the whole project
router.delete('/:id/image', requireAuth, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM projects WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Project not found.' });
    if (!existing.image_path) return res.status(400).json({ error: 'This project has no image to remove.' });

    await destroyCloudinaryAsset(existing.image_public_id);

    const { rows } = await pool.query(
      'UPDATE projects SET image_path = NULL, image_public_id = NULL, image_hash = NULL, updated_at = NOW() WHERE id = $1 RETURNING *',
      [req.params.id]
    );

    await logActivity('update', 'project', `${existing.name} (removed image)`);
    res.json(serialize(rows[0]));
  } catch (err) {
    next(err);
  }
});

// Admin: delete project
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM projects WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    if (existing.image_public_id) await destroyCloudinaryAsset(existing.image_public_id);
    await pool.query('DELETE FROM projects WHERE id = $1', [req.params.id]);
    await logActivity('delete', 'project', existing.name);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
