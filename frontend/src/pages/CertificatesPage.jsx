import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Award, ImageOff, ArrowLeft, ArrowRight, X } from 'lucide-react'
import { cachedGet, fileUrl } from '../api'

// How many thumbnails to show inline on a card before collapsing the rest
// into a "+N" overlay on the last visible tile.
const MAX_VISIBLE_THUMBS = 4

// New certificates only ever store JPG/JPEG/PNG/WebP, but records created
// before this feature existed may still point at a PDF. Guard against
// rendering those inside an <img> tag.
function isPdfUrl(url) {
  return typeof url === 'string' && url.toLowerCase().endsWith('.pdf')
}

export default function CertificatesPage() {
  const [certs, setCerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('All')
  const [lightbox, setLightbox] = useState(null) // { images, index, title }

  useEffect(() => {
    let cancelled = false
    cachedGet('/certificates')
      .then((res) => !cancelled && setCerts(res.data))
      .catch(() => !cancelled && setError('Could not load certificates right now.'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const categories = useMemo(() => {
    const set = new Set(certs.map((c) => c.category).filter(Boolean))
    return ['All', ...Array.from(set)]
  }, [certs])

  const filtered = category === 'All' ? certs : certs.filter((c) => c.category === category)

  function openLightbox(images, index, title) {
    if (!images || images.length === 0) return
    setLightbox({ images, index, title })
  }

  function stepLightbox(delta) {
    setLightbox((prev) => {
      if (!prev) return prev
      const total = prev.images.length
      const index = (prev.index + delta + total) % total
      return { ...prev, index }
    })
  }

  useEffect(() => {
    if (!lightbox) return
    function onKey(e) {
      if (e.key === 'Escape') setLightbox(null)
      if (e.key === 'ArrowLeft') stepLightbox(-1)
      if (e.key === 'ArrowRight') stepLightbox(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox])

  return (
    <section className="py-28 md:py-36">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="eyebrow text-teal-signal mb-3"
        >
          Certificates
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          Hackathons, workshops & recognitions.
        </motion.h1>

        {categories.length > 1 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`eyebrow px-4 py-2 rounded-full border transition-colors ${
                  category === c
                    ? 'bg-ink text-paper dark:bg-teal-signal dark:text-ink border-transparent'
                    : 'border-paper-line dark:border-ink-line hover:border-teal-signal'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {loading && <p className="mt-10 text-mute-light dark:text-mute-dark">Loading certificates…</p>}
        {error && <p className="mt-10 text-amber-signal">{error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <p className="mt-10 text-mute-light dark:text-mute-dark">No certificates in this category yet.</p>
        )}

        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((cert, i) => {
            const images = cert.images || []
            const visible = images.slice(0, MAX_VISIBLE_THUMBS)
            const extraCount = images.length - visible.length

            return (
              <motion.article
                key={cert.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.05 * i }}
                className="group rounded-3xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-md overflow-hidden hover:border-teal-signal/50 transition-colors"
              >
                {images.length === 0 ? (
                  <div className="h-40 flex items-center justify-center bg-paper dark:bg-ink border-b border-paper-line dark:border-ink-line">
                    <Award size={40} className="text-teal-signal" />
                  </div>
                ) : images.length === 1 && isPdfUrl(images[0].url) ? (
                  <a
                    href={fileUrl(images[0].url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-40 flex items-center justify-center bg-paper dark:bg-ink border-b border-paper-line dark:border-ink-line"
                  >
                    <Award size={40} className="text-teal-signal" />
                  </a>
                ) : images.length === 1 ? (
                  <button
                    type="button"
                    onClick={() => openLightbox(images, 0, cert.title)}
                    className="block w-full"
                  >
                    <img
                      src={fileUrl(images[0].url)}
                      alt={cert.title}
                      loading="lazy"
                      className="w-full h-40 object-cover border-b border-paper-line dark:border-ink-line"
                    />
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-0.5 border-b border-paper-line dark:border-ink-line">
                    {visible.map((img, idx) => (
                      <button
                        type="button"
                        key={img.id ?? img.url}
                        onClick={() => openLightbox(images, idx, cert.title)}
                        className="relative h-20 overflow-hidden"
                      >
                        <img
                          src={fileUrl(img.url)}
                          alt={`${cert.title} ${idx + 1}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        {idx === visible.length - 1 && extraCount > 0 && (
                          <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white font-display font-semibold">
                            +{extraCount}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-6">
                  {cert.category && <p className="eyebrow text-teal-signal">{cert.category}</p>}
                  <h3 className="mt-2 font-display text-lg font-semibold tracking-tight">{cert.title}</h3>
                  {cert.organization && (
                    <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
                      {cert.organization}
                      {cert.eventName ? ` · ${cert.eventName}` : ''}
                    </p>
                  )}
                  {cert.date && (
                    <p className="mt-1 font-mono text-xs text-mute-light dark:text-mute-dark">{cert.date}</p>
                  )}
                  {cert.description && (
                    <p className="mt-3 text-sm text-mute-light dark:text-mute-dark leading-relaxed">
                      {cert.description}
                    </p>
                  )}
                  {images.length > 0 ? (
                    <button
                      onClick={() => openLightbox(images, 0, cert.title)}
                      className="mt-4 inline-flex items-center gap-1.5 eyebrow text-teal-signal hover:opacity-80 transition-opacity"
                    >
                      View {images.length > 1 ? `${images.length} images` : 'certificate'}
                    </button>
                  ) : (
                    <span className="mt-4 inline-flex items-center gap-1.5 eyebrow text-mute-light dark:text-mute-dark">
                      <ImageOff size={12} /> No image yet
                    </span>
                  )}
                </div>
              </motion.article>
            )
          })}
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-5 right-5 text-white/80 hover:text-white"
            aria-label="Close preview"
          >
            <X size={26} />
          </button>

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                stepLightbox(-1)
              }}
              className="absolute left-4 sm:left-8 text-white/80 hover:text-white"
              aria-label="Previous image"
            >
              <ArrowLeft size={30} />
            </button>
          )}

          <figure className="max-w-full max-h-[85vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={fileUrl(lightbox.images[lightbox.index].url)}
              alt={lightbox.title}
              className="max-h-[75vh] max-w-full rounded-lg object-contain"
            />
            <figcaption className="mt-3 text-white/80 text-sm text-center">
              {lightbox.title}
              {lightbox.images.length > 1 && (
                <span className="block mt-1 text-xs font-mono text-white/50">
                  {lightbox.index + 1} / {lightbox.images.length}
                </span>
              )}
            </figcaption>
          </figure>

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                stepLightbox(1)
              }}
              className="absolute right-4 sm:right-8 text-white/80 hover:text-white"
              aria-label="Next image"
            >
              <ArrowRight size={30} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
