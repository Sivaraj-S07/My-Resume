import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="min-h-[70vh] flex items-center justify-center py-28">
      <div className="text-center">
        <p className="font-mono text-sm text-teal-signal">404</p>
        <h1 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-tight">
          This page doesn't exist.
        </h1>
        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 eyebrow px-6 py-3.5 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink shadow-premium hover:shadow-glow transition-shadow"
        >
          Back to home
        </Link>
      </div>
    </section>
  )
}
