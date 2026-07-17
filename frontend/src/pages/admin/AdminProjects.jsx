import { useEffect, useRef, useState } from 'react'
import { Plus, Pencil, Trash2, X, ImagePlus, ImageOff } from 'lucide-react'
import api, { fileUrl } from '../../api'
import { useToast } from '../../context/ToastContext'
import UploadProgress from '../../components/admin/UploadProgress'

const emptyForm = { name: '', tag: '', description: '', stack: '', liveUrl: '', githubUrl: '' }

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp']
const MAX_IMAGE_MB = 10

function validateImageFile(file) {
  if (!file) return null
  const ext = `.${file.name.split('.').pop()?.toLowerCase() || ''}`
  const typeOk = ALLOWED_TYPES.includes(file.type) || ALLOWED_EXT.includes(ext)
  if (!typeOk) return 'Unsupported file type. Use JPG, JPEG, PNG, or WebP.'
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `File is larger than ${MAX_IMAGE_MB}MB.`
  return null
}

export default function AdminProjects() {
  const toast = useToast()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [imageError, setImageError] = useState('')
  const [currentImage, setCurrentImage] = useState(null) // existing project.image while editing
  const [removingImage, setRemovingImage] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(null)
  const fileInputRef = useRef(null)

  function load() {
    setLoading(true)
    api
      .get('/projects')
      .then((res) => setProjects(res.data))
      .catch(() => setError('Could not load projects.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  // Revoke the local preview URL whenever it's replaced/unmounted.
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  function resetImagePicker() {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(null)
    setImagePreview(null)
    setImageError('')
  }

  function startCreate() {
    setEditingId(null)
    setForm(emptyForm)
    resetImagePicker()
    setCurrentImage(null)
    setShowForm(true)
  }

  function startEdit(p) {
    setEditingId(p.id)
    setForm({
      name: p.name || '',
      tag: p.tag || '',
      description: p.description || '',
      stack: (p.stack || []).join(', '),
      liveUrl: p.liveUrl || '',
      githubUrl: p.githubUrl || '',
    })
    resetImagePicker()
    setCurrentImage(p.image || null)
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    resetImagePicker()
  }

  function handleImageSelected(e) {
    const file = e.target.files?.[0] || null
    e.target.value = ''
    if (!file) return

    const err = validateImageFile(file)
    if (err) {
      setImageError(err)
      return
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    setImageError('')
  }

  function clearSelectedImage() {
    resetImagePicker()
  }

  async function handleRemoveCurrentImage() {
    if (!editingId || !currentImage) return
    if (!confirm('Remove this project image?')) return
    setRemovingImage(true)
    try {
      const res = await api.delete(`/projects/${editingId}/image`)
      setCurrentImage(res.data.image || null)
      setProjects((prev) => prev.map((p) => (p.id === editingId ? res.data : p)))
      toast.success('Image removed.')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not remove the image.')
    } finally {
      setRemovingImage(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setUploadPercent(imageFile ? 0 : null)
    try {
      const fd = new FormData()
      fd.append('name', form.name)
      fd.append('tag', form.tag)
      fd.append('description', form.description)
      fd.append('stack', JSON.stringify(form.stack.split(',').map((s) => s.trim()).filter(Boolean)))
      fd.append('liveUrl', form.liveUrl)
      fd.append('githubUrl', form.githubUrl)
      if (imageFile) fd.append('image', imageFile)

      const config = imageFile
        ? {
            onUploadProgress: (evt) => {
              if (!evt.total) return
              setUploadPercent(Math.round((evt.loaded / evt.total) * 100))
            },
          }
        : undefined

      if (editingId) {
        await api.put(`/projects/${editingId}`, fd, config)
        toast.success('Project updated.')
      } else {
        await api.post('/projects', fd, config)
        toast.success('Project created.')
      }
      closeForm()
      load()
    } catch (err) {
      const message = err.response?.data?.error || 'Could not save the project.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
      setUploadPercent(null)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this project? This cannot be undone.')) return
    try {
      await api.delete(`/projects/${id}`)
      toast.success('Project deleted.')
      load()
    } catch {
      toast.error('Could not delete the project.')
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
            Add, edit, and remove projects shown on the public Projects page.
          </p>
        </div>
        <button
          onClick={startCreate}
          className="eyebrow flex items-center gap-2 px-5 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink"
        >
          <Plus size={15} /> Add project
        </button>
      </div>

      {error && <p className="mt-4 text-amber-signal text-sm">{error}</p>}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-2xl border border-paper-line dark:border-ink-line p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <p className="font-display font-semibold">{editingId ? 'Edit project' : 'New project'}</p>
            <button type="button" onClick={closeForm} aria-label="Close form">
              <X size={18} />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">
                Project name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Tagline</label>
              <input
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
            />
          </div>

          <div>
            <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">
              Technologies (comma separated)
            </label>
            <input
              value={form.stack}
              onChange={(e) => setForm({ ...form, stack: e.target.value })}
              placeholder="React, Node.js, PostgreSQL"
              className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Live URL</label>
              <input
                type="url"
                value={form.liveUrl}
                onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                placeholder="https://example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">GitHub URL</label>
              <input
                type="url"
                value={form.githubUrl}
                onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                placeholder="https://github.com/username/repo"
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
          </div>

          {/* --- Image: preview, replace, remove --- */}
          <div>
            <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">
              Project image (JPG/PNG/WEBP, up to {MAX_IMAGE_MB}MB)
            </label>

            {imageError && <p className="text-amber-signal text-xs mb-2">{imageError}</p>}

            <div className="flex items-center gap-4 flex-wrap">
              {imagePreview ? (
                <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-paper-line dark:border-ink-line">
                  <img src={imagePreview} alt="Selected preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={clearSelectedImage}
                    className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white"
                    aria-label="Remove selected image"
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : currentImage ? (
                <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-paper-line dark:border-ink-line">
                  <img src={fileUrl(currentImage)} alt="Current project" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={handleRemoveCurrentImage}
                    disabled={removingImage}
                    className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white disabled:opacity-50"
                    aria-label="Remove current image"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ) : (
                <div className="w-28 h-28 rounded-xl border border-dashed border-paper-line dark:border-ink-line flex items-center justify-center text-mute-light dark:text-mute-dark">
                  <ImageOff size={22} />
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 text-xs eyebrow px-3 py-2 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
              >
                <ImagePlus size={13} /> {currentImage || imagePreview ? 'Replace image' : 'Choose image'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleImageSelected}
                className="hidden"
              />
            </div>

            <UploadProgress percent={uploadPercent} />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save project'}
          </button>
        </form>
      )}

      <div className="mt-8">
        {loading && <p className="text-mute-light dark:text-mute-dark">Loading…</p>}
        <div className="grid sm:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="rounded-2xl border border-paper-line dark:border-ink-line p-5 flex gap-4">
              {p.image ? (
                <img src={fileUrl(p.image)} alt={p.name} className="w-20 h-20 object-cover rounded-xl shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-paper-line/40 dark:bg-ink-line/40 shrink-0 flex items-center justify-center text-mute-light dark:text-mute-dark">
                  <ImageOff size={18} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold truncate">{p.name}</p>
                <p className="text-xs text-mute-light dark:text-mute-dark truncate">{p.tag}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => startEdit(p)}
                    className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
