import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { Lock, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function AdminLogin() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated) {
    navigate('/admin/dashboard', { replace: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      const dest = location.state?.from?.pathname || '/admin/dashboard'
      navigate(dest, { replace: true })
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="min-h-screen flex items-center justify-center py-24 px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 justify-center mb-8">
          <ShieldCheck className="text-teal-signal" size={22} />
          <span className="font-display text-xl font-semibold">Admin Portal</span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 backdrop-blur-md p-7 sm:p-8"
        >
          <label className="block eyebrow text-mute-light dark:text-mute-dark mb-2" htmlFor="email">
            Email
          </label>
          <div className="relative mb-5">
            <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute-light dark:text-mute-dark" />
            <input
              id="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink focus:outline-none focus:border-teal-signal transition-colors"
              placeholder="you@example.com"
            />
          </div>

          <label className="block eyebrow text-mute-light dark:text-mute-dark mb-2" htmlFor="password">
            Password
          </label>
          <div className="relative mb-2">
            <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute-light dark:text-mute-dark" />
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink focus:outline-none focus:border-teal-signal transition-colors"
              placeholder="••••••••"
            />
          </div>

          {error && <p className="mt-3 text-sm text-amber-signal">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 w-full eyebrow px-6 py-3.5 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink shadow-premium hover:shadow-glow transition-shadow disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <Link
          to="/"
          className="mt-6 block text-center text-sm text-mute-light dark:text-mute-dark hover:text-teal-signal transition-colors"
        >
          ← Back to portfolio
        </Link>
      </div>
    </section>
  )
}
