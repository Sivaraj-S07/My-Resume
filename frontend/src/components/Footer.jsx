import { Link } from 'react-router-dom'
import { Mail, ArrowUp, Download } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'
import { footerLinks } from '../data'
import { resumeDownloadUrl } from '../api'
import useResume from '../hooks/useResume'
import { useContent } from '../context/ContentContext'

export default function Footer() {
  const year = new Date().getFullYear()
  const { resume } = useResume()
  const { content } = useContent()
  const { profile, footer } = content

  return (
    <footer className="relative border-t border-paper-line dark:border-ink-line bg-paper-panel/50 dark:bg-ink-panel/50 backdrop-blur-sm">
      <div className="section-shell py-14">
        <div className="grid sm:grid-cols-3 gap-10">
          <div>
            <Link to="/" className="font-display font-semibold text-lg flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-signal" aria-hidden="true" />
              Sivaraj<span className="text-teal-signal">.</span>
            </Link>
            <p className="mt-3 text-sm text-mute-light dark:text-mute-dark leading-relaxed max-w-xs">
              {footer.tagline}
            </p>
          </div>

          <div>
            <p className="eyebrow text-mute-light dark:text-mute-dark mb-4">Quick links</p>
            <ul className="space-y-2.5">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm hover:text-teal-signal transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              {resume && (
                <li>
                  <a
                    href={resumeDownloadUrl()}
                    download
                    className="flex items-center gap-1.5 text-sm hover:text-teal-signal transition-colors"
                  >
                    <Download size={13} />
                    Download resume
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div>
            <p className="eyebrow text-mute-light dark:text-mute-dark mb-4">Connect</p>
            <div className="flex items-center gap-3">
              <a
                href={profile.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile"
                className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal transition-colors"
              >
                <GithubIcon size={16} />
              </a>
              <a
                href={profile.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile"
                className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal transition-colors"
              >
                <LinkedinIcon size={16} />
              </a>
              <a
                href={`mailto:${profile.email}`}
                aria-label="Send email"
                className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal transition-colors"
              >
                <Mail size={16} />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-paper-line dark:border-ink-line flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p className="font-mono text-xs text-mute-light dark:text-mute-dark">
            {profile.coords} — {profile.location}
          </p>
          <p className="font-mono text-xs text-mute-light dark:text-mute-dark">
            © {year} {profile.name}. Built from scratch, shipped with care.
          </p>
          <Link
            to="/"
            aria-label="Back to top"
            className="w-9 h-9 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal hover:text-teal-signal transition-colors"
          >
            <ArrowUp size={14} />
          </Link>
        </div>
      </div>
    </footer>
  )
}
