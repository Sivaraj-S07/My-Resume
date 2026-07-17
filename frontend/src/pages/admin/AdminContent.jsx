import { useEffect, useState } from 'react'
import { Plus, Trash2, Save } from 'lucide-react'
import api from '../../api'
import { useToast } from '../../context/ToastContext'
import { useContent } from '../../context/ContentContext'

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

function TextAreaField({ label, ...props }) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <textarea className={inputClass} {...props} />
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

export default function AdminContent() {
  const toast = useToast()
  const { content, loading: contentLoading, refresh } = useContent()
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Seed the editable draft from the live content once it's loaded. Using a
  // separate `form` state (rather than editing the context value directly)
  // means half-finished edits never leak onto the public site — nothing
  // changes there until "Save changes" succeeds.
  useEffect(() => {
    if (!contentLoading && !form) {
      setForm(structuredClone(content))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentLoading])

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.put('/content', form)
      await refresh()
      toast.success('Home & About content updated.')
    } catch (err) {
      const message = err.response?.data?.error || 'Could not save content.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (contentLoading || !form) {
    return (
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Content</h1>
        <p className="mt-6 text-mute-light dark:text-mute-dark">Loading…</p>
      </div>
    )
  }

  // --- generic helpers for editing the draft immutably -------------------
  function updateTop(section, field, value) {
    setForm((prev) => ({ ...prev, [section]: { ...prev[section], [field]: value } }))
  }

  function updateProfile(field, value) {
    setForm((prev) => ({ ...prev, profile: { ...prev.profile, [field]: value } }))
  }

  function updateEducation(field, value) {
    setForm((prev) => ({
      ...prev,
      profile: { ...prev.profile, education: { ...prev.profile.education, [field]: value } },
    }))
  }

  function updateTrait(index, field, value) {
    setForm((prev) => {
      const traits = prev.about.traits.map((t, i) => (i === index ? { ...t, [field]: value } : t))
      return { ...prev, about: { ...prev.about, traits } }
    })
  }

  function addTrait() {
    setForm((prev) => ({
      ...prev,
      about: { ...prev.about, traits: [...prev.about.traits, { title: '', body: '' }] },
    }))
  }

  function removeTrait(index) {
    setForm((prev) => ({
      ...prev,
      about: { ...prev.about, traits: prev.about.traits.filter((_, i) => i !== index) },
    }))
  }

  function updateGroup(gi, field, value) {
    setForm((prev) => {
      const groups = prev.skills.groups.map((g, i) => (i === gi ? { ...g, [field]: value } : g))
      return { ...prev, skills: { ...prev.skills, groups } }
    })
  }

  function updateSkillItem(gi, ii, field, value) {
    setForm((prev) => {
      const groups = prev.skills.groups.map((g, i) => {
        if (i !== gi) return g
        const items = g.items.map((it, j) => (j === ii ? { ...it, [field]: value } : it))
        return { ...g, items }
      })
      return { ...prev, skills: { ...prev.skills, groups } }
    })
  }

  function addSkillItem(gi) {
    setForm((prev) => {
      const groups = prev.skills.groups.map((g, i) =>
        i === gi ? { ...g, items: [...g.items, { name: '', level: 70 }] } : g
      )
      return { ...prev, skills: { ...prev.skills, groups } }
    })
  }

  function removeSkillItem(gi, ii) {
    setForm((prev) => {
      const groups = prev.skills.groups.map((g, i) =>
        i === gi ? { ...g, items: g.items.filter((_, j) => j !== ii) } : g
      )
      return { ...prev, skills: { ...prev.skills, groups } }
    })
  }

  function addGroup() {
    setForm((prev) => ({
      ...prev,
      skills: {
        ...prev.skills,
        groups: [...prev.skills.groups, { label: '', layer: String(prev.skills.groups.length + 1).padStart(2, '0'), items: [] }],
      },
    }))
  }

  function removeGroup(gi) {
    setForm((prev) => ({
      ...prev,
      skills: { ...prev.skills, groups: prev.skills.groups.filter((_, i) => i !== gi) },
    }))
  }

  function updateEntry(index, field, value) {
    setForm((prev) => {
      const entries = prev.timeline.entries.map((en, i) => (i === index ? { ...en, [field]: value } : en))
      return { ...prev, timeline: { ...prev.timeline, entries } }
    })
  }

  function addEntry() {
    setForm((prev) => ({
      ...prev,
      timeline: {
        ...prev.timeline,
        entries: [
          ...prev.timeline.entries,
          { id: `entry-${Date.now()}`, type: 'Project', title: '', org: '', period: '', description: '' },
        ],
      },
    }))
  }

  function removeEntry(index) {
    setForm((prev) => ({
      ...prev,
      timeline: { ...prev.timeline, entries: prev.timeline.entries.filter((_, i) => i !== index) },
    }))
  }

  return (
    <form onSubmit={handleSave}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Content</h1>
          <p className="mt-1 text-sm text-mute-light dark:text-mute-dark">
            Edit the text shown on the public Home and About pages. Changes go live as soon as you save.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60 shrink-0"
        >
          <Save size={14} />
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      {error && <p className="mt-4 text-amber-signal text-sm">{error}</p>}

      <div className="mt-8 space-y-6">
        <Section
          title="Profile & contact"
          description="Shown across the Home and About pages, the navbar, and the footer."
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Name" value={form.profile.name} onChange={(e) => updateProfile('name', e.target.value)} />
            <Field label="Role / title" value={form.profile.role} onChange={(e) => updateProfile('role', e.target.value)} />
            <Field
              label="Location"
              value={form.profile.location}
              onChange={(e) => updateProfile('location', e.target.value)}
            />
            <Field
              label="Coordinates"
              value={form.profile.coords}
              onChange={(e) => updateProfile('coords', e.target.value)}
            />
            <Field
              label="Google Maps URL"
              value={form.profile.mapsUrl}
              onChange={(e) => updateProfile('mapsUrl', e.target.value)}
            />
            <Field label="Email" value={form.profile.email} onChange={(e) => updateProfile('email', e.target.value)} />
            <Field
              label="GitHub URL"
              value={form.profile.github}
              onChange={(e) => updateProfile('github', e.target.value)}
            />
            <Field
              label="LinkedIn URL"
              value={form.profile.linkedin}
              onChange={(e) => updateProfile('linkedin', e.target.value)}
            />
          </div>
          <TextAreaField
            label="About paragraph"
            rows={3}
            value={form.profile.about}
            onChange={(e) => updateProfile('about', e.target.value)}
          />

          <p className="text-xs eyebrow text-mute-light dark:text-mute-dark pt-2">Education</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field
              label="Degree"
              value={form.profile.education.degree}
              onChange={(e) => updateEducation('degree', e.target.value)}
            />
            <Field
              label="College"
              value={form.profile.education.college}
              onChange={(e) => updateEducation('college', e.target.value)}
            />
            <Field
              label="Period"
              value={form.profile.education.period}
              onChange={(e) => updateEducation('period', e.target.value)}
            />
            <Field
              label="Semester"
              value={form.profile.education.semester}
              onChange={(e) => updateEducation('semester', e.target.value)}
            />
            <Field
              label="CGPA"
              value={form.profile.education.cgpa}
              onChange={(e) => updateEducation('cgpa', e.target.value)}
            />
            <Field
              label="CGPA scale"
              value={form.profile.education.cgpaScale}
              onChange={(e) => updateEducation('cgpaScale', e.target.value)}
            />
          </div>
        </Section>

        <Section title="Hero (Home page)" description="The introduction at the top of the Home page.">
          <Field
            label="Availability badge"
            value={form.hero.badge}
            onChange={(e) => updateTop('hero', 'badge', e.target.value)}
          />
          <TextAreaField
            label="Tagline"
            rows={3}
            value={form.hero.tagline}
            onChange={(e) => updateTop('hero', 'tagline', e.target.value)}
          />
        </Section>

        <Section title="About section" description="The 'About' block on the About page.">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field
              label="Eyebrow label"
              value={form.about.eyebrow}
              onChange={(e) => updateTop('about', 'eyebrow', e.target.value)}
            />
            <Field
              label="Heading"
              value={form.about.heading}
              onChange={(e) => updateTop('about', 'heading', e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs eyebrow text-mute-light dark:text-mute-dark">Highlight cards</p>
              <button
                type="button"
                onClick={addTrait}
                className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
              >
                <Plus size={12} /> Add card
              </button>
            </div>
            {form.about.traits.map((trait, i) => (
              <div key={i} className="rounded-xl border border-paper-line dark:border-ink-line p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex-1 space-y-3">
                    <Field
                      label="Title"
                      value={trait.title}
                      onChange={(e) => updateTrait(i, 'title', e.target.value)}
                    />
                    <TextAreaField
                      label="Body"
                      rows={2}
                      value={trait.body}
                      onChange={(e) => updateTrait(i, 'body', e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTrait(i)}
                    aria-label="Remove card"
                    className="mt-6 p-2 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Skills section" description="The skills breakdown on the About page.">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field
              label="Eyebrow label"
              value={form.skills.eyebrow}
              onChange={(e) => updateTop('skills', 'eyebrow', e.target.value)}
            />
            <Field
              label="Heading"
              value={form.skills.heading}
              onChange={(e) => updateTop('skills', 'heading', e.target.value)}
            />
          </div>
          <TextAreaField
            label="Subtitle"
            rows={2}
            value={form.skills.subtitle}
            onChange={(e) => updateTop('skills', 'subtitle', e.target.value)}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs eyebrow text-mute-light dark:text-mute-dark">Skill groups</p>
              <button
                type="button"
                onClick={addGroup}
                className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
              >
                <Plus size={12} /> Add group
              </button>
            </div>

            {form.skills.groups.map((group, gi) => (
              <div key={gi} className="rounded-xl border border-paper-line dark:border-ink-line p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="grid sm:grid-cols-2 gap-3 flex-1">
                    <Field
                      label="Group name"
                      value={group.label}
                      onChange={(e) => updateGroup(gi, 'label', e.target.value)}
                    />
                    <Field
                      label="Layer number"
                      value={group.layer}
                      onChange={(e) => updateGroup(gi, 'layer', e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeGroup(gi)}
                    aria-label="Remove group"
                    className="mt-6 p-2 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="pl-2 border-l-2 border-paper-line dark:border-ink-line space-y-2">
                  {group.items.map((item, ii) => (
                    <div key={ii} className="flex items-center gap-2">
                      <input
                        className={`${inputClass} flex-1`}
                        placeholder="Skill name"
                        value={item.name}
                        onChange={(e) => updateSkillItem(gi, ii, 'name', e.target.value)}
                      />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className={`${inputClass} w-24`}
                        placeholder="%"
                        value={item.level}
                        onChange={(e) => updateSkillItem(gi, ii, 'level', Number(e.target.value))}
                      />
                      <button
                        type="button"
                        onClick={() => removeSkillItem(gi, ii)}
                        aria-label="Remove skill"
                        className="p-2 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addSkillItem(gi)}
                    className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
                  >
                    <Plus size={12} /> Add skill
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Timeline section" description="Education and project history on the About page.">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field
              label="Eyebrow label"
              value={form.timeline.eyebrow}
              onChange={(e) => updateTop('timeline', 'eyebrow', e.target.value)}
            />
            <Field
              label="Heading"
              value={form.timeline.heading}
              onChange={(e) => updateTop('timeline', 'heading', e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs eyebrow text-mute-light dark:text-mute-dark">Entries</p>
              <button
                type="button"
                onClick={addEntry}
                className="flex items-center gap-1 text-xs eyebrow px-3 py-1.5 rounded-full border border-paper-line dark:border-ink-line hover:border-teal-signal"
              >
                <Plus size={12} /> Add entry
              </button>
            </div>

            {form.timeline.entries.map((entry, i) => (
              <div key={entry.id || i} className="rounded-xl border border-paper-line dark:border-ink-line p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex-1 space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>Type</label>
                        <select
                          className={inputClass}
                          value={entry.type}
                          onChange={(e) => updateEntry(i, 'type', e.target.value)}
                        >
                          <option value="Education">Education</option>
                          <option value="Project">Project</option>
                        </select>
                      </div>
                      <Field
                        label="Period"
                        value={entry.period}
                        onChange={(e) => updateEntry(i, 'period', e.target.value)}
                      />
                    </div>
                    <Field
                      label="Title"
                      value={entry.title}
                      onChange={(e) => updateEntry(i, 'title', e.target.value)}
                    />
                    <Field
                      label="Organization"
                      value={entry.org}
                      onChange={(e) => updateEntry(i, 'org', e.target.value)}
                    />
                    <TextAreaField
                      label="Description"
                      rows={2}
                      value={entry.description}
                      onChange={(e) => updateEntry(i, 'description', e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEntry(i)}
                    aria-label="Remove entry"
                    className="mt-6 p-2 rounded-full border border-paper-line dark:border-ink-line hover:border-amber-signal hover:text-amber-signal shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Footer" description="The short blurb shown in the site footer.">
          <TextAreaField
            label="Footer tagline"
            rows={2}
            value={form.footer.tagline}
            onChange={(e) => updateTop('footer', 'tagline', e.target.value)}
          />
        </Section>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="mt-6 flex items-center gap-2 eyebrow px-6 py-3 rounded-full bg-ink text-paper dark:bg-teal-signal dark:text-ink disabled:opacity-60"
      >
        <Save size={14} />
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  )
}
