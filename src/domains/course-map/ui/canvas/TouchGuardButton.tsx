import { Hand, X } from 'lucide-react'
import { es } from '../../../../i18n/es.ts'

// Embedded on a touch screen: hands the map over to the finger, and back to the page.
export const TouchGuardButton = ({
  isMapGrabbed,
  onToggle,
  compactGuard,
}: {
  isMapGrabbed: boolean
  onToggle: () => void
  compactGuard: boolean
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={isMapGrabbed}
    title={es.embed.moveMapHint}
    className="hud-dimmable border-strong absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink shadow-md"
  >
    {isMapGrabbed ? (
      <X size={16} strokeWidth={2.5} aria-hidden />
    ) : (
      <Hand size={16} strokeWidth={2.5} aria-hidden />
    )}
    <span className={compactGuard ? 'sr-only' : undefined}>
      {isMapGrabbed ? es.embed.leaveMap : es.embed.moveMap}
    </span>
  </button>
)
