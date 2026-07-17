import axios from 'axios'

const baseURL = import.meta.env.VITE_API_URL || ''

export const api = axios.create({ baseURL: `${baseURL}/api` })

// Attach the admin JWT (if present) to every outgoing request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// If a token has expired/is invalid, clear it so the UI falls back to the login page.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem('admin_token')
      localStorage.removeItem('admin_email')
    }
    return Promise.reject(err)
  }
)

// ---------------------------------------------------------------------------
// Lightweight GET cache. The public site's content (projects, certificates,
// resume) changes rarely, but pages get revisited a lot (nav back and forth,
// StrictMode double-effects in dev, multiple components wanting the same
// data). This dedupes concurrent identical GETs and serves a short-lived
// cached copy instead of re-hitting the network every time — any admin
// mutation clears it so edits show up immediately.
// ---------------------------------------------------------------------------
const GET_CACHE_TTL_MS = 60_000
const getCache = new Map() // key -> { expires, promise }

function cacheKey(url, params) {
  return `${url}::${params ? JSON.stringify(params) : ''}`
}

export function cachedGet(url, config) {
  const key = cacheKey(url, config?.params)
  const now = Date.now()
  const hit = getCache.get(key)
  if (hit && hit.expires > now) return hit.promise

  const promise = api.get(url, config).catch((err) => {
    getCache.delete(key) // don't cache failures
    throw err
  })
  getCache.set(key, { expires: now + GET_CACHE_TTL_MS, promise })
  return promise
}

export function clearApiCache() {
  getCache.clear()
}

// Any create/update/delete should invalidate the cache so the public site
// and admin panel never show stale data after an edit.
api.interceptors.response.use((res) => {
  const method = (res.config?.method || 'get').toLowerCase()
  if (method !== 'get') clearApiCache()
  return res
})

export function fileUrl(path) {
  if (!path) return null
  // Uploaded images/resume/avatar files are served directly from Cloudinary
  // now, so `path` is normally already a full https:// URL — return it
  // as-is. The relative-path branch below only exists so any leftover
  // legacy `/uploads/...` value (from before the move to Cloudinary) still
  // resolves instead of breaking.
  if (/^https?:\/\//i.test(path)) return path
  return `${baseURL}${path}`
}

// Dedicated forced-download endpoint (see backend/routes/resume.js) — always
// use this for the public "Download Resume" buttons instead of fileUrl(),
// since only this route guarantees a download (via Content-Disposition)
// instead of an in-browser PDF preview when frontend and backend are on
// different origins.
export function resumeDownloadUrl() {
  return `${baseURL}/api/resume/download`
}

export default api
