import { useEffect, useState } from 'react'
import api from '../api'

// Module-scoped cache so every component that wants the active resume (the
// Navbar download button, the mobile menu, the Footer, etc.) shares a single
// in-flight request and a single cached result instead of each firing its
// own GET /api/resume on mount. This directly cuts down on redundant network
// requests across the public site.
let cachedResume = null
let inFlight = null

function fetchResume() {
  if (cachedResume !== null) return Promise.resolve(cachedResume)
  if (inFlight) return inFlight

  inFlight = api
    .get('/resume')
    .then((res) => {
      cachedResume = res.data || null
      return cachedResume
    })
    .catch(() => {
      cachedResume = null
      return null
    })
    .finally(() => {
      inFlight = null
    })

  return inFlight
}

export function invalidateResumeCache() {
  cachedResume = null
  inFlight = null
}

export default function useResume() {
  const [resume, setResume] = useState(cachedResume)
  const [loading, setLoading] = useState(cachedResume === null)

  useEffect(() => {
    let cancelled = false
    fetchResume().then((data) => {
      if (!cancelled) {
        setResume(data)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { resume, loading }
}
