import { useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Send, CheckCircle2, MapPin } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'
import { profile } from '../data'

const links = [
  {
    icon: Mail,
    label: 'Email',
    value: profile.email,
    href: `mailto:${profile.email}`,
  },
  {
    icon: GithubIcon,
    label: 'GitHub',
    value: 'Sivaraj-S07',
    href: profile.github,
  },
  {
    icon: LinkedinIcon,
    label: 'LinkedIn',
    value: 'sivarajmec24',
    href: profile.linkedin,
  },
  {
    icon: MapPin,
    label: 'Location',
    value: profile.location,
    sub: profile.coords,
    href: profile.mapsUrl,
  },
]

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Enter your name.'
    if (!form.email.trim()) {
      next.email = 'Enter your email.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = 'Enter a valid email address.'
    }
    if (!form.message.trim()) next.message = 'Add a short message.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleChange = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return

    // No backend is wired up yet — this opens the visitor's mail client
    // pre-filled with what they wrote. Replace with an API call or a
    // service like Formspree/EmailJS when a backend is ready.
    const subject = encodeURIComponent(`Portfolio message from ${form.name}`)
    const body = encodeURIComponent(`${form.message}\n\n— ${form.name} (${form.email})`)
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`

    setSubmitted(true)
    setForm({ name: '', email: '', message: '' })
    setTimeout(() => setSubmitted(false), 4000)
  }

  return (
    <section id="contact" className="py-24 md:py-32 bg-paper-panel/40 dark:bg-ink-panel/40">
      <div className="section-shell">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="eyebrow text-teal-signal mb-3"
        >
          06 / Contact
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight max-w-2xl"
        >
          Let's build something.
        </motion.h2>
        <p className="mt-4 max-w-lg text-mute-light dark:text-mute-dark">
          Open to internships, freelance work, and collaborations. Reach out
          directly or send a message below.
        </p>

        <div className="mt-14 grid lg:grid-cols-[0.9fr_1.1fr] gap-8">
          <div className="space-y-4">
            {links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target={link.label === 'Email' ? undefined : '_blank'}
                rel={link.label === 'Email' ? undefined : 'noopener noreferrer'}
                className="card-lift flex items-center gap-4 p-5 rounded-2xl border border-paper-line dark:border-ink-line bg-paper-panel/50 dark:bg-ink-panel/50 backdrop-blur-sm hover:border-teal-signal/50 hover:shadow-glow"
              >
                <span className="w-11 h-11 rounded-full bg-teal-signal/10 text-teal-signal flex items-center justify-center shrink-0">
                  <link.icon size={18} />
                </span>
                <span>
                  <span className="block eyebrow text-mute-light dark:text-mute-dark">
                    {link.label}
                  </span>
                  <span className="block text-sm font-medium mt-0.5 break-all">
                    {link.value}
                  </span>
                  {link.sub && (
                    <span className="block font-mono text-[0.68rem] text-mute-light dark:text-mute-dark mt-0.5">
                      {link.sub}
                    </span>
                  )}
                </span>
              </a>
            ))}
          </div>

          <motion.form
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            onSubmit={handleSubmit}
            noValidate
            className="rounded-3xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-md shadow-xl shadow-ink/5 p-6 sm:p-8 space-y-5"
          >
            <div>
              <label htmlFor="name" className="eyebrow text-mute-light dark:text-mute-dark">
                Name
              </label>
              <input
                id="name"
                type="text"
                value={form.name}
                onChange={handleChange('name')}
                placeholder="Your name"
                className={`mt-2 w-full rounded-xl border bg-paper dark:bg-ink px-4 py-3 text-sm outline-none transition-colors ${
                  errors.name
                    ? 'border-red-400'
                    : 'border-paper-line dark:border-ink-line focus:border-teal-signal'
                }`}
              />
              {errors.name && <p className="mt-1.5 text-xs text-red-400">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="email" className="eyebrow text-mute-light dark:text-mute-dark">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="you@example.com"
                className={`mt-2 w-full rounded-xl border bg-paper dark:bg-ink px-4 py-3 text-sm outline-none transition-colors ${
                  errors.email
                    ? 'border-red-400'
                    : 'border-paper-line dark:border-ink-line focus:border-teal-signal'
                }`}
              />
              {errors.email && <p className="mt-1.5 text-xs text-red-400">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="message" className="eyebrow text-mute-light dark:text-mute-dark">
                Message
              </label>
              <textarea
                id="message"
                rows={4}
                value={form.message}
                onChange={handleChange('message')}
                placeholder="What are you building?"
                className={`mt-2 w-full rounded-xl border bg-paper dark:bg-ink px-4 py-3 text-sm outline-none transition-colors resize-none ${
                  errors.message
                    ? 'border-red-400'
                    : 'border-paper-line dark:border-ink-line focus:border-teal-signal'
                }`}
              />
              {errors.message && <p className="mt-1.5 text-xs text-red-400">{errors.message}</p>}
            </div>

            <button
              type="submit"
              className="w-full eyebrow px-6 py-3.5 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink shadow-premium hover:shadow-glow hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
            >
              {submitted ? (
                <>
                  <CheckCircle2 size={15} /> Opening your mail app…
                </>
              ) : (
                <>
                  <Send size={14} /> Send message
                </>
              )}
            </button>
          </motion.form>
        </div>
      </div>
    </section>
  )
}
