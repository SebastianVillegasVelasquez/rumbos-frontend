import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import { pdfBlocks, pdfLanguage, type PdfBlock } from '../../domain/pdfText.ts'
import { openPdf } from '../../infrastructure/pdf.ts'

const text = es.flow.pdfViewer
const ZOOMS = [1, 1.5, 2, 3]
// A canvas never has more pixels across than this: phones refuse the very large ones.
const MAX_CANVAS_WIDTH = 2400
// How wide a page is on a wide screen before zooming: wider, only a slice of it would be in sight.
const PAGE_WIDTH = '64rem'
// Until the first page is read, a page is thought to be A4.
const A4 = 210 / 297

// What a page says; 'unread' when its text could not be taken out. Missing until its turn comes.
type Words = readonly PdfBlock[] | 'unread'

const wordsOf = async (page: PDFPageProxy): Promise<Words> => {
  const [content, tree] = await Promise.all([
    page.getTextContent({ includeMarkedContent: true }),
    // Most files have none, and a broken one only costs the headings.
    page.getStructTree().catch(() => null),
  ])
  return pdfBlocks(content.items, tree)
}

// The page for a screen reader: the drawing says nothing to it.
const PageWords = ({
  number,
  count,
  words,
  language,
}: {
  number: number
  count: number
  words: Words | undefined
  language: string | undefined
}) => {
  const place = `${text.page(number, count)}.`
  if (words === undefined) return <p>{place}</p>
  if (words === 'unread') return <p>{`${place} ${text.unread}`}</p>
  if (words.length === 0) return <p>{`${place} ${text.noText}`}</p>
  const [first, ...rest] = words
  const plain = first.kind === 'text'
  return (
    <>
      <p>
        {place}
        {plain && <span lang={language}>{` ${first.text}`}</span>}
      </p>
      {(plain ? rest : words).map((block, i) =>
        block.kind === 'heading' ? (
          // Under the title of the step.
          <div
            key={i}
            lang={language}
            role="heading"
            aria-level={Math.min((block.level ?? 1) + 1, 6)}
          >
            {block.text}
          </div>
        ) : (
          <p key={i} lang={language}>
            {block.kind === 'item' ? `• ${block.text}` : block.text}
          </p>
        )
      )}
    </>
  )
}

// One page. It is drawn when it comes near the screen and let go when it leaves, so a long
// document does not fill the memory of a phone.
const PdfPage = ({
  document: pdf,
  number,
  ratio,
  zoom,
  words,
  language,
}: {
  document: PDFDocumentProxy
  number: number
  ratio: number
  zoom: number
  words: Words | undefined
  language: string | undefined
}) => {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [near, setNear] = useState(false)
  const [own, setOwn] = useState<number | null>(null)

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
      if (live) setOwn(size.width / size.height)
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
      style={{
        width: `calc(min(100%, ${PAGE_WIDTH}) * ${zoom})`,
        aspectRatio: own ?? ratio,
      }}
    >
      <canvas ref={canvas} aria-hidden className="block h-full w-full" />
      <div className="sr-only">
        <PageWords number={number} count={pdf.numPages} words={words} language={language} />
      </div>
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
  | {
      status: 'open'
      document: PDFDocumentProxy
      ratio: number
      words: readonly Words[]
      language: string | undefined
    }

// The page at the top of a box, and back to it: the reader keeps their place between the small
// box and the large one.
const pageInSight = (box: HTMLElement): number => {
  const top = box.getBoundingClientRect().top
  const pages = [...box.querySelectorAll<HTMLElement>('[data-pdf-page]')]
  const page = pages.find((node) => node.getBoundingClientRect().bottom > top + 40)
  return Number(page?.dataset.pdfPage ?? 1)
}
const goToPage = (box: HTMLElement, number: number) => {
  const page = box.querySelector(`[data-pdf-page="${number}"]`)
  if (page) box.scrollTop += page.getBoundingClientRect().top - box.getBoundingClientRect().top
}

// The pages in a box that scrolls, and the buttons over it: under it they would be out of sight.
const Reader = ({
  view,
  label,
  large = false,
  boxRef,
  children,
}: {
  view: Exclude<View, { status: 'failed' }>
  label: string
  large?: boolean
  boxRef?: Ref<HTMLDivElement>
  // One more button.
  children?: ReactNode
}) => {
  const [zoom, setZoom] = useState(0)
  return (
    <div
      className={`flex w-full flex-col gap-2 ${large ? 'min-h-0 flex-1' : ''}`}
      data-pdf={view.status}
    >
      {view.status === 'open' && (
        <div className="flex flex-wrap items-center gap-2">
          {children}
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
      <div
        ref={boxRef}
        role="region"
        aria-label={label}
        aria-busy={view.status === 'loading'}
        // Reached with the keyboard, so its pages can be scrolled.
        tabIndex={0}
        data-pdf-scroll
        className={`border-soft w-full space-y-3 overflow-auto rounded-md bg-surface-muted p-2 ${
          large ? 'min-h-0 flex-1' : 'h-[55vh] min-h-64'
        }`}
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
              words={view.words[i]}
              language={view.language}
            />
          ))
        )}
      </div>
    </div>
  )
}

