// Builds and downloads a simple, professional one-page resume PDF, built
// entirely from the portfolio data already loaded on the site (profile,
// about, skills, timeline, and the public project list). Any section with
// no underlying data is omitted rather than rendered empty.
//
// This is a *fallback* generator: it is only used when the admin hasn't
// uploaded a custom resume PDF (see hooks/useResumeDownload.js). It never
// touches the existing admin-managed resume upload/download flow.
//
// jsPDF (and its optional html2canvas/dompurify dependencies) is a sizeable
// library, so it's dynamically imported inside generateResumePdf() below —
// only loaded when a user actually clicks "Download resume" with no admin-
// uploaded PDF in place, never added to the main app bundle every visitor
// downloads on first load.

const PAGE_WIDTH = 612 // US Letter, points
const PAGE_HEIGHT = 792
const MARGIN_X = 46
const MARGIN_TOP = 44
const MARGIN_BOTTOM = 40
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2

const COLOR_INK = '#16181d'
const COLOR_MUTE = '#5b6270'
const COLOR_ACCENT = '#0f9d8f'
const COLOR_LINE = '#d8dce2'

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function nonEmpty(value) {
  return clean(value).length > 0
}

export function buildResumeData(content, projects) {
  const profile = content?.profile || {}
  const about = clean(profile.about)

  const skillGroups = (content?.skills?.groups || [])
    .map((group) => ({
      label: clean(group.label),
      items: (group.items || []).map((i) => clean(i.name)).filter(Boolean),
    }))
    .filter((group) => group.label && group.items.length > 0)

  const entries = content?.timeline?.entries || []
  const education = entries.filter((e) => clean(e.type).toLowerCase() === 'education')
  const experience = entries.filter((e) => clean(e.type).toLowerCase() !== 'education')

  const projectList = (Array.isArray(projects) ? projects : [])
    .filter((p) => nonEmpty(p.name))
    .map((p) => ({
      name: clean(p.name),
      tag: clean(p.tag),
      description: clean(p.description),
      stack: Array.isArray(p.stack) ? p.stack.filter(Boolean) : [],
      liveUrl: clean(p.liveUrl),
      githubUrl: clean(p.githubUrl),
    }))

  const contact = [
    nonEmpty(profile.email) && { label: 'Email', value: profile.email },
    nonEmpty(profile.location) && { label: 'Location', value: profile.location },
  ].filter(Boolean)

  const socials = [
    nonEmpty(profile.github) && { label: 'GitHub', value: profile.github },
    nonEmpty(profile.linkedin) && { label: 'LinkedIn', value: profile.linkedin },
  ].filter(Boolean)

  return {
    name: clean(profile.name) || 'Resume',
    role: clean(profile.role),
    about,
    skillGroups,
    education,
    experience,
    projects: projectList,
    contact,
    socials,
  }
}

// Truncates text to roughly fit a one-page layout without wrapping to
// excessive line counts — keeps the generated PDF to a single page even
// when the underlying content (project/experience descriptions) is long.
function truncate(text, maxLen) {
  if (!text || text.length <= maxLen) return text
  return `${text.slice(0, maxLen - 1).trim()}…`
}

