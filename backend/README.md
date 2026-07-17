# Backend — Sivaraj S Portfolio API

Express + PostgreSQL (`pg`) + JWT + bcrypt + multer + Cloudinary.

See the top-level [`../README.md`](../README.md) for full setup instructions.

Quick start:

```bash
npm install
cp .env.example .env    # then edit DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, CLOUDINARY_*
npm start                # http://localhost:5000
```

On first run this connects to `DATABASE_URL` (e.g. a Neon Postgres database),
creates the required tables if they don't exist yet, and seeds:
- one admin account, from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`
- the existing GeoServe, Hair Return Naturals, and Koorakotta projects

## File storage (Cloudinary)

Every uploaded file — project images, certificate images, resumes, admin
avatars — is uploaded straight to [Cloudinary](https://cloudinary.com) and
never touches the server's local disk. This is required on Render (and most
PaaS hosts): the local filesystem is ephemeral and gets wiped on every
restart/redeploy, which is why files used to disappear after a couple of
days. Cloudinary URLs are permanent, so once a URL is saved to Postgres it
keeps working indefinitely.

Set these in `.env` (get them from your Cloudinary dashboard):

```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Uploaded images (projects, certificates, avatar) are resized (max 1920px)
and recompressed with `sharp` in memory before being uploaded to Cloudinary,
and hashed so exact duplicate uploads are rejected. Resumes are uploaded
as-is (`resource_type: raw`). The database stores each file's Cloudinary
`secure_url` (for display) and `public_id` (so it can be deleted/replaced
later) — there is no local `/uploads` directory or static route any more.

