import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { checkEmbeddedFile, downloadName, type EmbeddedFile } from '../../../embed/index.ts'

const text = es.flow.activity.embed

// The file of a Moodle resource, shown inside the closing sheet (contract v5.15). The host handed
// over bytes, not an address: they become a `blob:` address of this page, which is revoked when
// the view goes away. A PDF goes in an <object> whose own content is the way out for a screen
// that cannot show it; audio and images use their own elements. Nothing here is HTML from the
// file: the name is only ever a text node or a download name.
interface EmbeddedFileViewProps {
  file: EmbeddedFile
  title: string
  // The file is on the sheet: the student can now say they are done.
  onShown: () => void
}

export const EmbeddedFileView = ({ file, title, onShown }: EmbeddedFileViewProps) => {
  const kind = checkEmbeddedFile(file)
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (kind === null) return
    const made = URL.createObjectURL(new Blob([file.data], { type: file.type }))
    // Set after the effect, so a view that is mounted twice (strict mode) never keeps a revoked address.
    let live = true
    void Promise.resolve().then(() => {
      if (live) setUrl(made)
    })
    return () => {
      live = false
      URL.revokeObjectURL(made)
    }
  }, [file, kind])

  useEffect(() => {
    if (url !== null) onShown()
  }, [url, onShown])

  if (kind === null || url === null) return null

  const download = () => {
    const link = document.createElement('a')
    link.href = url
    link.download = downloadName(file, title)
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <div className="flex w-full flex-col items-stretch gap-3" data-embedded-kind={kind}>
      {kind === 'pdf' && (
        <object
          data={url}
          type="application/pdf"
          aria-label={text.pdfTitle(title)}
          className="border-soft h-[55vh] min-h-64 w-full rounded-md bg-surface-muted"
        >
          <p className="p-3 text-sm text-ink-soft">{text.pdfFallback}</p>
        </object>
      )}
      {kind === 'audio' && (
        <audio controls preload="metadata" src={url} aria-label={text.audioLabel(title)}>
          {text.pdfFallback}
        </audio>
      )}
      {kind === 'image' && (
        <img
          src={url}
          alt={text.imageAlt(title)}
          className="border-soft max-h-[55vh] w-full rounded-md object-contain"
        />
      )}
      <Button variant="surface" size="sm" className="self-start" onClick={download}>
        <Download size={16} strokeWidth={2.5} aria-hidden />
        {text.download}
        <span className="sr-only">{`: ${downloadName(file, title)}`}</span>
      </Button>
    </div>
  )
}
