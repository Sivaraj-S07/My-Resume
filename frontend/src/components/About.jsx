import { motion } from 'framer-motion'
import { Compass, Code2, Sparkles, Award } from 'lucide-react'
import { useContent } from '../context/ContentContext'

const traitIcons = [Code2, Compass, Sparkles]

export default function About() {
  const { content } = useContent()
  const { profile, about } = content
  const traits = about.traits

  return (
    <section id="about" className="py-24 md:py-32 relative">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="eyebrow text-teal-signal mb-3"
        >
          {about.eyebrow}
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          {about.heading}
        </motion.h2>

        <div className="mt-12 grid md:grid-cols-[1fr_1fr] gap-10 md:gap-16">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-lg leading-relaxed text-mute-light dark:text-mute-dark"
          >
            {profile.about}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="rounded-3xl border border-paper-line dark:border-ink-line bg-gradient-to-br from-paper-panel to-paper dark:from-ink-panel dark:to-ink p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow text-mute-light dark:text-mute-dark mb-4">Currently</p>
                <p className="font-display text-xl font-semibold">{profile.education.degree}</p>
                <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
                  {profile.education.college}
                </p>
              </div>

              {/* CGPA — relocated here from the hero for a cleaner, more professional home */}
              <div
                className="shrink-0 flex flex-col items-center justify-center w-[4.5rem] h-[4.5rem] rounded-2xl bg-teal-signal/10 border border-teal-signal/25"
                aria-label={`CGPA ${profile.education.cgpa} out of ${profile.education.cgpaScale}`}
              >
                <Award size={15} className="text-teal-signal" />
                <p className="mt-1 font-display font-semibold text-lg leading-none text-teal-signal">
                  {profile.education.cgpa}
                </p>
                <p className="font-mono text-[0.58rem] text-mute-light dark:text-mute-dark mt-0.5">
                  / {profile.education.cgpaScale} CGPA
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="font-mono text-xs px-3 py-1.5 rounded-full bg-paper dark:bg-ink border border-paper-line dark:border-ink-line">
                {profile.education.period}
              </span>
              <span className="font-mono text-xs px-3 py-1.5 rounded-full bg-teal-signal/10 text-teal-signal border border-teal-signal/20">
                {profile.education.semester}
              </span>
            </div>
            <a
              href="#timeline"
              className="mt-6 inline-block eyebrow text-teal-signal hover:opacity-80 transition-opacity"
            >
              View full timeline →
            </a>
          </motion.div>
        </div>

        <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {traits.map((trait, i) => {
            const Icon = traitIcons[i % traitIcons.length]
            return (
              <motion.div
                key={`${trait.title}-${i}`}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.08 * i }}
                className="card-lift p-6 rounded-2xl border border-paper-line dark:border-ink-line hover:border-teal-signal/50 hover:shadow-glow backdrop-blur-sm bg-paper-panel/40 dark:bg-ink-panel/40"
              >
                <Icon size={20} className="text-teal-signal" />
                <p className="mt-4 font-display font-semibold text-lg">{trait.title}</p>
                <p className="mt-2 text-sm text-mute-light dark:text-mute-dark leading-relaxed">
                  {trait.body}
                </p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
