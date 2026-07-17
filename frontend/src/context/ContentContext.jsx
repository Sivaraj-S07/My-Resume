import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api'
import { profile as defaultProfile, skillGroups as defaultSkillGroups, timeline as defaultTimeline } from '../data'

// The default copy for every editable piece of the Home and About pages.
// This mirrors exactly what used to be hardcoded across data.js and the
// Hero/About/Skills/Timeline components, so the site looks identical until
// an admin actually changes something in the Content section — and so the
// public site still has correct copy even if the /api/content request
// fails (offline backend, cold-starting free-tier host, etc).
export const defaultContent = {
  profile: {
    name: defaultProfile.name,
    role: defaultProfile.role,
    location: defaultProfile.location,
    coords: defaultProfile.coords,
    mapsUrl: defaultProfile.mapsUrl,
    email: defaultProfile.email,
    github: defaultProfile.github,
    linkedin: defaultProfile.linkedin,
    about: defaultProfile.about,
    education: { ...defaultProfile.education },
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
    groups: defaultSkillGroups,
  },
  timeline: {
    eyebrow: '04 / Timeline',
    heading: 'Education & experience.',
    entries: defaultTimeline,
  },
  footer: {
    tagline:
      'Full stack web developer building geo-aware marketplaces and e-commerce platforms from Gingee, Tamil Nadu.',
  },
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Merge server content on top of the defaults, field by field. Arrays and
// strings from the server win only when non-empty; anything missing, null,
// or blank falls back to the default so a partial/incomplete record (or an
// admin momentarily clearing a field) can never blank out a whole section of
// the public site.
function mergeContent(base, incoming) {
  if (incoming === undefined || incoming === null) return base

  if (Array.isArray(base)) {
    return Array.isArray(incoming) && incoming.length > 0 ? incoming : base
  }

  if (isPlainObject(base)) {
    const result = { ...base }
    for (const key of Object.keys(base)) {
      result[key] = mergeContent(base[key], incoming[key])
    }
    return result
  }

  if (typeof base === 'string') {
    return typeof incoming === 'string' && incoming.trim() !== '' ? incoming : base
  }

  return incoming !== undefined ? incoming : base
}

const ContentContext = createContext(null)

export function ContentProvider({ children }) {
  const [content, setContent] = useState(defaultContent)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    return api
      .get('/content')
      .then((res) => setContent(mergeContent(defaultContent, res.data)))
      .catch(() => setContent(defaultContent))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <ContentContext.Provider value={{ content, loading, refresh: load }}>
      {children}
    </ContentContext.Provider>
  )
}

export function useContent() {
  const ctx = useContext(ContentContext)
  if (!ctx) throw new Error('useContent must be used within a ContentProvider')
  return ctx
}
