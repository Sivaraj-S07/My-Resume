const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool, logActivity } = require('../db/db');
const { requireAuth } = require('../middleware/auth');
const {
  uploadCertificateImages,
  uploadToCertificates,
  destroyCloudinaryAsset,
  MAX_CERTIFICATE_IMAGES,
} = require('../middleware/upload');

const router = express.Router();

const CATEGORIES = [
  'Hackathon',
  'Project Expo',
  'Workshop',
  'Internship',
  'Competition',
  'Seminar',
  'Other',
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Deletes every uploaded file in a batch from Cloudinary, ignoring
// individual failures (mirrors the old safeUnlink helper's tolerance).
async function destroyFiles(files) {
  await Promise.all((files || []).map((f) => destroyCloudinaryAsset(f.publicId)));
}

// Combines a certificate row with its certificate_images rows into the shape
// the frontend expects. Falls back to the legacy single file_path when a
// certificate predates the multi-image table (see migrateCertificateImages).
function serialize(row, images = []) {
  const sorted = images
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    .map((img) => ({ id: img.id, url: img.file_path, sortOrder: img.sort_order }));

  let finalImages = sorted;
  if (finalImages.length === 0 && row.file_path) {
    // Legacy record with no rows in certificate_images yet (shouldn't happen
    // once migrateCertificateImages has run, but this keeps old data safe).
    finalImages = [{ id: null, url: row.file_path, sortOrder: 0 }];
  }

  return {
    id: row.id,
    title: row.title,
    eventName: row.event_name,
    organization: row.organization,
    date: row.cert_date,
    description: row.description,
    category: row.category,
    images: finalImages,
    // Kept for any older frontend code paths: always the first image.
    file: finalImages[0] ? finalImages[0].url : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function fetchImagesForCertIds(ids) {
  if (ids.length === 0) return {};
  const { rows } = await pool.query(
    'SELECT * FROM certificate_images WHERE certificate_id = ANY($1::int[]) ORDER BY certificate_id, sort_order ASC, id ASC',
    [ids]
  );
  const byCertId = {};
  for (const img of rows) {
    if (!byCertId[img.certificate_id]) byCertId[img.certificate_id] = [];
    byCertId[img.certificate_id].push(img);
  }
  return byCertId;
}

async function fetchImagesForCert(id) {
  const { rows } = await pool.query(
    'SELECT * FROM certificate_images WHERE certificate_id = $1 ORDER BY sort_order ASC, id ASC',
    [id]
  );
  return rows;
}

// Splits uploaded files into ones that are safe to insert vs. ones that are
// exact-content duplicates of an image already on this certificate (or of
// another file earlier in the same batch — e.g. selecting the same photo
// twice by accident). Duplicate files are removed from Cloudinary
// immediately since they were never going to be kept.
async function partitionDuplicates(certificateId, files) {
  const { rows: existing } = await pool.query(
    'SELECT file_hash FROM certificate_images WHERE certificate_id = $1 AND file_hash IS NOT NULL',
    [certificateId]
  );
  const seenHashes = new Set(existing.map((r) => r.file_hash));

  const unique = [];
  const duplicates = [];
  for (const file of files) {
    if (file.contentHash && seenHashes.has(file.contentHash)) {
      duplicates.push(file);
    } else {
      unique.push(file);
      if (file.contentHash) seenHashes.add(file.contentHash);
    }
  }

  await destroyFiles(duplicates);
  return { unique, duplicates };
}

// ---------------------------------------------------------------------------
// Public: list all certificates (with their images)
// ---------------------------------------------------------------------------
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM certificates ORDER BY cert_date DESC, id DESC');
    const imagesByCertId = await fetchImagesForCertIds(rows.map((r) => r.id));
    res.json(rows.map((row) => serialize(row, imagesByCertId[row.id] || [])));
  } catch (err) {
    next(err);
  }
});

router.get('/categories', (req, res) => res.json(CATEGORIES));

// Public: fetch a single certificate (with images) — useful for the admin
// edit view to always have the freshest image list.
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const cert = rows[0];
    if (!cert) return res.status(404).json({ error: 'Certificate not found.' });
    const images = await fetchImagesForCert(cert.id);
    res.json(serialize(cert, images));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Admin: create a certificate with one or more images
