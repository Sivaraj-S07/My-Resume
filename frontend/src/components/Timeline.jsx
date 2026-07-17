import { motion } from 'framer-motion'
import { GraduationCap, Rocket } from 'lucide-react'
import { useContent } from '../context/ContentContext'

const iconMap = {
  Education: GraduationCap,
  Project: Rocket,
}

export default function Timeline() {
  const { content } = useContent()
  const { timeline } = content
  const entries = timeline.entries

  return (
    <section id="timeline" className="py-24 md:py-32">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="eyebrow text-teal-signal mb-3"
        >
          {timeline.eyebrow}
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          {timeline.heading}
        </motion.h2>

        <div className="mt-14 relative">
          <div
            className="absolute left-[19px] sm:left-6 top-2 bottom-2 w-px bg-paper-line dark:bg-ink-line"
            aria-hidden="true"
          />
          <div className="space-y-10">
            {entries.map((entry, i) => {
              const Icon = iconMap[entry.type] ?? Rocket
              return (
                <motion.div
                  key={entry.id || i}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.08 * i }}
                  className="relative pl-14 sm:pl-20"
                >
                  <span className="absolute left-0 sm:left-1 top-0 w-10 h-10 rounded-full bg-paper dark:bg-ink border border-paper-line dark:border-ink-line flex items-center justify-center text-teal-signal">
                    <Icon size={17} />
                  </span>

                  <div className="card-lift rounded-2xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-sm p-6 hover:border-teal-signal/40 hover:shadow-glow">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="eyebrow text-teal-signal">{entry.type}</span>
                      <span className="font-mono text-xs text-mute-light dark:text-mute-dark">
                        {entry.period}
                      </span>
                    </div>
                    <h3 className="font-display font-semibold text-lg sm:text-xl">
                      {entry.title}
                    </h3>
                    <p className="text-sm text-mute-light dark:text-mute-dark mt-1">{entry.org}</p>
                    <p className="mt-3 text-sm leading-relaxed text-mute-light dark:text-mute-dark">
                      {entry.description}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
