import { useEffect, useRef, useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { openPdf } from '../../infrastructure/pdf.ts'

const text = es.flow.pdfViewer
const ZOOMS = [1, 1.5, 2, 3]
// A canvas never has more pixels across than this: phones refuse the very large ones.
const MAX_CANVAS_WIDTH = 2400
// Until the first page is read, a page is thought to be A4.
const A4 = 210 / 297

// One page. It is drawn when it comes near the screen and let go when it leaves, so a long
// document does not fill the memory of a phone.
const PdfPage = ({
  document: pdf,
  number,
  ratio,
  zoom,
}: {
  document: PDFDocumentProxy
  number: number
  ratio: number
  zoom: number
}) => {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [own, setOwn] = useState<{ ratio: number; words: string } | null>(null)

  useEffect(() => {
    if (!box.current) return
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      root: box.current.closest('[data-pdf-scroll]'),
      rootMargin: '100% 0px',
    })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const target = canvas.current
    if (!near || !target || !box.current) return
    const width = box.current.clientWidth
    let live = true
    let stop = () => {}
    const draw = async () => {
      const page = await pdf.getPage(number)
      const size = page.getViewport({ scale: 1 })
      const pixels = Math.min(width * Math.min(window.devicePixelRatio || 1, 2), MAX_CANVAS_WIDTH)
      const viewport = page.getViewport({ scale: pixels / size.width })
      if (!live) return
      target.width = Math.round(viewport.width)
      target.height = Math.round(viewport.height)
      const task = page.render({ canvas: target, viewport })
      stop = () => task.cancel()
      await task.promise
      const content = await page.getTextContent()
      const words = content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
      if (live) setOwn({ ratio: size.width / size.height, words })
    }
    // A page that cannot be drawn stays blank: the rest of the document is still there.
    draw().catch(() => {})
    return () => {
      live = false
      stop()
      target.width = 0
      target.height = 0
    }
  }, [pdf, number, near, zoom])

  return (
    <div
      ref={box}
      data-pdf-page={number}
      className="mx-auto bg-white shadow-sm"
      style={{ width: `${zoom * 100}%`, aspectRatio: own?.ratio ?? ratio }}
    >
      <canvas ref={canvas} aria-hidden className="block h-full w-full" />
      <p className="sr-only">{`${text.page(number, pdf.numPages)}. ${own?.words ?? ''}`}</p>
    </div>
  )
}

export interface PdfPagesProps {
  // The bytes, or where to read them.
  source: ArrayBuffer | string
  label: string
  // What is said when the document cannot be drawn.
  fallback: string
}

type View =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'open'; document: PDFDocumentProxy; ratio: number }

// A PDF drawn page by page in a box of its own, which scrolls.
const PdfPages = ({ source, label, fallback }: PdfPagesProps) => {
  const [view, setView] = useState<View>({ status: 'loading' })
  const [zoom, setZoom] = useState(0)

  useEffect(() => {
    let live = true
    let close = () => {}
    const open = async () => {
      let data = source
      if (typeof data === 'string') {
        const response = await fetch(data)
        if (!response.ok) throw new Error(String(response.status))
        data = await response.arrayBuffer()
      }
      if (!live) return
      const opened = openPdf(data)
      close = opened.close
      const document = await opened.document
      const first = (await document.getPage(1)).getViewport({ scale: 1 })
      if (live) setView({ status: 'open', document, ratio: first.width / first.height || A4 })
    }
    open().catch(() => live && setView({ status: 'failed' }))
    return () => {
      live = false
      close()
    }
  }, [source])

  if (view.status === 'failed')
    return (
      <p role="status" className="p-3 text-sm text-ink-soft">
        {fallback}
      </p>
    )
  return (
    <div className="flex w-full flex-col gap-2" data-pdf={view.status}>
      <div
        role="region"
        aria-label={label}
        aria-busy={view.status === 'loading'}
        // Reached with the keyboard, so its pages can be scrolled.
        tabIndex={0}
        data-pdf-scroll
        className="border-soft h-[55vh] min-h-64 w-full space-y-3 overflow-auto rounded-md bg-surface-muted p-2"
      >
        {view.status === 'loading' ? (
          <p role="status" className="p-3 text-sm text-ink-soft">
            {text.loading}
          </p>
        ) : (
          Array.from({ length: view.document.numPages }, (_, i) => (
            <PdfPage
              key={i}
              document={view.document}
              number={i + 1}
              ratio={view.ratio}
              zoom={ZOOMS[zoom]}
            />
          ))
        )}
      </div>
      {view.status === 'open' && (
        <div className="flex items-center gap-2">
          <Button
            variant="surface"
            size="sm"
            aria-label={text.smaller}
            disabled={zoom === 0}
            onClick={() => setZoom(zoom - 1)}
          >
            <ZoomOut size={16} strokeWidth={2.5} aria-hidden />
          </Button>
          <Button
            variant="surface"
            size="sm"
            aria-label={text.larger}
            disabled={zoom === ZOOMS.length - 1}
            onClick={() => setZoom(zoom + 1)}
          >
            <ZoomIn size={16} strokeWidth={2.5} aria-hidden />
          </Button>
          <span className="text-sm font-semibold text-ink-soft">
            {text.pages(view.document.numPages)}
          </span>
        </div>
      )}
    </div>
  )
}

export default PdfPages