export async function generateResumePdf(content, projects) {
  const { jsPDF } = await import('jspdf')
  const data = buildResumeData(content, projects)
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })

  let y = MARGIN_TOP

  function ensureSpace(height) {
    if (y + height > PAGE_HEIGHT - MARGIN_BOTTOM) {
      // Single-page resume by design — if content overflows, we still only
      // emit one page and simply stop adding further sections rather than
      // spilling onto a second page.
      return false
    }
    return true
  }

  function heading(text) {
    if (!ensureSpace(20)) return false
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(COLOR_INK)
    doc.text(text.toUpperCase(), MARGIN_X, y)
    y += 4
    doc.setDrawColor(COLOR_LINE)
    doc.setLineWidth(0.75)
    doc.line(MARGIN_X, y, PAGE_WIDTH - MARGIN_X, y)
    y += 14
    return true
  }

  function paragraph(text, { size = 9.5, color = COLOR_INK, lineHeight = 12.5, font = 'normal' } = {}) {
    if (!text) return
    doc.setFont('helvetica', font)
    doc.setFontSize(size)
    doc.setTextColor(color)
    const lines = doc.splitTextToSize(text, CONTENT_WIDTH)
    for (const line of lines) {
      if (!ensureSpace(lineHeight)) return
      doc.text(line, MARGIN_X, y)
      y += lineHeight
    }
  }

  // --- Header --------------------------------------------------------------
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(COLOR_INK)
  doc.text(data.name, MARGIN_X, y)
  y += 20

  if (data.role) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(12.5)
    doc.setTextColor(COLOR_ACCENT)
    doc.text(data.role, MARGIN_X, y)
    y += 16
  }

  const contactLine = [...data.contact, ...data.socials].map((c) => c.value).join('   |   ')
  if (contactLine) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(COLOR_MUTE)
    const lines = doc.splitTextToSize(contactLine, CONTENT_WIDTH)
    for (const line of lines) {
      doc.text(line, MARGIN_X, y)
      y += 11
    }
  }

  y += 10
  doc.setDrawColor(COLOR_ACCENT)
  doc.setLineWidth(1.5)
  doc.line(MARGIN_X, y, PAGE_WIDTH - MARGIN_X, y)
  y += 20

  // --- About -----------------------------------------------------------
  if (data.about) {
    if (heading('About')) {
      paragraph(truncate(data.about, 420))
      y += 8
    }
  }

  // --- Skills ------------------------------------------------------------
  if (data.skillGroups.length > 0) {
    if (heading('Skills')) {
      for (const group of data.skillGroups) {
        if (!ensureSpace(13)) break
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.setTextColor(COLOR_INK)
        const label = `${group.label}: `
        doc.text(label, MARGIN_X, y)
        const labelWidth = doc.getTextWidth(label)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(COLOR_MUTE)
        const itemsText = doc.splitTextToSize(group.items.join(', '), CONTENT_WIDTH - labelWidth)
        doc.text(itemsText[0] || '', MARGIN_X + labelWidth, y)
        y += 13
        for (const extra of itemsText.slice(1)) {
          if (!ensureSpace(13)) break
          doc.text(extra, MARGIN_X, y)
          y += 13
        }
      }
      y += 8
    }
  }

  // --- Experience --------------------------------------------------------
  if (data.experience.length > 0) {
    if (heading('Experience')) {
      for (const entry of data.experience) {
        if (!ensureSpace(24)) break
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.setTextColor(COLOR_INK)
        doc.text(clean(entry.title), MARGIN_X, y)
        if (entry.period) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8.5)
          doc.setTextColor(COLOR_MUTE)
          doc.text(clean(entry.period), PAGE_WIDTH - MARGIN_X, y, { align: 'right' })
        }
        y += 12
        if (entry.org) {
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(8.5)
          doc.setTextColor(COLOR_ACCENT)
          doc.text(clean(entry.org), MARGIN_X, y)
          y += 11
        }
        if (entry.description) {
          paragraph(truncate(clean(entry.description), 220), { size: 8.5, color: COLOR_MUTE, lineHeight: 11 })
        }
        y += 6
      }
      y += 4
    }
  }

  // --- Projects ------------------------------------------------------------
  if (data.projects.length > 0) {
    if (heading('Projects')) {
      for (const project of data.projects) {
        if (!ensureSpace(24)) break
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.setTextColor(COLOR_INK)
        doc.text(project.name, MARGIN_X, y)
        y += 12
        if (project.tag) {
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(8.5)
          doc.setTextColor(COLOR_ACCENT)
          doc.text(project.tag, MARGIN_X, y)
          y += 11
        }
        if (project.description) {
          paragraph(truncate(project.description, 200), { size: 8.5, color: COLOR_MUTE, lineHeight: 11 })
        }
        if (project.stack.length > 0) {
          paragraph(project.stack.join(' · '), { size: 8, color: COLOR_MUTE, lineHeight: 10.5, font: 'italic' })
        }
        y += 6
      }
      y += 4
    }
  }

  // --- Education -----------------------------------------------------------
  if (data.education.length > 0) {
    if (heading('Education')) {
      for (const entry of data.education) {
        if (!ensureSpace(24)) break
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.setTextColor(COLOR_INK)
        doc.text(clean(entry.title), MARGIN_X, y)
        if (entry.period) {
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(8.5)
          doc.setTextColor(COLOR_MUTE)
          doc.text(clean(entry.period), PAGE_WIDTH - MARGIN_X, y, { align: 'right' })
        }
        y += 12
        if (entry.org) {
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(8.5)
          doc.setTextColor(COLOR_ACCENT)
          doc.text(clean(entry.org), MARGIN_X, y)
          y += 11
        }
        if (entry.description) {
          paragraph(truncate(clean(entry.description), 220), { size: 8.5, color: COLOR_MUTE, lineHeight: 11 })
        }
        y += 6
      }
    }
  }

  const fileName = `${data.name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'Resume'} - Resume.pdf`
  doc.save(fileName)
}
