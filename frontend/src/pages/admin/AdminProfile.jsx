import { useEffect, useRef, useState } from 'react'
import { Save, KeyRound, Camera, User } from 'lucide-react'
import api, { fileUrl } from '../../api'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import UploadProgress from '../../components/admin/UploadProgress'

const inputClass =
  'w-full px-4 py-2.5 rounded-xl border border-paper-line dark:border-ink-line bg-paper dark:bg-ink text-sm'
const labelClass = 'block text-xs eyebrow text-mute-light dark:text-mute-dark mb-1'

function Field({ label, ...props }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <input className={inputClass} {...props} />
    </div>
  )
}

function Section({ title, description, children }) {
  return (
    <div className="rounded-2xl border border-paper-line dark:border-ink-line p-6 space-y-4">
      <div>
        <p className="font-display font-semibold text-lg">{title}</p>
        {description && (
          <p className="text-xs text-mute-light dark:text-mute-dark mt-0.5">{description}</p>
        )}
      </div>
      {children}
    </div>
  )
}

const MAX_AVATAR_MB = 5

export default function AdminProfile() {
  const toast = useToast()
  const { name, email, avatar, updateProfile } = useAuth()

  // --- Profile info (name/email) ---------------------------------------
  const [profileForm, setProfileForm] = useState({ name: '', email: '' })
  const [profileError, setProfileError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  useEffect(() => {
    setProfileForm({ name: name || '', email: email || '' })
  }, [name, email])

  async function handleProfileSave(e) {
    e.preventDefault()
    setProfileError('')

    if (!profileForm.name.trim()) {
      setProfileError('Full name is required.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(profileForm.email.trim())) {
      setProfileError('Enter a valid email address.')
      return
    }

    setSavingProfile(true)
    try {
      const res = await api.put('/auth/profile', {
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
      })
      updateProfile(res.data.admin, res.data.token)
      toast.success('Profile updated.')
    } catch (err) {
      const message = err.response?.data?.error || 'Could not update profile.'
      setProfileError(message)
      toast.error(message)
    } finally {
      setSavingProfile(false)
    }
  }

  // --- Password change ----------------------------------------------------
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwError, setPwError] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  async function handlePasswordSave(e) {
    e.preventDefault()
    setPwError('')

    if (!pwForm.currentPassword) {
      setPwError('Enter your current password.')
      return
    }
    if (pwForm.newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.')
      return
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New password and confirmation do not match.')
      return
    }

    setSavingPassword(true)
    try {
      await api.post('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      })
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      toast.success('Password changed.')
    } catch (err) {
      const message = err.response?.data?.error || 'Could not change password.'
      setPwError(message)
      toast.error(message)
    } finally {
      setSavingPassword(false)
    }
  }

  // --- Profile picture -----------------------------------------------------
  const fileInputRef = useRef(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [avatarError, setAvatarError] = useState('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(null)

  function handleAvatarSelected(e) {
    const picked = e.target.files?.[0] || null
    if (picked) {
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(picked.type)) {
        setAvatarError('Only JPG, PNG, or WebP images are accepted.')
        setAvatarFile(null)
        e.target.value = ''
        return
      }
      if (picked.size > MAX_AVATAR_MB * 1024 * 1024) {
        setAvatarError(`Image is larger than ${MAX_AVATAR_MB}MB.`)
        setAvatarFile(null)
        e.target.value = ''
        return
      }
    }
    setAvatarError('')
    setAvatarFile(picked)
    setAvatarPreview(picked ? URL.createObjectURL(picked) : null)
  }

  async function handleAvatarUpload(e) {
    e.preventDefault()
    if (!avatarFile) return
    setUploadingAvatar(true)
    setAvatarError('')
    setUploadPercent(0)
    try {
      const fd = new FormData()
      fd.append('file', avatarFile)
      const res = await api.post('/auth/profile/avatar', fd, {
        onUploadProgress: (evt) => {
          if (!evt.total) return
          setUploadPercent(Math.round((evt.loaded / evt.total) * 100))
        },
      })
      updateProfile(res.data.admin)
      setAvatarFile(null)
      setAvatarPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      toast.success('Profile picture updated.')
    } catch (err) {
      const message = err.response?.data?.error || 'Could not upload profile picture.'
      setAvatarError(message)
      toast.error(message)
    } finally {
      setUploadingAvatar(false)
      setUploadPercent(null)
    }
  }

  const displayAvatar = avatarPreview || (avatar ? fileUrl(avatar) : null)

  return (
    <div>
      <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Profile</h1>
      <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
        Manage your admin account details.
      </p>

      <div className="mt-6 space-y-6">
        <Section title="Profile picture" description="Optional. Shown in the admin sidebar.">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full border border-paper-line dark:border-ink-line overflow-hidden bg-paper-panel dark:bg-ink-panel flex items-center justify-center shrink-0">
              {displayAvatar ? (
                <img src={displayAvatar} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <User size={24} className="text-mute-light dark:text-mute-dark" />
              )}
            </div>
            <div className="flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleAvatarSelected}
                className="text-sm"
              />
              {avatarError && <p className="mt-2 text-amber-signal text-xs">{avatarError}</p>}
            </div>
          </div>
          <button
            onClick={handleAvatarUpload}
            disabled={!avatarFile || uploadingAvatar}
            className="flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
          >
            <Camera size={14} />
            {uploadingAvatar ? 'Uploading…' : 'Upload picture'}
          </button>
          <UploadProgress percent={uploadPercent} />
        </Section>

        <form onSubmit={handleProfileSave}>
          <Section title="Account details" description="Your name and email are used across the admin portal and for logging in.">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field
                label="Full name"
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                maxLength={100}
                required
              />
              <Field
                label="Email address"
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            {profileError && <p className="text-amber-signal text-sm">{profileError}</p>}
            <button
              type="submit"
              disabled={savingProfile}
              className="flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
            >
              <Save size={14} />
              {savingProfile ? 'Saving…' : 'Save changes'}
            </button>
          </Section>
        </form>

        <form onSubmit={handlePasswordSave}>
          <Section title="Change password" description="Choose a new password with at least 8 characters.">
            <div className="grid sm:grid-cols-3 gap-4">
              <Field
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                required
              />
              <Field
                label="New password"
                type="password"
                autoComplete="new-password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                minLength={8}
                required
              />
              <Field
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                minLength={8}
                required
              />
            </div>
            {pwError && <p className="text-amber-signal text-sm">{pwError}</p>}
            <button
              type="submit"
              disabled={savingPassword}
              className="flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
            >
              <KeyRound size={14} />
              {savingPassword ? 'Saving…' : 'Update password'}
            </button>
          </Section>
        </form>
      </div>
    </div>
  )
}
