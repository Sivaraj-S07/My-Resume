import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderKanban,
  Award,
  FileText,
  Type,
  UserCircle,
  LogOut,
  ExternalLink,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const links = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/content', label: 'Content', icon: Type },
  { to: '/admin/projects', label: 'Projects', icon: FolderKanban },
  { to: '/admin/certificates', label: 'Certificates', icon: Award },
  { to: '/admin/resume', label: 'Resume', icon: FileText },
  { to: '/admin/profile', label: 'Profile', icon: UserCircle },
]

export default function AdminLayout({ children }) {
  const { email, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-paper dark:bg-ink text-ink dark:text-paper flex">
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-paper-line dark:border-ink-line bg-paper-panel/50 dark:bg-ink-panel/50 p-6">
        <div className="flex items-center gap-2 mb-10">
          <span className="w-2 h-2 rounded-full bg-teal-signal" aria-hidden="true" />
          <span className="font-display font-semibold text-lg">Admin Portal</span>
        </div>

        <nav className="flex-1 space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-colors ${
                  isActive
                    ? 'bg-ink text-paper dark:bg-teal-signal dark:text-ink'
                    : 'text-mute-light dark:text-mute-dark hover:bg-paper-line/40 dark:hover:bg-ink-line/40'
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="pt-6 border-t border-paper-line dark:border-ink-line space-y-1">
          <NavLink
            to="/"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-mute-light dark:text-mute-dark hover:bg-paper-line/40 dark:hover:bg-ink-line/40 transition-colors"
          >
            <ExternalLink size={16} />
            View site
          </NavLink>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-mute-light dark:text-mute-dark hover:bg-paper-line/40 dark:hover:bg-ink-line/40 transition-colors"
          >
            <LogOut size={16} />
            Log out
          </button>
          <p className="px-4 pt-2 font-mono text-xs text-mute-light dark:text-mute-dark truncate">{email}</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-40 bg-paper/90 dark:bg-ink/90 backdrop-blur-md border-b border-paper-line dark:border-ink-line px-4 py-3 flex items-center justify-between">
        <span className="font-display font-semibold">Admin</span>
        <button onClick={handleLogout} className="text-sm text-mute-light dark:text-mute-dark">
          Log out
        </button>
      </div>

      <div className="flex-1 min-w-0">
        {/* Mobile nav row */}
        <nav className="md:hidden flex overflow-x-auto gap-2 px-4 pt-16 pb-3 border-b border-paper-line dark:border-ink-line">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2 rounded-full text-xs whitespace-nowrap border ${
                  isActive
                    ? 'bg-ink text-paper dark:bg-teal-signal dark:text-ink border-transparent'
                    : 'border-paper-line dark:border-ink-line text-mute-light dark:text-mute-dark'
                }`
              }
            >
              <Icon size={13} />
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="p-6 md:p-10 max-w-5xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
