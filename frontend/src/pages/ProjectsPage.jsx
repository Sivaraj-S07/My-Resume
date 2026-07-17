import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { GithubIcon } from '../components/BrandIcons'
import { cachedGet, fileUrl } from '../api'

const accents = [
  {
    bar: 'bg-teal-signal',
    text: 'text-teal-signal',
    ring: 'group-hover:border-teal-signal/50',
    chip: 'bg-teal-signal/10 border-teal-signal/20',
    glow: 'group-hover:shadow-teal-signal/10',
  },
  {
    bar: 'bg-amber-signal',
    text: 'text-amber-signal',
    ring: 'group-hover:border-amber-signal/50',
    chip: 'bg-amber-signal/10 border-amber-signal/20',
    glow: 'group-hover:shadow-amber-signal/10',
  },
]

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    cachedGet('/projects')
      .then((res) => !cancelled && setProjects(res.data))
      .catch(() => !cancelled && setError('Could not load projects right now.'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="py-28 md:py-36">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="eyebrow text-teal-signal mb-3"
        >
          Projects
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          Builds, shipped to production.
        </motion.h1>

        {loading && (
          <p className="mt-10 text-mute-light dark:text-mute-dark">Loading projects…</p>
        )}
        {error && <p className="mt-10 text-amber-signal">{error}</p>}
        {!loading && !error && projects.length === 0 && (
          <p className="mt-10 text-mute-light dark:text-mute-dark">No projects yet — check back soon.</p>
        )}

        <div className="mt-14 grid md:grid-cols-2 gap-6">
          {projects.map((project, i) => {
            const accent = accents[i % accents.length]
            return (
              <motion.article
                key={project.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.06 * i }}
                whileHover={{ y: -6 }}
                className={`group relative overflow-hidden rounded-3xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-md p-7 sm:p-8 shadow-lg shadow-transparent transition-all duration-300 ${accent.ring} ${accent.glow}`}
              >
                <span className={`absolute top-0 left-0 h-1.5 w-full ${accent.bar}`} aria-hidden="true" />

                {project.image && (
                  <img
                    src={fileUrl(project.image)}
                    alt={project.name}
                    loading="lazy"
                    className="w-full h-40 object-cover rounded-2xl mb-6 border border-paper-line dark:border-ink-line"
                  />
                )}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    {project.tag && <p className={`eyebrow ${accent.text}`}>{project.tag}</p>}
                    <h3 className="mt-3 font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                      {project.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View ${project.name} source on GitHub`}
                        className="w-11 h-11 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-current hover:bg-ink hover:text-paper dark:hover:bg-paper dark:hover:text-ink transition-colors"
                      >
                        <GithubIcon size={16} />
                      </a>
                    )}
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${project.name} live site`}
                        className="w-11 h-11 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-current hover:bg-ink hover:text-paper dark:hover:bg-paper dark:hover:text-ink transition-colors"
                      >
                        <ArrowUpRight size={18} />
                      </a>
                    )}
                  </div>
                </div>

                {project.description && (
                  <p className="mt-5 text-mute-light dark:text-mute-dark leading-relaxed">
                    {project.description}
                  </p>
                )}

                {project.stack?.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className={`font-mono text-xs px-3 py-1.5 rounded-full border transition-transform hover:-translate-y-0.5 ${accent.chip}`}
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-8 inline-flex items-center gap-2 eyebrow ${accent.text} hover:opacity-80 transition-opacity`}
                  >
                    View project
                    <ArrowUpRight size={13} />
                  </a>
                )}
              </motion.article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
