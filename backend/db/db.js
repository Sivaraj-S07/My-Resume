const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

if (!process.env.DATABASE_URL) {
  console.error('[db] Missing DATABASE_URL environment variable.');
}

// Decide whether to use SSL for the Postgres connection. We can't rely on the
// connection string literally containing "sslmode=require" — different tools
// (Neon's dashboard, psql, various hosts) format the string differently, and
// it's easy to paste a connection string that's missing that exact query
// param even though the provider still requires SSL. Instead: assume SSL is
// needed for any non-local host, and only skip it for actual localhost/local
// network connections. This can be overridden with PGSSL=disable if you're
// intentionally connecting to a Postgres instance that doesn't use SSL.
function resolveSsl(connectionString) {
  if (process.env.PGSSL === 'disable') return undefined;
  if (!connectionString) return undefined;
  const isLocal = /(^|@)(localhost|127\.0\.0\.1|::1)(:|\/)/.test(connectionString);
  if (isLocal) return undefined;
  return { rejectUnauthorized: false };
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: resolveSsl(process.env.DATABASE_URL),
  // Connection pool tuning: bound how many concurrent clients we open (a
  // small portfolio app never needs more than a handful, and an unbounded
  // pool is a common source of "why is the DB slow under load" surprises),
  // and release idle clients quickly instead of holding connections open.
  //
  // connectionTimeoutMillis is intentionally generous (default 20s, not the
  // library's usual few-second default): managed free-tier Postgres (e.g.
  // Neon) suspends the database when idle and can take several seconds to
  // wake back up on the next connection. A short timeout here would make
  // that normal cold start look like a broken database.
  max: parseInt(process.env.PG_POOL_MAX, 10) || 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: parseInt(process.env.PG_CONNECT_TIMEOUT_MS, 10) || 20_000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected error on idle client', err);
});

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
async function createSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      avatar_path TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      tag TEXT,
      description TEXT,
      stack TEXT,           -- JSON stringified array
      live_url TEXT,
      github_url TEXT,
      image_path TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_projects_sort_order ON projects(sort_order);

    CREATE TABLE IF NOT EXISTS certificates (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      event_name TEXT,
      organization TEXT,
      cert_date TEXT,
      description TEXT,
      category TEXT,
      file_path TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_certificates_cert_date ON certificates(cert_date DESC);

    -- One certificate can now have many images. file_path on the certificates
    -- row above is kept only as a legacy pointer for records created before
    -- this table existed (see migrateCertificateImages below).
    CREATE TABLE IF NOT EXISTS certificate_images (
      id SERIAL PRIMARY KEY,
      certificate_id INTEGER NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
      file_path TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_certificate_images_certificate_id ON certificate_images(certificate_id);

    CREATE TABLE IF NOT EXISTS resumes (
      id SERIAL PRIMARY KEY,
      file_path TEXT NOT NULL,
      original_name TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id SERIAL PRIMARY KEY,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      detail TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Single-row table holding every piece of editable copy for the public
    -- Home and About pages (profile details, hero tagline, about/skills/
    -- timeline sections, footer blurb). Stored as one JSONB blob rather than
    -- a table-per-section: the shape mirrors the frontend's defaults closely
    -- and the whole thing is small enough that "one row, one column" is
    -- simpler to reason about than a dozen narrow tables for what is, in
    -- practice, always read and written as a single document.
    CREATE TABLE IF NOT EXISTS site_content (
      id INTEGER PRIMARY KEY DEFAULT 1,
      content JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Columns added after the tables above may already exist in an older
  // deployment's database (created before content-hash based duplicate
  // detection existed) — on a database like that, the CREATE TABLE IF NOT
  // EXISTS statements above are no-ops and never add these columns, so they
  // MUST be added here, explicitly, before anything (like the index below)
  // tries to reference them. ADD COLUMN IF NOT EXISTS keeps every upgrade
  // path — brand-new DB or years-old one — ending up with the same schema.
  await pool.query('ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_hash TEXT');
  await pool.query('ALTER TABLE certificate_images ADD COLUMN IF NOT EXISTS file_hash TEXT');
  // Added for Admin Profile Management — safe no-op on databases that
  // already have these columns (e.g. freshly created via the CREATE TABLE
  // above), required for upgrading an existing deployment's database.
  await pool.query('ALTER TABLE admins ADD COLUMN IF NOT EXISTS name TEXT');
  await pool.query('ALTER TABLE admins ADD COLUMN IF NOT EXISTS avatar_path TEXT');

  // Cloudinary public_id columns — required to delete/replace an asset on
  // Cloudinary later (the URL alone isn't enough for the Admin API). Added
  // via ALTER TABLE (rather than only in CREATE TABLE above) so upgrading an
  // existing deployment's database — which may still have local file paths
  // in these *_path/file_path columns from before this migration — also
  // gets the new columns without losing any existing rows.
  await pool.query('ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_public_id TEXT');
  await pool.query('ALTER TABLE certificate_images ADD COLUMN IF NOT EXISTS public_id TEXT');
  await pool.query('ALTER TABLE resumes ADD COLUMN IF NOT EXISTS public_id TEXT');
  await pool.query('ALTER TABLE admins ADD COLUMN IF NOT EXISTS avatar_public_id TEXT');

  // Only safe to create now that file_hash is guaranteed to exist on both
  // brand-new and pre-existing databases.
  await pool.query(
    'CREATE INDEX IF NOT EXISTS idx_certificate_images_hash ON certificate_images(certificate_id, file_hash)'
  );
}

// ---------------------------------------------------------------------------
// Migrate older single-image certificates onto the new certificate_images
// table. Safe to run on every boot: it only touches certificates that have a
// legacy file_path but no rows in certificate_images yet, so it never
// duplicates data and never touches already-migrated / brand-new records.
// ---------------------------------------------------------------------------
async function migrateCertificateImages() {
  try {
    // Older deployments created file_path as NOT NULL. Relax that so a
    // certificate can (temporarily, mid-edit) rely solely on
    // certificate_images. Postgres treats this as a no-op if already nullable.
    await pool.query('ALTER TABLE certificates ALTER COLUMN file_path DROP NOT NULL');
  } catch (err) {
    console.error('[db] Could not relax certificates.file_path NOT NULL constraint:', err.message);
  }

  try {
    const { rows } = await pool.query(`
      INSERT INTO certificate_images (certificate_id, file_path, sort_order)
      SELECT c.id, c.file_path, 0
      FROM certificates c
      WHERE c.file_path IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM certificate_images ci WHERE ci.certificate_id = c.id
        )
      RETURNING id
    `);
    if (rows.length > 0) {
      console.log(`[db] Migrated ${rows.length} legacy certificate image(s) into certificate_images.`);
    }
  } catch (err) {
    console.error('[db] Certificate image migration failed:', err.message);
  }
}

// ---------------------------------------------------------------------------
// Seed the admin account (only if the admins table is empty)
// ---------------------------------------------------------------------------
async function seedAdmin() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM admins');
  if (rows[0].c > 0) return;

  const email = process.env.ADMIN_EMAIL || 'sivarajmec24@gmail.com';
  const rawPassword = process.env.ADMIN_PASSWORD || 'Sivaraj@2007';
  const name = process.env.ADMIN_NAME || 'Sivaraj S';
  const hash = bcrypt.hashSync(rawPassword, 12);

  await pool.query('INSERT INTO admins (email, password_hash, name) VALUES ($1, $2, $3)', [email, hash, name]);
  console.log(`[db] Seeded admin account for ${email}`);
}

// ---------------------------------------------------------------------------
// Seed the initial set of projects, so the site is not empty on first boot.
// Safe to run multiple times (checks first).
// ---------------------------------------------------------------------------
async function seedContent() {
  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS c FROM projects');
  if (countRows[0].c === 0) {
    const insert = async (p) => {
      await pool.query(
        `INSERT INTO projects (name, tag, description, stack, live_url, github_url, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [p.name, p.tag, p.description, p.stack, p.live_url, p.github_url, p.sort_order]
      );
    };

    await insert({
      name: 'GeoServe',
      tag: 'Geo-based local services marketplace',
      description:
        'A location-aware marketplace connecting users with nearby workers across service categories, built with dedicated User, Worker, and Admin portals and real-time geospatial matching.',
      stack: JSON.stringify(['React', 'Node.js', 'Express', 'PostgreSQL', 'Vercel']),
      live_url: 'https://geo-serve.vercel.app',
      github_url: 'https://github.com/Sivaraj-S07',
      sort_order: 1,
    });
    await insert({
      name: 'Hair Return Naturals',
      tag: 'Ayurvedic hair care e-commerce platform',
      description:
        'A full e-commerce platform for an Ayurvedic hair care brand, with a customer storefront, secure backend API, and an admin panel for catalog and order management.',
      stack: JSON.stringify(['React', 'Node.js', 'PostgreSQL', 'Vercel']),
      live_url: 'https://hair-naturals.vercel.app',
      github_url: 'https://github.com/Sivaraj-S07',
      sort_order: 2,
    });
    await insert({
      name: 'Koorakotta',
      tag: 'Portfolio project',
      description: 'Add a description for this project from the Admin Portal.',
      stack: JSON.stringify([]),
      live_url: 'https://Koorakotta.vercel.app',
      github_url: '',
      sort_order: 3,
    });
  }
}

// ---------------------------------------------------------------------------
// Default copy for the Home and About pages. This mirrors exactly what used
// to be hardcoded in the frontend (src/data.js + the Hero/About/Skills/
// Timeline components) so that a brand-new database renders an identical
// site to before this feature existed — the admin only sees a difference
// once they actually change something in the Content section.
// ---------------------------------------------------------------------------
const DEFAULT_SITE_CONTENT = {
  profile: {
    name: 'Sivaraj S',
    role: 'Full Stack Web Developer',
    location: 'Gingee, Tamil Nadu, India',
    coords: '12.2526° N, 79.4093° E',
    mapsUrl: 'https://www.google.com/maps?q=12.252632,79.409256',
    email: 'sivarajmec24@gmail.com',
    github: 'https://github.com/Sivaraj-S07',
    linkedin: 'https://www.linkedin.com/in/sivarajmec24',
    about:
      "I'm passionate about learning new things and quickly picking up technical concepts. I communicate well, connect easily with people, and enjoy teamwork and solving real problems — always eager to learn and grow.",
    education: {
      degree: 'B.E. — Computer Science & Engineering',
      college: 'Mailam Engineering College, Anna University',
      period: '2024 – 2028',
      semester: 'III Year · 5th Semester',
      cgpa: '8.9',
      cgpaScale: '10',
    },
  },
  hero: {
    badge: 'Available for opportunities',
    tagline:
      'I build full-stack products end to end — from geo-aware marketplaces to e-commerce platforms — with clean architecture and an eye for detail.',
  },
  about: {
    eyebrow: '02 / About',
    heading: 'Full stack development, grounded in curiosity.',
    traits: [
      {
        title: 'Ships full products',
        body: 'From database schema to deployed UI, I take projects end to end — frontend, backend, and infra.',
      },
      {
        title: 'Learns fast',
        body: "New stacks and tools don't slow me down — I pick up technical concepts quickly and put them to work.",
      },
      {
        title: 'Grounded in fundamentals',
        body: 'Currently deepening my CS foundation at Anna University while building real, production-facing apps.',
      },
    ],
  },
  skills: {
    eyebrow: '03 / Skills',
    heading: 'The stack, layer by layer.',
    subtitle:
      'Ordered the way a request actually flows — from language, through the interface, down to where the data lives.',
    groups: [
      {
        label: 'Languages',
        layer: '01',
        items: [
          { name: 'C', level: 88 },
          { name: 'C++', level: 82 },
          { name: 'Python', level: 85 },
          { name: 'Java', level: 78 },
        ],
      },
      {
        label: 'Frontend',
        layer: '02',
        items: [
          { name: 'HTML', level: 92 },
          { name: 'CSS', level: 88 },
          { name: 'JavaScript', level: 90 },
          { name: 'React', level: 85 },
        ],
      },
      {
        label: 'Backend',
        layer: '03',
        items: [
          { name: 'Node.js', level: 82 },
          { name: 'Express', level: 80 },
        ],
      },
      {
        label: 'Database',
        layer: '04',
        items: [
          { name: 'MongoDB', level: 78 },
          { name: 'MySQL', level: 80 },
          { name: 'PostgreSQL', level: 82 },
        ],
      },
      {
        label: 'DevOps & Hosting',
        layer: '05',
        items: [
          { name: 'Render', level: 78 },
          { name: 'Vercel', level: 85 },
        ],
      },
    ],
  },
  timeline: {
    eyebrow: '04 / Timeline',
    heading: 'Education & experience.',
    entries: [
      {
        id: 'edu',
        type: 'Education',
        title: 'B.E. — Computer Science & Engineering',
        org: 'Mailam Engineering College, Anna University',
        period: '2024 – 2028',
        description:
          'Currently in III Year, 5th Semester, maintaining an 8.9 CGPA while building production apps alongside coursework.',
      },
      {
        id: 'geoserve-exp',
        type: 'Project',
        title: 'GeoServe — Geo-based Services Marketplace',
        org: 'Team Infinity Coders · Hackathon',
        period: '2025',
        description:
          'Designed and built a geo-aware marketplace end to end — User, Worker, and Admin portals — under hackathon time constraints with a full MERN-style stack.',
      },
      {
        id: 'hrn-exp',
        type: 'Project',
        title: 'Hair Return Naturals — E-commerce Platform',
        org: 'Independent build',
        period: '2025 – Present',
        description:
          'Built a complete Ayurvedic hair care e-commerce platform independently: customer storefront, backend API, and admin panel, with a focus on responsive UI and security hardening.',
      },
    ],
  },
  footer: {
    tagline:
      'Full stack web developer building geo-aware marketplaces and e-commerce platforms from Gingee, Tamil Nadu.',
  },
};

// ---------------------------------------------------------------------------
// Seed the single site_content row (only if it doesn't already exist), so
// the Home/About pages render their normal copy on a brand-new database and
// the admin's Content section always has a starting point to edit from.
// ---------------------------------------------------------------------------
async function seedSiteContent() {
  const { rows } = await pool.query('SELECT id FROM site_content WHERE id = 1');
  if (rows.length > 0) return;
  await pool.query('INSERT INTO site_content (id, content) VALUES (1, $1)', [
    JSON.stringify(DEFAULT_SITE_CONTENT),
  ]);
}

async function logActivity(action, entity, detail = '') {
  await pool.query(
    'INSERT INTO activity_logs (action, entity, detail) VALUES ($1, $2, $3)',
    [action, entity, detail]
  );
}

// ---------------------------------------------------------------------------
// Initialization entry point — call this once at server startup and await it
// before accepting requests.
// ---------------------------------------------------------------------------
async function initDb() {
  await createSchema();
  await migrateCertificateImages();
  await seedAdmin();
  await seedContent();
  await seedSiteContent();
}

module.exports = { pool, initDb, logActivity, DEFAULT_SITE_CONTENT };
