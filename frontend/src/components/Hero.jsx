import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowDown, Download, Mail } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'
import useResumeDownload from '../hooks/useResumeDownload'
import { useContent } from '../context/ContentContext'
import profileImg from '../assets/profile.jpg'

const MotionLink = motion(Link)

export default function Hero() {
  const { resumeUrl, download } = useResumeDownload()
  const { content } = useContent()
  const { profile, hero } = content
  return (
    <section
      id="home"
      className="relative min-h-screen flex items-center pt-24 pb-16 md:pt-28 overflow-hidden"
    >
      {/* coordinate grid backdrop */}
      <div
        className="absolute inset-0 bg-grid bg-grid opacity-60 dark:opacity-100 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -top-24 -right-24 w-72 h-72 md:w-96 md:h-96 rounded-full bg-teal-signal/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 left-0 w-64 h-64 rounded-full bg-amber-signal/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="section-shell relative w-full">
        <div className="grid md:grid-cols-[1.15fr_0.85fr] gap-14 md:gap-10 items-center">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 eyebrow px-3.5 py-1.5 rounded-full border border-paper-line dark:border-ink-line text-mute-light dark:text-mute-dark mb-7"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-pulseSoft absolute inline-flex h-full w-full rounded-full bg-teal-signal" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-signal" />
              </span>
              {hero.badge}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-display font-semibold text-[2.75rem] leading-[1.04] sm:text-6xl md:text-[4.4rem] tracking-tightest"
            >
              {profile.name}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18 }}
              className="mt-3 font-display text-xl sm:text-2xl font-medium text-teal-signal"
            >
              {profile.role}
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="mt-6 max-w-md text-[1.05rem] text-mute-light dark:text-mute-dark leading-[1.7]"
            >
              {hero.tagline}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-10 flex flex-wrap items-center gap-3"
            >
              <MotionLink
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                to="/projects"
                className="eyebrow px-6 py-3.5 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink shadow-premium hover:shadow-glow transition-shadow"
              >
                View projects
              </MotionLink>
              <MotionLink
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                to="/contact"
                className="eyebrow px-6 py-3.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal hover:text-teal-signal transition-colors"
              >
                Contact me
              </MotionLink>
              <motion.a
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                href={resumeUrl}
                onClick={download}
                download
                className="eyebrow flex items-center gap-2 px-6 py-3.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal hover:text-teal-signal transition-colors"
              >
                <Download size={14} />
                Resume
              </motion.a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="mt-10 flex items-center gap-3.5"
            >
              <a
                href={profile.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
                className="w-11 h-11 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal hover:-translate-y-0.5 transition-all"
              >
                <GithubIcon size={18} />
              </a>
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
                className="w-11 h-11 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal hover:-translate-y-0.5 transition-all"
              >
                <LinkedinIcon size={18} />
              </a>
              <a
                href={`mailto:${profile.email}`}
                aria-label="Send email"
                className="w-11 h-11 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal hover:-translate-y-0.5 transition-all"
              >
                <Mail size={18} />
              </a>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="relative mx-auto md:mx-0 w-64 sm:w-72 md:w-full max-w-sm"
          >
            {/* rotating coordinate-ring accent — signature geo motif */}
            <div
              className="absolute -inset-5 sm:-inset-7 rounded-[2.5rem] border border-dashed border-teal-signal/25 animate-spinSlow pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -inset-10 sm:-inset-12 rounded-full bg-gradient-to-br from-teal-signal/10 via-transparent to-amber-signal/10 blur-2xl pointer-events-none"
              aria-hidden="true"
            />

            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              className="relative aspect-[2/3] rounded-[2rem] overflow-hidden border border-paper-line dark:border-ink-line bg-paper-panel dark:bg-ink-panel shadow-premium"
            >
              <img
                src={profileImg}
                alt={`Portrait of ${profile.name}`}
                className="w-full h-full object-cover object-top"
                loading="eager"
                fetchpriority="high"
                decoding="async"
                width="800"
                height="1200"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/15 via-transparent to-transparent" />
              <div className="absolute inset-0 rounded-[2rem] ring-1 ring-inset ring-white/10" />
            </motion.div>
          </motion.div>
        </div>

        <MotionLink
          to="/about"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="hidden md:flex mt-20 items-center gap-2 eyebrow text-mute-light dark:text-mute-dark w-fit hover:text-teal-signal transition-colors"
        >
          Explore more
          <ArrowDown size={14} className="animate-bounce" />
        </MotionLink>
      </div>
    </section>
  )
}
