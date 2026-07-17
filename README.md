# Sivaraj S — Portfolio (Multi-page + Admin Portal)

A full-stack rebuild of the portfolio site: a multi-page React site (React Router,
one URL per section) backed by an Express + PostgreSQL API, with a secure Admin
Portal for managing the Home/About page content, projects, certificates, and
the resume file.

```
sivaraj-portfolio/
├── frontend/   React + Vite + Tailwind (the public site + admin UI)
└── backend/    Express + PostgreSQL API (auth, uploads, content)
```

## What's included

- **Multi-page routing** — Home (`/`), About (`/about`), Projects (`/projects`),
  Certificates (`/certificates`), Contact (`/contact`). Each is a real route;
  back/forward and refresh all work. There is no `/status` or `/resume` page —
  the resume is served as a direct **Download Resume** button (Navbar, Footer,
  and Hero) that always points at whatever the admin has most recently
  uploaded, instead of a dedicated page. The button links to a dedicated
  `GET /api/resume/download` endpoint (not the raw uploaded-file URL), which
  sends the PDF with `Content-Disposition: attachment` — this guarantees a
  real download instead of the browser's built-in PDF preview, even when the
  frontend and backend are deployed on different domains. If the admin
  hasn't uploaded a resume yet, the Navbar and Hero download buttons fall
  back to generating a simple one-page resume on the fly (client-side, via
  `jsPDF`) from the portfolio content already on the site — name, role,
  about, skills, experience, projects, education, and contact/social links —
  omitting any section that has no data.
- **Admin Portal** at `/admin` (also `/admin/login` or `/flashadmin`) — JWT-based
  login, protected dashboard, a **Content** section for editing every piece of
  text on the Home and About pages (profile, hero tagline, about cards,
  skills, timeline, footer blurb), full CRUD for projects, certificates,
  and the resume file — including delete-image, replace-image, image preview
  before upload, upload progress, and success/error toast notifications —
  plus a **Profile** section for the admin to update their name, email, and
  password (bcrypt-hashed), and optionally upload a profile picture.
- **Dashboard** with total counts, recent uploads, and a recent-activity log.
- **Security** — bcrypt-hashed password, JWT auth on all write endpoints, a
  stricter rate limit on login, general API rate limiting, Helmet security
  headers, `express-validator` input validation, and file-type/size validation
  on every upload.
- **Performance** — gzip/brotli response compression, long-lived cache headers
  on uploaded files, automatic image resizing/compression on upload (via
  `sharp`), route-level code-splitting on the frontend (`React.lazy`), a
  short-lived GET cache to cut down on redundant network requests, vendor
  chunk splitting in the production build, and non-render-blocking font
  loading.
- **Upload reliability** — every image upload is content-hashed so exact
  duplicate images are automatically rejected, orphaned upload files are
  swept on server startup, and replacing a resume/image no longer leaves the
  old file behind on disk.
