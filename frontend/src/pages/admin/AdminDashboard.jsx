import { useEffect, useState } from 'react'
import { FolderKanban, Award, FileText, Activity, Upload } from 'lucide-react'
import api from '../../api'

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-paper-line dark:border-ink-line bg-paper-panel/70 dark:bg-ink-panel/70 p-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-signal/10 flex items-center justify-center text-teal-signal">
          <Icon size={18} />
        </div>
        <div>
          <p className="text-2xl font-display font-semibold">{value}</p>
          <p className="text-xs text-mute-light dark:text-mute-dark">{label}</p>
        </div>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get('/dashboard')
      .then((res) => !cancelled && setData(res.data))
      .catch(() => !cancelled && setError('Could not load dashboard data.'))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div>
      <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
        An overview of your portfolio content.
      </p>

      {error && <p className="mt-6 text-amber-signal">{error}</p>}

      {data && (
        <>
          <div className="mt-8 grid sm:grid-cols-3 gap-4">
            <StatCard icon={FolderKanban} label="Total Projects" value={data.totals.projects} />
            <StatCard icon={Award} label="Total Certificates" value={data.totals.certificates} />
            <StatCard icon={FileText} label="Resume Files" value={data.totals.resumes} />
          </div>

          <div className="mt-10 grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-paper-line dark:border-ink-line p-6">
              <p className="eyebrow text-mute-light dark:text-mute-dark flex items-center gap-2 mb-4">
                <Upload size={14} /> Recent uploads
              </p>
              {data.recentUploads.length === 0 && (
                <p className="text-sm text-mute-light dark:text-mute-dark">Nothing uploaded yet.</p>
              )}
              <ul className="space-y-3">
                {data.recentUploads.map((item, i) => (
                  <li key={i} className="flex items-center justify-between text-sm">
                    <span className="truncate">{item.name || '(untitled)'}</span>
                    <span className="font-mono text-xs text-mute-light dark:text-mute-dark capitalize shrink-0 ml-3">
                      {item.type}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-paper-line dark:border-ink-line p-6">
              <p className="eyebrow text-mute-light dark:text-mute-dark flex items-center gap-2 mb-4">
                <Activity size={14} /> Recent activity
              </p>
              {data.recentActivity.length === 0 && (
                <p className="text-sm text-mute-light dark:text-mute-dark">No activity logged yet.</p>
              )}
              <ul className="space-y-3">
                {data.recentActivity.map((log, i) => (
                  <li key={i} className="text-sm">
                    <span className="capitalize font-medium">{log.action}</span>{' '}
                    <span className="text-mute-light dark:text-mute-dark">
                      {log.entity} {log.detail ? `— ${log.detail}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
