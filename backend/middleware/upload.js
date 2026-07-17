const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const cloudinary = require('../config/cloudinary');

const ALLOWED_IMAGE = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_RESUME = ['application/pdf'];

// Images wider/taller than this get downscaled — plenty for how certificate
// and project images are ever displayed (thumbnails, cards, a lightbox that
// tops out well under this on any real screen), and it's the single biggest
// lever for both upload-to-usable time and page weight.
const MAX_IMAGE_DIMENSION = 1920;
const JPEG_QUALITY = 78;
const WEBP_QUALITY = 78;
const PNG_QUALITY = 80;

// ---------------------------------------------------------------------------
// Permanent cloud storage (Cloudinary)
// ---------------------------------------------------------------------------
// Every uploaded file — project images, certificate images, resumes, admin
// avatars — is stored on Cloudinary, never on the server's local disk.
// Render's filesystem is ephemeral: anything written to disk (e.g. a
// multer diskStorage destination) is wiped on every redeploy, restart, or
// dyno recycle, which is exactly why images used to "disappear after 2-3
// days". Cloudinary is a permanent, CDN-backed store, so a URL saved to
// Postgres today keeps working indefinitely — restarts, redeploys, and
// scaling events don't touch it at all.
const CLOUDINARY_FOLDER = (process.env.CLOUDINARY_FOLDER || 'portfolio').replace(/\/+$/, '');

function folderFor(subfolder) {
  return `${CLOUDINARY_FOLDER}/${subfolder}`;
}

function safePublicId(originalname, { keepExtension = false } = {}) {
  const ext = keepExtension ? (originalname.match(/\.[^/.]+$/) || [''])[0].toLowerCase() : '';
  const base = originalname
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .slice(0, 60);
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  return `${base || 'file'}-${unique}${ext}`;
}

function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// Uploads a buffer to Cloudinary and resolves with the result (secure_url,
// public_id, bytes, etc). Wrapped in a Promise since the SDK's upload_stream
// is callback-based.
function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
    stream.end(buffer);
  });
}

// Resizes/re-compresses an image buffer (skips anything that isn't a raster
// image we recognize, e.g. resumes) before it ever leaves the server, then
// uploads the final bytes to Cloudinary. This keeps the "shrink large photos
// down to something web-sized" behaviour the app always had, just performed
// in memory instead of on a temp file, since nothing is ever written to
// local disk now.
async function optimizeImageBuffer(buffer, mimetype) {
  try {
    let pipeline = sharp(buffer).rotate(); // rotate() auto-orients from EXIF
    const meta = await pipeline.metadata();

    if (meta.width > MAX_IMAGE_DIMENSION || meta.height > MAX_IMAGE_DIMENSION) {
      pipeline = pipeline.resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    if (mimetype === 'image/png') {
      pipeline = pipeline.png({ quality: PNG_QUALITY, compressionLevel: 9 });
    } else if (mimetype === 'image/webp') {
      pipeline = pipeline.webp({ quality: WEBP_QUALITY });
    } else {
      pipeline = pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true });
    }

    const optimized = await pipeline.toBuffer();
    // Only keep the optimized version if it's actually smaller — a tiny,
    // already-compressed source image can occasionally grow slightly after
    // re-encoding, and there's no reason to keep that version.
    return optimized.length < buffer.length ? optimized : buffer;
  } catch (err) {
    // Never let an optimization failure block the upload — fall back to the
    // original buffer as-is.
    console.error('[upload] Image optimization failed, keeping original:', err.message);
    return buffer;
  }
}

function fileFilterFor(allowedMimes) {
  return (req, file, cb) => {
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  };
}

// Express middleware: optimizes and uploads every file on req.file / req.files
// to Cloudinary, then attaches the result onto the file object as:
//   file.cloudinaryUrl  — permanent, CDN-served HTTPS URL (save this to the DB)
//   file.publicId       — Cloudinary public_id (needed to delete the asset later)
//   file.contentHash    — sha256 of the final bytes, used for duplicate detection
// Attach this AFTER the relevant multer middleware (which must use
// memoryStorage — no file is ever written to local disk).
function makeCloudinaryUploader(subfolder, { resourceType = 'image' } = {}) {
  return async function uploadToCloudinary(req, res, next) {
    const files = [...(req.files || []), ...(req.file ? [req.file] : [])];
    if (files.length === 0) return next();

    try {
      await Promise.all(
        files.map(async (file) => {
          const buffer =
            resourceType === 'image' ? await optimizeImageBuffer(file.buffer, file.mimetype) : file.buffer;

          file.contentHash = sha256Buffer(buffer);

          const result = await uploadBufferToCloudinary(buffer, {
            folder: folderFor(subfolder),
            public_id: safePublicId(file.originalname, { keepExtension: resourceType === 'raw' }),
            resource_type: resourceType,
            // Resumes/PDFs must be downloadable/viewable under their own
            // name later — Cloudinary needs the resource type set to "raw"
            // for non-image files, which we pass in via resourceType above.
          });

          file.cloudinaryUrl = result.secure_url;
          file.publicId = result.public_id;
          file.bytes = result.bytes;
        })
      );
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Deletes an asset from Cloudinary by public_id, ignoring "already gone"
// errors — the permanent-storage equivalent of the old safeUnlink() helper.
async function destroyCloudinaryAsset(publicId, resourceType = 'image') {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    console.error('[upload] Failed to remove asset from Cloudinary:', publicId, err.message);
  }
}

const maxBytes = (parseInt(process.env.MAX_UPLOAD_MB, 10) || 10) * 1024 * 1024;

const memoryStorage = multer.memoryStorage();

const uploadProjectImage = multer({
  storage: memoryStorage,
  fileFilter: fileFilterFor(ALLOWED_IMAGE),
  limits: { fileSize: maxBytes },
});

// Certificates support multiple images per record (JPG/JPEG/PNG/WebP only).
// Used for both the initial upload on create and for adding more images to
// an existing certificate later.
const MAX_CERTIFICATE_IMAGES = 10;
const uploadCertificateImages = multer({
  storage: memoryStorage,
  fileFilter: fileFilterFor(ALLOWED_IMAGE),
  limits: { fileSize: maxBytes, files: MAX_CERTIFICATE_IMAGES },
});

const uploadResume = multer({
  storage: memoryStorage,
  fileFilter: fileFilterFor(ALLOWED_RESUME),
  limits: { fileSize: maxBytes },
});

// Admin profile picture — reuses the same image pipeline as project/
// certificate images, just capped smaller since it's only ever shown as a
// small avatar.
const MAX_AVATAR_MB = 5;
const uploadAvatar = multer({
  storage: memoryStorage,
  fileFilter: fileFilterFor(ALLOWED_IMAGE),
  limits: { fileSize: MAX_AVATAR_MB * 1024 * 1024 },
});

module.exports = {
  uploadProjectImage,
  uploadCertificateImages,
  uploadResume,
  uploadAvatar,
  uploadToProjects: makeCloudinaryUploader('projects'),
  uploadToCertificates: makeCloudinaryUploader('certificates'),
  uploadToResume: makeCloudinaryUploader('resume', { resourceType: 'raw' }),
  uploadToAvatar: makeCloudinaryUploader('avatar'),
  destroyCloudinaryAsset,
  MAX_CERTIFICATE_IMAGES,
};
