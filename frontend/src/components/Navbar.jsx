import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X, Moon, Sun, MapPin, Download } from 'lucide-react'
import { navLinks } from '../data'
import useResumeDownload from '../hooks/useResumeDownload'
import { useContent } from '../context/ContentContext'

export default function Navbar({ theme, toggleTheme }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { resumeUrl, download } = useResumeDownload()
  const { content } = useContent()
  const { profile } = content

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleLinkClick = () => setOpen(false)

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-paper/70 dark:bg-ink/60 backdrop-blur-xl border-b border-paper-line/70 dark:border-ink-line/70 shadow-sm'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <nav className="section-shell flex items-center justify-between h-16 md:h-20">
        <Link
          to="/"
          className="font-display font-semibold text-lg md:text-xl tracking-tight flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-teal-signal" aria-hidden="true" />
          Sivaraj<span className="text-teal-signal">.</span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <NavLink
              key={link.href}
              to={link.href}
              end={link.href === '/'}
              className={({ isActive }) =>
                `eyebrow transition-colors ${
                  isActive
                    ? 'text-teal-signal'
                    : 'text-mute-light dark:text-mute-dark hover:text-ink dark:hover:text-paper'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <a
            href={resumeUrl}
            onClick={download}
            download
            className="eyebrow flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal transition-colors"
          >
            <Download size={13} />
            Resume
          </a>
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center hover:border-teal-signal transition-colors"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <Link
            to="/contact"
            className="eyebrow px-4 py-2.5 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink hover:opacity-90 transition-opacity"
          >
            Let's talk
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="w-10 h-10 rounded-full border border-paper-line dark:border-ink-line flex items-center justify-center"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="md:hidden bg-paper/95 dark:bg-ink/95 backdrop-blur-xl border-b border-paper-line dark:border-ink-line">
          <div className="section-shell flex flex-col py-4 gap-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                end={link.href === '/'}
                onClick={handleLinkClick}
                className={({ isActive }) =>
                  `py-3 font-display text-lg border-b border-paper-line/60 dark:border-ink-line/60 last:border-0 ${
                    isActive ? 'text-teal-signal' : ''
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <div className="mt-4 flex flex-col gap-2">
              <Link
                to="/contact"
                onClick={handleLinkClick}
                className="eyebrow px-4 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink text-center"
              >
                Let's talk
              </Link>
              <a
                href={resumeUrl}
                onClick={(e) => {
                  download(e)
                  handleLinkClick()
                }}
                download
                className="eyebrow flex items-center justify-center gap-1.5 px-4 py-3 rounded-full border border-paper-line dark:border-ink-line"
              >
                <Download size={13} />
                Download resume
              </a>
            </div>
            <a
              href={profile.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center gap-2 text-mute-light dark:text-mute-dark eyebrow hover:text-teal-signal transition-colors w-fit"
            >
              <MapPin size={13} />
              {profile.location}
            </a>
          </div>
        </div>
      )}
    </header>
  )
}