- **PostgreSQL database** (via `pg`, hosted on [Neon](https://neon.tech) or
  any Postgres provider) — all dynamic content (projects, certificates,
  resume, activity log) lives in the tables created automatically on
  first run (see `backend/db/db.js`).

## Prerequisites

- Node.js 18 or newer
- npm
- A PostgreSQL database connection string (e.g. a free [Neon](https://neon.tech)
  project). Local Postgres works too — anything `pg` can connect to.

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Open `.env` and set:
- `DATABASE_URL` — your Postgres connection string (e.g. from Neon; keep
  `sslmode=require` if your provider needs SSL, which Neon does).
- `JWT_SECRET` — any long random string.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` —
  from your [Cloudinary](https://cloudinary.com) dashboard (free tier is
  plenty). Every uploaded image/resume/avatar is stored there permanently —
  see "File storage" below.

The admin account is seeded automatically the first time the server starts
(and connects to the database), using `ADMIN_EMAIL` / `ADMIN_PASSWORD` from
`.env` — by default this is the same Gmail address already shown on the
portfolio, with the password `Sivaraj@2007`. **Log in once and change this
password** from the Admin Portal, or edit `.env` before first run.

```bash
npm start
```

On first boot the server connects to `DATABASE_URL`, creates all tables if
they don't exist yet, runs a one-time legacy-data migration (safe to run on
every boot), seeds the admin account, and seeds starter projects if the
`projects` table is empty.

The API runs at `http://localhost:5000`. A health check is available at
`http://localhost:5000/api/health`.

## 2. Frontend setup

In a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The site runs at `http://localhost:5173`. In development, Vite proxies `/api`
to the backend automatically — you don't need to change `VITE_API_URL` unless
you deploy the two apps to different domains (see below). Uploaded
images/resume/avatar files are served directly from Cloudinary, not through
this proxy.

## 3. Using the Admin Portal

1. Go to `http://localhost:5173/admin`.
2. Log in with the seeded admin email and password.
3. From the sidebar you can manage:
   - **Content** — every editable piece of text on the Home and About pages:
     your name/role/bio/education, the hero tagline, the About highlight
     cards, the Skills groups, the Timeline entries, and the footer blurb.
   - **Projects**, **Certificates**, and the **Resume** file.

   Everything you save here appears on the public site immediately — nothing
   is hardcoded. Uploading a new resume instantly replaces the file behind
   every "Download Resume" button on the site.

To add the Koorakotta project (or any other), log in and use
**Projects → Add project** with:
- Name: `Koorakotta`
- Live URL: `https://Koorakotta.vercel.app`

## 4. Production build

```bash
cd frontend
npm run build
```

This outputs static files to `frontend/dist/`, ready to deploy to any static
host (Vercel, Netlify, etc.). The build splits vendor code into separate
cacheable chunks and lazy-loads every route.

For the backend, deploy `backend/` to any Node host (Render, Railway, a VPS,
etc.). The database itself lives in Postgres (e.g. Neon), and every uploaded
file lives on Cloudinary — neither depends on the host's local disk, so a
free/ephemeral-disk host like Render works fine and uploads survive every
restart and redeploy. Set real environment variables from `.env.example` —
in particular `DATABASE_URL` (your Postgres connection string), `JWT_SECRET`,
`CLIENT_URL` (your deployed frontend URL, for CORS), `ADMIN_EMAIL` /
`ADMIN_PASSWORD` for the first run, and `CLOUDINARY_CLOUD_NAME` /
`CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`.

Then, in the frontend's `.env`, set:

```
VITE_API_URL=https://your-backend-domain.com
```

and rebuild.

## Notes

- File uploads accept JPG, JPEG, PNG, WEBP (images) and PDF (resume), with a
  size limit (`MAX_UPLOAD_MB` in `backend/.env`, default 10 MB). Images are
  automatically downscaled (max 1920px) and recompressed in memory, then
  uploaded straight to Cloudinary — nothing is ever written to the server's
  local disk, so files are never lost on restart/redeploy.
- **Upgrading an existing deployment?** Any project/certificate/resume/avatar
  rows created before this change point at local `/uploads/...` paths that no
  longer exist once the server redeploys with these changes. Those old files
  can't be recovered — re-upload each image/resume/avatar once from the Admin
  Portal after deploying, and the new Cloudinary URL will replace it
  permanently.
- Database tables and seed data are created automatically in Postgres on
  first run — nothing to commit there.
- `package-lock.json` was removed from both `frontend/` and `backend/` since
  dependencies changed (`compression`, `sharp`, and `cloudinary` were added
  to the backend) — running `npm install` in each folder will regenerate it.
- All existing design, animations (Framer Motion), dark/light theme, and
  responsive layout from the original single-page site are preserved; only
  the navigation, content source, and the items described above changed.

## Fixing "`/admin` works on localhost but 404s / breaks in production"

**Root cause:** this app uses React Router's `BrowserRouter`, which relies on
client-side, HTML5-history-based routing. The Vite dev server has built-in
"history fallback" middleware, so *any* path (e.g. `/admin`) is transparently
served `index.html` locally, and React Router then matches the route. A
production static host has no idea `/admin` is a client-side route — it looks
for a real file or folder called `admin`, doesn't find one, and returns its
own 404 (or a blank/error page) *before React ever loads*. This is why
clicking a link on the site works (React Router intercepts it client-side)
but a direct visit, refresh, or bookmark of `/admin` fails.

**Fix — pick whichever matches your host** (the repo now includes all three,
so whichever platform you deploy `frontend/dist` to should just work):

- **Vercel** → `frontend/vercel.json` rewrites every path to `/index.html`.
- **Netlify** → `frontend/public/_redirects` does the same (copied into
  `dist/` on build).
- **Apache / a VPS** → `frontend/public/.htaccess` does the same (copied
  into `dist/` on build). Make sure `mod_rewrite` is enabled
  (`sudo a2enmod rewrite`) and `AllowOverride All` is set for the site's
  document root so `.htaccess` is actually read.
- **Nginx / a VPS** → Apache's `.htaccess` is ignored by Nginx. Add this to
  your server block instead:
  ```nginx
  location / {
    root /path/to/frontend/dist;
    try_files $uri $uri/ /index.html;
  }
  ```
- **Serving the frontend from the Express backend itself** (single-server
  deploy instead of a static host) — this repo's `backend/server.js` is
  API-only by design (see `README` above: frontend and backend deploy
  separately). If you instead want one server to serve both, add before the
  final 404 handler in `backend/server.js`:
  ```js
  app.use(express.static(path.join(__dirname, '../frontend/dist')))
  app.get(/^(?!\/api).*/, (req, res) =>
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'))
  )
  ```

**Other things to double-check in production** (these won't cause a 404 on
`/admin` specifically, but will break the Admin Portal's login/API calls
once the page does load):
- `frontend/.env` (or your host's env var settings) must set
  `VITE_API_URL=https://your-backend-domain.com` and be rebuilt — an empty
  value only works when frontend and backend share one origin (e.g. the
  single-server option above).
- `backend/.env` (or your Node host's env vars) must set
  `CLIENT_URL=https://your-frontend-domain.com` so CORS allows the deployed
  frontend to call the API; the default (`http://localhost:5173`) will block
  it in production.
- Both are separate concerns from the routing 404 above — you can verify the
  routing fix alone by confirming `https://your-domain.com/admin` returns
  the login page's HTML (not a host error page), even before wiring up
  `VITE_API_URL`.
