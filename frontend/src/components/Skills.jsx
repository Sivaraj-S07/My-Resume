import { motion } from 'framer-motion'
import { useContent } from '../context/ContentContext'

export default function Skills() {
  const { content } = useContent()
  const { skills } = content
  const skillGroups = skills.groups

  return (
    <section id="skills" className="py-24 md:py-32 bg-paper-panel/40 dark:bg-ink-panel/40">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="eyebrow text-teal-signal mb-3"
        >
          {skills.eyebrow}
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          {skills.heading}
        </motion.h2>
        <p className="mt-4 max-w-lg text-mute-light dark:text-mute-dark">
          {skills.subtitle}
        </p>

        <div className="mt-14 grid md:grid-cols-2 gap-5">
          {skillGroups.map((group, gi) => (
            <motion.div
              key={`${group.label}-${gi}`}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.06 * gi }}
              className="card-lift rounded-2xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-sm p-6 sm:p-7 hover:border-teal-signal/40 hover:shadow-glow"
            >
              <div className="flex items-center gap-3 mb-5">
                <span className="font-mono text-xs text-teal-signal">{group.layer}</span>
                <p className="font-display font-semibold text-lg">{group.label}</p>
              </div>

              <div className="space-y-4">
                {group.items.map((item, i) => (
                  <div key={`${item.name}-${i}`}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-medium">{item.name}</span>
                      <span className="font-mono text-xs text-mute-light dark:text-mute-dark">
                        {item.level}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-paper dark:bg-ink overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${item.level}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-r from-teal-signal to-amber-signal"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