// The same document over the whole app, at the page the reader was on.
const LargeReader = ({
  view,
  label,
  page,
  opener,
  onClose,
}: {
  view: Extract<View, { status: 'open' }>
  label: string
  page: number
  // Where the focus goes back to.
  opener: RefObject<HTMLButtonElement | null>
  onClose: (page: number) => void
}) => {
  const box = useRef<HTMLDivElement | null>(null)
  const close = () => onClose(box.current ? pageInSight(box.current) : page)
  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && close()}>
      <RadixDialog.Portal>
        <RadixDialog.Content
          aria-describedby={undefined}
          data-testid="pdf-large"
          data-own-escape
          className="fixed inset-0 z-[90] flex flex-col gap-2 bg-surface p-2 text-ink focus:outline-none sm:p-3"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (box.current) goToPage(box.current, page)
            // The arrows and Page Down move the document at once.
            box.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            opener.current?.focus({ preventScroll: true })
          }}
          // Events bubble through the portal: the flow below has a focus trap of its own.
          onKeyDown={(event) => event.stopPropagation()}
        >
          {/* The host may keep its own exit in the top right corner. */}
          <div className="flex items-center gap-3 pr-16">
            <RadixDialog.Close asChild>
              <Button variant="surface" size="sm" className="shrink-0">
                <Minimize2 size={16} strokeWidth={2.5} aria-hidden />
                {text.reduce}
              </Button>
            </RadixDialog.Close>
            <RadixDialog.Title className="min-w-0 truncate font-heading text-lg font-extrabold">
              {label}
            </RadixDialog.Title>
          </div>
          <Reader view={view} label={label} large boxRef={box} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

// A PDF drawn page by page in a box of its own, which scrolls and can be enlarged.
const PdfPages = ({ source, label, fallback }: PdfPagesProps) => {
  const [view, setView] = useState<View>({ status: 'loading' })
  // The page the large reader opens at; null while it is closed.
  const [largeAt, setLargeAt] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const enlarge = useRef<HTMLButtonElement>(null)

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
      const file = openPdf(data)
      close = file.close
      const document = await file.document
      const first = (await document.getPage(1)).getViewport({ scale: 1 })
      if (!live) return
      const ratio = first.width / first.height || A4
      const opened: Extract<View, { status: 'open' }> = {
        status: 'open',
        document,
        ratio,
        words: [],
        language: pdfLanguage(
          await document.getMetadata().then(
            ({ info }) => info,
            () => null
          )
        ),
      }
      if (!live) return
      setView(opened)
      // The drawing waits for the reader to come near; the words do not, as a screen reader
      // goes through the document without scrolling it.
      const words: Words[] = []
      for (let number = 1; live && number <= document.numPages; number++) {
        const page = await document.getPage(number).catch(() => null)
        words.push(page ? await wordsOf(page).catch(() => 'unread' as const) : 'unread')
        if (live) setView({ ...opened, words: [...words] })
      }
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
    <>
      <Reader view={view} label={label} boxRef={box}>
        <Button
          ref={enlarge}
          variant="secondary"
          size="sm"
          onClick={() => setLargeAt(box.current ? pageInSight(box.current) : 1)}
        >
          <Maximize2 size={16} strokeWidth={2.5} aria-hidden />
          {text.enlarge}
        </Button>
      </Reader>
      {view.status === 'open' && largeAt !== null && (
        <LargeReader
          view={view}
          label={label}
          page={largeAt}
          opener={enlarge}
          onClose={(page) => {
            setLargeAt(null)
            if (box.current) goToPage(box.current, page)
          }}
        />
      )}
    </>
  )
}

export default PdfPages
