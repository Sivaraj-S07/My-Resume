import { useEffect, useState } from 'react'
import { Upload, Trash2, Eye } from 'lucide-react'
import api, { fileUrl } from '../../api'
import { useToast } from '../../context/ToastContext'
import { invalidateResumeCache } from '../../hooks/useResume'
import UploadProgress from '../../components/admin/UploadProgress'

const MAX_RESUME_MB = 10

export default function AdminResume() {
  const toast = useToast()
  const [resume, setResume] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(null)

  function load() {
    setLoading(true)
    api
      .get('/resume')
      .then((res) => setResume(res.data))
      .catch(() => setError('Could not load resume info.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  function handleFileSelected(e) {
    const picked = e.target.files?.[0] || null
    if (picked) {
      if (picked.type !== 'application/pdf') {
        setFileError('Only PDF files are accepted.')
        setFile(null)
        e.target.value = ''
        return
      }
      if (picked.size > MAX_RESUME_MB * 1024 * 1024) {
        setFileError(`File is larger than ${MAX_RESUME_MB}MB.`)
        setFile(null)
        e.target.value = ''
        return
      }
    }
    setFileError('')
    setFile(picked)
  }

  async function handleUpload(e) {
    e.preventDefault()
    if (!file) return
    setUploading(true)
    setError('')
    setUploadPercent(0)
    try {
      const fd = new FormData()
      fd.append('file', file)
      await api.post('/resume', fd, {
        onUploadProgress: (evt) => {
          if (!evt.total) return
          setUploadPercent(Math.round((evt.loaded / evt.total) * 100))
        },
      })
      setFile(null)
      invalidateResumeCache() // so the public Download Resume button picks this up immediately
      toast.success('Resume uploaded.')
      load()
    } catch (err) {
      const message = err.response?.data?.error || 'Could not upload the resume.'
      setError(message)
      toast.error(message)
    } finally {
      setUploading(false)
      setUploadPercent(null)
    }
  }

  async function handleDelete() {
    if (!resume || !confirm('Delete the current resume?')) return
    try {
      await api.delete(`/resume/${resume.id}`)
      invalidateResumeCache()
      toast.success('Resume deleted.')
      load()
    } catch {
      setError('Could not delete the resume.')
      toast.error('Could not delete the resume.')
    }
  }

  return (
    <div>
      <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Resume</h1>
      <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
        Upload a new resume to replace the one shown publicly. Only PDF files are accepted.
      </p>

      {error && <p className="mt-4 text-amber-signal text-sm">{error}</p>}
      {loading && <p className="mt-6 text-mute-light dark:text-mute-dark">Loading…</p>}

      {!loading && (
        <div className="mt-6 rounded-2xl border border-paper-line dark:border-ink-line p-6">
          {resume ? (
            <>
              <p className="font-display font-semibold">{resume.originalName}</p>
              <p className="text-xs text-mute-light dark:text-mute-dark mt-1">Uploaded {resume.createdAt}</p>
              <div className="mt-4 flex gap-2">
                <a
                  href={fileUrl(resume.file)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
                >
                  <Eye size={12} /> Preview
                </a>
                <button
                  onClick={handleDelete}
                  className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-mute-light dark:text-mute-dark">No resume uploaded yet.</p>
          )}
        </div>
      )}

      <form onSubmit={handleUpload} className="mt-6 rounded-2xl border border-paper-line dark:border-ink-line p-6">
        <p className="eyebrow text-mute-light dark:text-mute-dark mb-3">
          {resume ? 'Replace resume' : 'Upload resume'}
        </p>
        <input type="file" accept="application/pdf" onChange={handleFileSelected} className="text-sm" />
        {fileError && <p className="mt-2 text-amber-signal text-xs">{fileError}</p>}
        <button
          type="submit"
          disabled={!file || uploading}
          className="mt-4 flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
        >
          <Upload size={14} />
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
        <UploadProgress percent={uploadPercent} />
      </form>
    </div>
  )
}
