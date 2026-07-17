export default function UploadProgress({ percent }) {
  if (percent === null || percent === undefined) return null

  return (
    <div className="mt-2">
      <div className="h-1.5 w-full rounded-full bg-paper-line dark:bg-ink-line overflow-hidden">
        <div
          className="h-full bg-teal-signal transition-all duration-150 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] font-mono text-mute-light dark:text-mute-dark">Uploading… {percent}%</p>
    </div>
  )
}