// ---------------------------------------------------------------------------
router.post(
  '/',
  requireAuth,
  uploadCertificateImages.array('images', MAX_CERTIFICATE_IMAGES),
  uploadToCertificates,
  [body('title').trim().notEmpty().withMessage('Title is required.')],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        if (req.files) await destroyFiles(req.files);
        return res.status(400).json({ error: errors.array()[0].msg });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'At least one certificate image is required.' });
      }

      // Drop exact-duplicate files within this same upload batch (e.g. the
      // same photo picked twice by accident) before anything touches the DB.
      const seenHashes = new Set();
      const files = [];
      let skippedDuplicates = 0;
      for (const f of req.files) {
        if (f.contentHash && seenHashes.has(f.contentHash)) {
          await destroyCloudinaryAsset(f.publicId);
          skippedDuplicates += 1;
          continue;
        }
        if (f.contentHash) seenHashes.add(f.contentHash);
        files.push(f);
      }
      if (files.length === 0) {
        return res.status(400).json({ error: 'All selected images were duplicates of each other.' });
      }

      const { title, eventName = '', organization = '', date = '', description = '', category = 'Other' } =
        req.body;

      const client = await pool.connect();
      let certId;
      try {
        await client.query('BEGIN');

        const { rows } = await client.query(
          `INSERT INTO certificates (title, event_name, organization, cert_date, description, category, file_path)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [title, eventName, organization, date, description, category, files[0].cloudinaryUrl]
        );
        certId = rows[0].id;

        for (let i = 0; i < files.length; i++) {
          await client.query(
            'INSERT INTO certificate_images (certificate_id, file_path, public_id, file_hash, sort_order) VALUES ($1, $2, $3, $4, $5)',
            [certId, files[i].cloudinaryUrl, files[i].publicId, files[i].contentHash || null, i]
          );
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        await destroyFiles(files);
        throw err;
      } finally {
        client.release();
      }

      const { rows: certRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [certId]);
      const images = await fetchImagesForCert(certId);

      await logActivity('create', 'certificate', title);
      res.status(201).json({
        ...serialize(certRows[0], images),
        skippedDuplicates,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Admin: update certificate metadata only (images are managed separately
// below, since they can be added/removed/reordered independently).
// ---------------------------------------------------------------------------
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Certificate not found.' });

    const { title, eventName, organization, date, description, category } = req.body;
    if (title !== undefined && !String(title).trim()) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    const { rows } = await pool.query(
      `UPDATE certificates SET title = $1, event_name = $2, organization = $3, cert_date = $4, description = $5, category = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        title ?? existing.title,
        eventName ?? existing.event_name,
        organization ?? existing.organization,
        date ?? existing.cert_date,
        description ?? existing.description,
        category ?? existing.category,
        req.params.id,
      ]
    );

    const images = await fetchImagesForCert(req.params.id);

    await logActivity('update', 'certificate', title ?? existing.title);
    res.json(serialize(rows[0], images));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Admin: add one or more images to an existing certificate
