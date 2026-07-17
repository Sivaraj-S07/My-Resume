import { useCallback } from 'react'
import { cachedGet, resumeDownloadUrl } from '../api'
import useResume from './useResume'
import { useContent } from '../context/ContentContext'
import { generateResumePdf } from '../utils/generateResumePdf'

// Public "Download Resume" buttons (Navbar, Hero) should always work, even
// before an admin has ever uploaded a resume PDF:
//
//   - If the admin has uploaded a resume (existing functionality, kept
//     exactly as-is), `resumeUrl` points at the existing force-download
//     endpoint and the button renders as a plain anchor.
//   - Otherwise, `download()` generates a simple one-page resume on the fly
//     from the portfolio content already loaded on the site (see
//     utils/generateResumePdf.js) and triggers a client-side download.
//
// Both buttons share this hook so they always agree on which resume is
// "the" resume, and so the (cached) /projects request they both need for
// the generated fallback is only ever fetched once.
export default function useResumeDownload() {
  const { resume } = useResume()
  const { content } = useContent()

  const download = useCallback(
    async (e) => {
      if (resume) return // let the anchor's normal href/download behavior run
      e?.preventDefault?.()
      try {
        const res = await cachedGet('/projects')
        await generateResumePdf(content, res.data)
      } catch {
        await generateResumePdf(content, [])
      }
    },
    [resume, content]
  )

  return {
    resumeUrl: resume ? resumeDownloadUrl() : '#',
    hasUploadedResume: !!resume,
    download,
  }
}
