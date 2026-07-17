import { useEffect, useRef, useState } from 'react'
import { Plus, Pencil, Trash2, X, ImagePlus, ArrowLeft, ArrowRight, Loader2, ImageOff } from 'lucide-react'
import api, { fileUrl } from '../../api'
import { useToast } from '../../context/ToastContext'
import UploadProgress from '../../components/admin/UploadProgress'

const CATEGORIES = ['Hackathon', 'Project Expo', 'Workshop', 'Internship', 'Competition', 'Seminar', 'Other']
const emptyForm = {
  title: '',
  eventName: '',
  organization: '',
  date: '',
  description: '',
  category: 'Hackathon',
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp']
const MAX_IMAGE_MB = 10
const MAX_IMAGES = 10

// New certificates only ever store JPG/JPEG/PNG/WebP, but records created
// before this feature existed may still point at a PDF. Guard against
// rendering those inside an <img> tag.
function isPdfUrl(url) {
  return typeof url === 'string' && url.toLowerCase().endsWith('.pdf')
}

// Validates a FileList/array against type + size rules. Returns
// { validFiles, errors } so the caller can accept what it can and surface
// the rest as a single readable error message.
function validateImageFiles(fileList, currentCount) {
  const files = Array.from(fileList || [])
  const errors = []
  const validFiles = []
  let remainingSlots = MAX_IMAGES - currentCount

  for (const file of files) {
    const ext = `.${file.name.split('.').pop()?.toLowerCase() || ''}`
    const typeOk = ALLOWED_TYPES.includes(file.type) || ALLOWED_EXT.includes(ext)
    if (!typeOk) {
      errors.push(`${file.name}: unsupported file type. Use JPG, JPEG, PNG, or WebP.`)
      continue
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      errors.push(`${file.name}: file is larger than ${MAX_IMAGE_MB}MB.`)
      continue
    }
    if (remainingSlots <= 0) {
      errors.push(`${file.name}: skipped — a certificate can have at most ${MAX_IMAGES} images.`)
      continue
    }
    validFiles.push(file)
    remainingSlots -= 1
  }

  return { validFiles, errors }
}

export default function AdminCertificates() {
  const toast = useToast()
  const [certs, setCerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(null)

  // New-certificate flow: files picked but not uploaded yet (uploaded together on submit).
  const [pendingFiles, setPendingFiles] = useState([]) // [{ file, previewUrl }]
  const [pendingError, setPendingError] = useState('')

  // Existing-certificate flow: images already saved on the server, managed live.
  const [existingImages, setExistingImages] = useState([]) // [{ id, url, sortOrder }]
  const [imagesBusy, setImagesBusy] = useState(false)
  const [imagesError, setImagesError] = useState('')

  const [lightbox, setLightbox] = useState(null) // { images, index }
  const newFileInputRef = useRef(null)
  const addFileInputRef = useRef(null)

  function load() {
    setLoading(true)
    api
      .get('/certificates')
      .then((res) => setCerts(res.data))
      .catch(() => setError('Could not load certificates.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  // Revoke object URLs for pending previews when they're replaced/unmounted.
  useEffect(() => {
    return () => pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function resetPendingFiles(next = []) {
    pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl))
    setPendingFiles(next)
  }

  function startCreate() {
    setEditingId(null)
    setForm(emptyForm)
    resetPendingFiles([])
    setPendingError('')
    setExistingImages([])
    setImagesError('')
    setShowForm(true)
  }

  function startEdit(c) {
    setEditingId(c.id)
    setForm({
      title: c.title || '',
      eventName: c.eventName || '',
      organization: c.organization || '',
      date: c.date || '',
      description: c.description || '',
      category: c.category || 'Other',
    })
    resetPendingFiles([])
    setPendingError('')
    setExistingImages(c.images || [])
    setImagesError('')
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    resetPendingFiles([])
  }

  // --- New-certificate image picker (local only, uploaded on submit) -------
  function handlePendingFilesSelected(e) {
    const { validFiles, errors } = validateImageFiles(e.target.files, pendingFiles.length)
    setPendingError(errors.join(' '))
    if (validFiles.length > 0) {
      const additions = validFiles.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))
      setPendingFiles((prev) => [...prev, ...additions])
    }
    e.target.value = ''
  }

  function removePendingFile(index) {
    setPendingFiles((prev) => {
      const next = [...prev]
      const [removed] = next.splice(index, 1)
      if (removed) URL.revokeObjectURL(removed.previewUrl)
      return next
    })
  }

  function movePendingFile(index, direction) {
    setPendingFiles((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  // --- Existing-certificate image management (live API calls) --------------
  async function handleAddImages(e) {
    if (!editingId) return
    const { validFiles, errors } = validateImageFiles(e.target.files, existingImages.length)
    setImagesError(errors.join(' '))
    e.target.value = ''
    if (validFiles.length === 0) return

    setImagesBusy(true)
    try {
      const fd = new FormData()
      validFiles.forEach((f) => fd.append('images', f))
      const res = await api.post(`/certificates/${editingId}/images`, fd, {
        onUploadProgress: (evt) => {
          if (!evt.total) return
          setUploadPercent(Math.round((evt.loaded / evt.total) * 100))
        },
      })
      setExistingImages(res.data.images || [])
      setCerts((prev) => prev.map((c) => (c.id === editingId ? res.data : c)))
      if (res.data.skippedDuplicates > 0) {
        toast.error(
          `${res.data.skippedDuplicates} image(s) were skipped — already attached to this certificate.`
        )
      } else {
        toast.success('Image(s) uploaded.')
      }
    } catch (err) {
      const message = err.response?.data?.error || 'Could not upload the image(s).'
      setImagesError(message)
      toast.error(message)
    } finally {
      setImagesBusy(false)
      setUploadPercent(null)
    }
  }

  async function handleRemoveExistingImage(imageId) {
    if (!editingId) return
    if (existingImages.length <= 1) {
      setImagesError('A certificate needs at least one image. Add a new image before removing the last one.')
      return
    }
    if (!confirm('Remove this image?')) return

    setImagesBusy(true)
    setImagesError('')
    try {
      const res = await api.delete(`/certificates/${editingId}/images/${imageId}`)
      setExistingImages(res.data.images || [])
      setCerts((prev) => prev.map((c) => (c.id === editingId ? res.data : c)))
      toast.success('Image removed.')
    } catch (err) {
      const message = err.response?.data?.error || 'Could not remove that image.'
      setImagesError(message)
      toast.error(message)
    } finally {
      setImagesBusy(false)
    }
  }

  async function persistReorder(nextImages) {
    if (!editingId) return
    setImagesBusy(true)
    setImagesError('')
    try {
      const res = await api.put(`/certificates/${editingId}/images/reorder`, {
        order: nextImages.map((img) => img.id),
      })
      setExistingImages(res.data.images || [])
      setCerts((prev) => prev.map((c) => (c.id === editingId ? res.data : c)))
    } catch (err) {
      setImagesError(err.response?.data?.error || 'Could not reorder images.')
      load()
    } finally {
      setImagesBusy(false)
    }
  }

  function moveExistingImage(index, direction) {
    const target = index + direction
    if (target < 0 || target >= existingImages.length) return
    const next = [...existingImages]
    ;[next[index], next[target]] = [next[target], next[index]]
    setExistingImages(next)
    persistReorder(next)
  }

  // --- Metadata create/update ------------------------------------------------
  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setUploadPercent(editingId ? null : 0)
    try {
      if (editingId) {
        await api.put(`/certificates/${editingId}`, form)
        toast.success('Certificate updated.')
      } else {
        if (pendingFiles.length === 0) throw new Error('At least one certificate image is required.')
        const fd = new FormData()
        Object.entries(form).forEach(([k, v]) => fd.append(k, v))
        pendingFiles.forEach((p) => fd.append('images', p.file))
        const res = await api.post('/certificates', fd, {
          onUploadProgress: (evt) => {
            if (!evt.total) return
            setUploadPercent(Math.round((evt.loaded / evt.total) * 100))
          },
        })
        if (res.data.skippedDuplicates > 0) {
          toast.error(`${res.data.skippedDuplicates} duplicate image(s) in your selection were skipped.`)
        } else {
          toast.success('Certificate created.')
        }
      }
      closeForm()
      load()
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Could not save the certificate.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
      setUploadPercent(null)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this certificate and all of its images? This cannot be undone.')) return
    try {
      await api.delete(`/certificates/${id}`)
      if (editingId === id) closeForm()
      toast.success('Certificate deleted.')
      load()
    } catch {
      toast.error('Could not delete the certificate.')
      setError('Could not delete the certificate.')
    }
  }

  function openLightbox(images, index) {
    if (!images || images.length === 0) return
    setLightbox({ images, index })
  }

  function stepLightbox(delta) {
    setLightbox((prev) => {
      if (!prev) return prev
      const total = prev.images.length
      const index = (prev.index + delta + total) % total
      return { ...prev, index }
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Certificates</h1>
          <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
            Upload and manage certificates shown on the public Certificates page. Each certificate can hold up to{' '}
            {MAX_IMAGES} images.
          </p>
        </div>
        <button
          onClick={startCreate}
          className="eyebrow flex items-center gap-2 px-5 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink"
        >
          <Plus size={15} /> Add certificate
        </button>
      </div>

      {error && <p className="mt-4 text-amber-signal text-sm">{error}</p>}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-2xl border border-paper-line dark:border-ink-line p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <p className="font-display font-semibold">{editingId ? 'Edit certificate' : 'New certificate'}</p>
            <button type="button" onClick={closeForm} aria-label="Close form">
              <X size={18} />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Event name</label>
              <input
                value={form.eventName}
                onChange={(e) => setForm({ ...form, eventName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Organization</label>
              <input
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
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

          {/* --- Images: existing certificate (live management) --- */}
          {editingId && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark">
                  Images ({existingImages.length}/{MAX_IMAGES})
                </label>
                {imagesBusy && (
                  <span className="flex items-center gap-1 text-xs text-mute-light dark:text-mute-dark">
                    <Loader2 size={12} className="animate-spin" /> Saving…
                  </span>
                )}
              </div>

              {imagesError && <p className="text-amber-signal text-xs mb-2">{imagesError}</p>}

              {existingImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {existingImages.map((img, i) => (
                    <div
                      key={img.id ?? img.url}
                      className="relative group rounded-xl overflow-hidden border border-paper-line dark:border-ink-line aspect-square bg-paper dark:bg-ink"
                    >
                      <img
                        src={fileUrl(img.url)}
                        alt={`Certificate image ${i + 1}`}
                        className="w-full h-full object-cover cursor-pointer"
                        onClick={() => openLightbox(existingImages, i)}
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 p-1.5 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={imagesBusy || i === 0}
                          onClick={() => moveExistingImage(i, -1)}
                          className="p-1 rounded-md bg-white/90 text-ink disabled:opacity-40"
                          aria-label="Move image left"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={imagesBusy}
                          onClick={() => handleRemoveExistingImage(img.id)}
                          className="p-1 rounded-md bg-white/90 text-amber-signal"
                          aria-label="Remove image"
                        >
                          <Trash2 size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={imagesBusy || i === existingImages.length - 1}
                          onClick={() => moveExistingImage(i, 1)}
                          className="p-1 rounded-md bg-white/90 text-ink disabled:opacity-40"
                          aria-label="Move image right"
                        >
                          <ArrowRight size={12} />
                        </button>
                      </div>
                      {i === 0 && (
                        <span className="absolute top-1.5 left-1.5 eyebrow text-[10px] px-2 py-0.5 rounded-full bg-teal-signal text-ink">
                          Cover
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm text-mute-light dark:text-mute-dark py-3">
                  <ImageOff size={16} /> No images yet.
                </div>
              )}

              <button
                type="button"
                onClick={() => addFileInputRef.current?.click()}
                disabled={imagesBusy || existingImages.length >= MAX_IMAGES}
                className="mt-3 flex items-center gap-1.5 text-xs eyebrow px-3 py-2 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal disabled:opacity-50"
              >
                <ImagePlus size={13} /> Add images
              </button>
              <input
                ref={addFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleAddImages}
                className="hidden"
              />
              {editingId && <UploadProgress percent={uploadPercent} />}
            </div>
          )}

          {/* --- Images: new certificate (queued locally, uploaded on save) --- */}
          {!editingId && (
            <div>
              <label className="block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1">
                Certificate images * ({pendingFiles.length}/{MAX_IMAGES})
              </label>
              <p className="text-xs text-mute-light dark:text-mute-dark mb-2">
                JPG, JPEG, PNG, or WebP · up to {MAX_IMAGE_MB}MB each. Select multiple files at once, or add more.
              </p>

              {pendingError && <p className="text-amber-signal text-xs mb-2">{pendingError}</p>}

              {pendingFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                  {pendingFiles.map((p, i) => (
                    <div
                      key={p.previewUrl}
                      className="relative group rounded-xl overflow-hidden border border-paper-line dark:border-ink-line aspect-square bg-paper dark:bg-ink"
                    >
                      <img
                        src={p.previewUrl}
                        alt={p.file.name}
                        className="w-full h-full object-cover cursor-pointer"
                        onClick={() => openLightbox(pendingFiles.map((pf) => ({ url: pf.previewUrl })), i)}
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 p-1.5 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => movePendingFile(i, -1)}
                          className="p-1 rounded-md bg-white/90 text-ink disabled:opacity-40"
                          aria-label="Move image left"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePendingFile(i)}
                          className="p-1 rounded-md bg-white/90 text-amber-signal"
                          aria-label="Remove image"
                        >
                          <Trash2 size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={i === pendingFiles.length - 1}
                          onClick={() => movePendingFile(i, 1)}
                          className="p-1 rounded-md bg-white/90 text-ink disabled:opacity-40"
                          aria-label="Move image right"
                        >
                          <ArrowRight size={12} />
                        </button>
                      </div>
                      {i === 0 && (
                        <span className="absolute top-1.5 left-1.5 eyebrow text-[10px] px-2 py-0.5 rounded-full bg-teal-signal text-ink">
                          Cover
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => newFileInputRef.current?.click()}
                disabled={pendingFiles.length >= MAX_IMAGES}
                className="flex items-center gap-1.5 text-xs eyebrow px-3 py-2 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal disabled:opacity-50"
              >
                <ImagePlus size={13} /> {pendingFiles.length ? 'Add more images' : 'Choose images'}
              </button>
              <input
                ref={newFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handlePendingFilesSelected}
                className="hidden"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save certificate'}
          </button>
          <UploadProgress percent={uploadPercent} />
        </form>
      )}

      <div className="mt-8">
        {loading && <p className="text-mute-light dark:text-mute-dark">Loading…</p>}
        <div className="grid sm:grid-cols-2 gap-4">
          {certs.map((c) => (
            <div key={c.id} className="rounded-2xl border border-paper-line dark:border-ink-line p-5">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => openLightbox(c.images, 0)}
                  className="shrink-0 w-16 h-16 rounded-lg overflow-hidden border border-paper-line dark:border-ink-line bg-paper dark:bg-ink relative"
                  disabled={!c.images || c.images.length === 0}
                >
                  {c.images && c.images.length > 0 && isPdfUrl(c.images[0].url) ? (
                    <span className="flex items-center justify-center w-full h-full text-teal-signal font-mono text-[10px]">
                      PDF
                    </span>
                  ) : c.images && c.images.length > 0 ? (
                    <>
                      <img src={fileUrl(c.images[0].url)} alt={c.title} className="w-full h-full object-cover" />
                      {c.images.length > 1 && (
                        <span className="absolute bottom-0 right-0 text-[10px] font-mono px-1 bg-ink/80 text-paper rounded-tl-md">
                          +{c.images.length - 1}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="flex items-center justify-center w-full h-full text-mute-light dark:text-mute-dark">
                      <ImageOff size={18} />
                    </span>
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="eyebrow text-teal-signal text-xs">{c.category}</p>
                  <p className="mt-1 font-display font-semibold truncate">{c.title}</p>
                  <p className="text-xs text-mute-light dark:text-mute-dark truncate">
                    {c.organization} {c.date ? `· ${c.date}` : ''}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => startEdit(c)}
                  className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
                >
                  <Pencil size={12} /> Edit
                </button>
                <button
                  onClick={() => handleDelete(c.id)}
                  className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-5 right-5 text-white/80 hover:text-white"
            aria-label="Close preview"
          >
            <X size={24} />
          </button>

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                stepLightbox(-1)
              }}
              className="absolute left-4 sm:left-8 text-white/80 hover:text-white"
              aria-label="Previous image"
            >
              <ArrowLeft size={28} />
            </button>
          )}

          <img
            src={fileUrl(lightbox.images[lightbox.index].url)}
            alt="Certificate preview"
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          {lightbox.images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                stepLightbox(1)
              }}
              className="absolute right-4 sm:right-8 text-white/80 hover:text-white"
              aria-label="Next image"
            >
              <ArrowRight size={28} />
            </button>
          )}

          {lightbox.images.length > 1 && (
            <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-white/70 text-xs font-mono">
              {lightbox.index + 1} / {lightbox.images.length}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
