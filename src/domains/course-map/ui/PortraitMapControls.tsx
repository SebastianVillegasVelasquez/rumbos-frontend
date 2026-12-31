import { useState } from 'react'
import { LocateFixed, Scan, Smartphone, X } from 'lucide-react'
import { es } from '../../../i18n/es.ts'

const HINT_KEY = 'rumbos:rotate-hint'

// Storage may be blocked inside an embedded frame; the hint then returns next visit.
const hintWasDismissed = () => {
  try {
    return localStorage.getItem(HINT_KEY) === 'dismissed'
  } catch {
    return false
  }
}

interface PortraitMapControlsProps {
  showsWholeMap: boolean
  onToggle: () => void
}

// Phones held upright: a way to see the whole map and a one-time, never blocking,
// suggestion to turn the phone, clear of the zoom on the right (WCAG 2.1 1.3.4: no orientation is required).
export const PortraitMapControls = ({ showsWholeMap, onToggle }: PortraitMapControlsProps) => {
  const [hint, setHint] = useState(() => !hintWasDismissed())
  const dismiss = () => {
    setHint(false)
    try {
      localStorage.setItem(HINT_KEY, 'dismissed')
    } catch {
      // Nothing to remember it in.
    }
  }
  const label = showsWholeMap ? es.canvas.nextStop : es.canvas.wholeMap
  const Icon = showsWholeMap ? LocateFixed : Scan

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        className="border-strong absolute right-2 top-16 z-10 inline-flex size-11 items-center justify-center rounded-md bg-surface text-ink shadow-md"
      >
        <Icon size={20} aria-hidden />
      </button>
      {hint && (
        <div
          role="status"
          className="border-strong absolute bottom-36 left-2 right-16 z-10 mx-auto flex max-w-sm items-center gap-2 rounded-md bg-surface py-1 pl-3 pr-1 text-sm font-semibold text-ink shadow-md"
        >
          <Smartphone size={20} className="shrink-0 rotate-90" aria-hidden />
          <span className="flex-1">{es.canvas.rotateHint}</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label={es.canvas.dismissHint}
            className="inline-flex size-11 shrink-0 items-center justify-center"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
    </>
  )
}