// ---------------------------------------------------------------------------
router.post(
  '/:id/images',
  requireAuth,
  uploadCertificateImages.array('images', MAX_CERTIFICATE_IMAGES),
  uploadToCertificates,
  async (req, res, next) => {
    try {
      const { rows: existingRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
      const existing = existingRows[0];
      if (!existing) {
        if (req.files) await destroyFiles(req.files);
        return res.status(404).json({ error: 'Certificate not found.' });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'At least one image file is required.' });
      }

      const { unique: files, duplicates } = await partitionDuplicates(existing.id, req.files);
      if (files.length === 0) {
        return res.status(400).json({
          error: 'Every selected image is already attached to this certificate.',
        });
      }

      const { rows: maxRows } = await pool.query(
        'SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM certificate_images WHERE certificate_id = $1',
        [existing.id]
      );
      let nextOrder = maxRows[0].max_order + 1;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const f of files) {
          await client.query(
            'INSERT INTO certificate_images (certificate_id, file_path, public_id, file_hash, sort_order) VALUES ($1, $2, $3, $4, $5)',
            [existing.id, f.cloudinaryUrl, f.publicId, f.contentHash || null, nextOrder++]
          );
        }
        // Backfill the legacy pointer if this certificate somehow had none.
        if (!existing.file_path) {
          await client.query('UPDATE certificates SET file_path = $1, updated_at = NOW() WHERE id = $2', [
            files[0].cloudinaryUrl,
            existing.id,
          ]);
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        await destroyFiles(files);
        throw err;
      } finally {
        client.release();
      }

      const { rows: certRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [existing.id]);
      const images = await fetchImagesForCert(existing.id);

      await logActivity('update', 'certificate', `${existing.title} (added ${files.length} image(s))`);
      res.status(201).json({
        ...serialize(certRows[0], images),
        skippedDuplicates: duplicates.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Admin: remove a single image from a certificate
// ---------------------------------------------------------------------------
router.delete('/:id/images/:imageId', requireAuth, async (req, res, next) => {
  try {
    const { rows: certRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const cert = certRows[0];
    if (!cert) return res.status(404).json({ error: 'Certificate not found.' });

    const { rows: imgRows } = await pool.query(
      'SELECT * FROM certificate_images WHERE id = $1 AND certificate_id = $2',
      [req.params.imageId, req.params.id]
    );
    const image = imgRows[0];
    if (!image) return res.status(404).json({ error: 'Image not found.' });

    const { rows: countRows } = await pool.query(
      'SELECT COUNT(*)::int AS c FROM certificate_images WHERE certificate_id = $1',
      [req.params.id]
    );
    if (countRows[0].c <= 1) {
      return res
        .status(400)
        .json({ error: 'A certificate needs at least one image. Add a new image before removing the last one.' });
    }

    await pool.query('DELETE FROM certificate_images WHERE id = $1', [image.id]);
    await destroyCloudinaryAsset(image.public_id);

    // Keep the legacy pointer column in sync if it pointed at the deleted file.
    if (cert.file_path === image.file_path) {
      const { rows: remaining } = await pool.query(
        'SELECT * FROM certificate_images WHERE certificate_id = $1 ORDER BY sort_order ASC, id ASC LIMIT 1',
        [req.params.id]
      );
      await pool.query('UPDATE certificates SET file_path = $1, updated_at = NOW() WHERE id = $2', [
        remaining[0] ? remaining[0].file_path : null,
        req.params.id,
      ]);
    }

    const { rows: freshCertRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const images = await fetchImagesForCert(req.params.id);

    await logActivity('update', 'certificate', `${cert.title} (removed an image)`);
    res.json(serialize(freshCertRows[0], images));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Admin: reorder a certificate's images
// Body: { order: [imageId, imageId, ...] } — must contain exactly the
// certificate's current image IDs, in the desired display order.
// ---------------------------------------------------------------------------
router.put('/:id/images/reorder', requireAuth, async (req, res, next) => {
  try {
    const { rows: certRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const cert = certRows[0];
    if (!cert) return res.status(404).json({ error: 'Certificate not found.' });

    const order = Array.isArray(req.body.order) ? req.body.order.map(Number) : null;
    if (!order || order.length === 0 || order.some((n) => Number.isNaN(n))) {
      return res.status(400).json({ error: 'An array of image IDs (order) is required.' });
    }

    const existingImages = await fetchImagesForCert(req.params.id);
    const validIds = new Set(existingImages.map((r) => r.id));
    const isValidSet =
      order.length === validIds.size && order.every((id) => validIds.has(id)) && new Set(order).size === order.length;

    if (!isValidSet) {
      return res
        .status(400)
        .json({ error: "The order list must contain exactly this certificate's current image IDs, each once." });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < order.length; i++) {
        await client.query('UPDATE certificate_images SET sort_order = $1 WHERE id = $2 AND certificate_id = $3', [
          i,
          order[i],
          req.params.id,
        ]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const images = await fetchImagesForCert(req.params.id);
    res.json(serialize(cert, images));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Admin: delete a certificate (and all of its images)
// ---------------------------------------------------------------------------
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM certificates WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Certificate not found.' });

    const images = await fetchImagesForCert(req.params.id);
    await Promise.all(images.map((img) => destroyCloudinaryAsset(img.public_id)));

    await pool.query('DELETE FROM certificates WHERE id = $1', [req.params.id]); // cascades to certificate_images
    await logActivity('delete', 'certificate', existing.title);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
