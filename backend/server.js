require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const { initDb } = require('./db/db');
const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const certificateRoutes = require('./routes/certificates');
const resumeRoutes = require('./routes/resume');
const dashboardRoutes = require('./routes/dashboard');
const contentRoutes = require('./routes/content');
require('./config/cloudinary'); // validates Cloudinary env vars up front and logs a clear warning if missing

if (!process.env.JWT_SECRET) {
  console.error(
    '[server] Missing JWT_SECRET environment variable. Login and all authenticated admin routes will fail until this is set.'
  );
}

const app = express();

// Render (like most PaaS hosts) puts the app behind a reverse proxy, which
// sets X-Forwarded-For to the real client IP. Without this, Express treats
// every request as coming from the proxy's own IP, which breaks
// express-rate-limit's ability to tell users apart (and makes it log an
// ERR_ERL_UNEXPECTED_X_FORWARDED_FOR warning on every request). `1` means
// "trust exactly one hop of proxy," which matches Render's setup.
app.set('trust proxy', 1);

// ---------------------------------------------------------------------------
// Security & core middleware
// ---------------------------------------------------------------------------
app.use(helmet());

// Gzip/brotli-negotiated compression for every JSON/text response. This is
// one of the cheapest wins for perceived page speed: API payloads (project
// lists, certificate lists with many image URLs, etc.) shrink significantly
// over the wire with essentially no CPU cost for a portfolio-sized app.
app.use(compression());

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Lightweight request logger. Deliberately not a new dependency (morgan) —
// this is enough to see method/path/status/duration in the logs when
// debugging upload or API issues in production.
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`[req] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// General API rate limit (in addition to the stricter login limiter).
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// ---------------------------------------------------------------------------
// Database readiness gate. Set by the initDb() catch handler further down if
// startup failed. Registered here, BEFORE the real routes, so that if the
// database never initialized, every /api request gets a clear, honest 503
// explaining why — instead of either a mysterious route-level 404 (if we let
// requests fall through to routes that will just throw) or a platform-level
// 404 (if we process.exit and nothing is listening at all).
// ---------------------------------------------------------------------------
let dbInitError = null;
app.use('/api', (req, res, next) => {
  if (dbInitError) {
    return res.status(503).json({
      error: 'Server is not ready: database initialization failed.',
      detail: dbInitError.message,
    });
  }
  next();
});

// ---------------------------------------------------------------------------
// Note: uploaded images/resume/avatar files are no longer served from this
// server at all. They live permanently on Cloudinary and the database
// stores their full HTTPS URL directly, so there is no local /uploads
// static route any more (and nothing on Render's ephemeral disk to lose on
// restart/redeploy).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/content', contentRoutes);

// ---------------------------------------------------------------------------
// 404 + centralized error handling (never leak stack traces / secrets)
// ---------------------------------------------------------------------------
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('Unsupported file type')) {
    return res.status(400).json({ error: err.message });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File is too large.' });
  }
  if (err && err.code === 'LIMIT_FILE_COUNT') {
    return res.status(400).json({ error: 'Too many images in one upload. Please upload fewer at a time.' });
  }
  if (err && err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Unexpected file field in upload.' });
  }
  console.error('[server error]', err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const PORT = process.env.PORT || 5000;

// A single failed attempt to reach the database on boot is often just a
// managed Postgres instance (e.g. Neon free tier) still waking up from
// being suspended — not a real problem. Retry a few times with a short
// delay before treating it as a genuine startup failure.
async function initDbWithRetries(attempts = 3, delayMs = 3000) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await initDb();
      return;
    } catch (err) {
      if (attempt === attempts) throw err;
      console.warn(
        `[startup] Database not ready yet (attempt ${attempt}/${attempts}): ${err.message}. Retrying in ${delayMs}ms…`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

initDbWithRetries()
  .then(async () => {
    app.listen(PORT, () => {
      console.log(`Portfolio backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    // Do NOT process.exit here. On Render (and most PaaS hosts), a process
    // that exits before binding a port means the proxy has nothing to route
    // to — every single request, including ones with nothing to do with the
    // database, comes back as a generic platform 404. That makes a database
    // problem look identical to a missing-route problem and wastes hours of
    // debugging. Instead: log the real cause loudly, then still bind the
    // port and answer every /api request with a clear, honest 503 so it's
    // immediately obvious this is a startup/database issue.
    console.error('==========================================================');
    console.error('[server] FATAL: database initialization failed.');
    console.error('[server] The server will still start and bind to PORT so');
    console.error('[server] you get a clear error instead of a generic 404,');
    console.error('[server] but NO API route will work until this is fixed.');
    console.error('[server] Common causes: wrong/missing DATABASE_URL, Neon');
    console.error('[server] project paused or deleted, SSL required but not');
    console.error('[server] negotiated, or IP/network restrictions on the DB.');
    console.error('[server] Underlying error:', err.message);
    console.error('==========================================================');

    dbInitError = err;

    app.listen(PORT, () => {
      console.log(`Portfolio backend running (DEGRADED — DB init failed) on http://localhost:${PORT}`);
    });
  });
