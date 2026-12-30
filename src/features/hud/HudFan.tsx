import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { IconButton } from '../../components/ui/Button.tsx'
import { GAP } from '../../shared/hud/metrics.ts'
import { useTourControl } from '../../domains/tour/index.ts'

export interface FanApi {
  // Folds the group. By default the focus goes back to its button when it was inside the group.
  close: () => void
}

interface HudFanProps {
  // The id of the button that unfolds the group.
  id: string
  // The accessible name of that button and of the group of cards.
  label: string
  // The button's icon while the group is folded; an X replaces it while unfolded.
  icon: ReactNode
  // Which corner it hangs from: the cards unfold downwards from the top left and upwards
  // from the bottom right.
  corner: 'top-left' | 'bottom-right'
  // The room the cards may use: the group scrolls when they do not fit.
  panelWidth: number
  panelMaxHeight: number
  // Where the button sits (inset from the stage edges).
  style: CSSProperties
  // Marks the button for the 3D insets measurement.
  edge: 'left' | 'right'
  // Its name in the guided tour: the tour finds the button by it and unfolds the group.
  tour: 'menu' | 'tools'
  inert?: boolean
  children: (api: FanApi) => ReactNode
}

// One button per corner that unfolds a short list of cards (see FanCard). The cards stay
// mounted while folded (hidden and out of the tab order) so what lives in them, like the
// music, keeps running. A second press, Escape or a press outside folds it again. The
// outside press is only listened to, never stopped, so dragging or pinching the map still
// works with the group open.
export const HudFan = ({
  id,
  label,
  icon,
  corner,
  panelWidth,
  panelMaxHeight,
  style,
  edge,
  tour,
  inert,
  children,
}: HudFanProps) => {
  // What the user did; the guided tour may hold the group open on top of it while it explains it.
  const [pressedOpen, setOpen] = useState(false)
  const tourControl = useTourControl()
  const open = pressedOpen || tourControl.fan === tour
  const tourRunning = useRef(false)
  useEffect(() => {
    tourRunning.current = tourControl.running
  }, [tourControl.running])
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const fold = useCallback(() => setOpen(false), [])

  // Focus inside a group that just became inert would be lost: hand it to the button.
  const wasOpen = useRef(false)
  useEffect(() => {
    const folded = wasOpen.current && !open
    wasOpen.current = open
    if (!folded) return
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement
      if (active === document.body || panelRef.current?.contains(active)) buttonRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      // The tour has its own card: pressing it must not fold the group it is explaining.
      if (tourRunning.current) return
      if (!(target instanceof Element) || rootRef.current?.contains(target)) return
      // The music popover is drawn outside the group but belongs to it.
      if (target.closest('[data-radix-popper-content-wrapper]')) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  const onKeyDown = (event: KeyboardEvent) => {
    // Only the group's own elements: Escape inside the music popover closes that popover.
    if (event.key !== 'Escape' || !open) return
    if (!(event.target instanceof Node) || !rootRef.current?.contains(event.target)) return
    event.stopPropagation()
    setOpen(false)
    buttonRef.current?.focus()
  }

  const bottom = corner === 'bottom-right'
  const toggle = (
    <IconButton
      ref={buttonRef}
      id={id}
      data-tour={tour}
      variant="surface"
      className="hud-dimmable pointer-events-auto"
      aria-label={label}
      title={label}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={(event) => {
        const next = !open
        setOpen(next)
        // From the keyboard (no pointer), step into the cards.
        if (next && event.detail === 0)
          requestAnimationFrame(() =>
            panelRef.current
              ?.querySelector<HTMLElement>('button:not([disabled]):not([aria-disabled="true"])')
              ?.focus()
          )
      }}
    >
      {open ? <X size={18} strokeWidth={3} aria-hidden /> : icon}
    </IconButton>
  )
  const panel = (
    <div
      ref={panelRef}
      id={panelId}
      role="group"
      aria-label={label}
      className="hud-fan-panel pointer-events-auto absolute flex flex-col gap-2 overflow-y-auto"
      data-open={open}
      data-corner={corner}
      inert={!open}
      style={{
        width: panelWidth,
        maxHeight: panelMaxHeight,
        ...(bottom
          ? { right: 0, bottom: `calc(100% + ${GAP}px)` }
          : { left: 0, top: `calc(100% + ${GAP}px)` }),
      }}
    >
      {children({ close: fold })}
    </div>
  )

  return (
    <div
      ref={rootRef}
      data-hud-edge={edge}
      className={`pointer-events-none absolute h-11 w-11 ${open ? 'z-[60]' : 'z-20'}`}
      inert={inert}
      style={style}
      onKeyDown={onKeyDown}
    >
      {/* Document order is the visual order: the cards of the bottom corner sit above it. */}
      {bottom ? panel : null}
      {toggle}
      {bottom ? null : panel}
    </div>
  )
}

// One card of a group: the control itself and a one-line explanation of what it does.
export const FanCard = ({
  description,
  descriptionId,
  live = false,
  tour,
  children,
}: {
  description: string
  // Its name in the guided tour, which finds the card by it.
  tour?: string
  // The control points at it with aria-describedby.
  descriptionId?: string
  // The text changes to say why the control did not work: announce it.
  live?: boolean
  children: ReactNode
}) => (
  // The whole card presses its control: a small icon is a hard target, and the text reads as
  // part of the button. The keyboard goes to the control itself.
  <div
    data-tour={tour}
    className="hud-fan-card border-soft flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg bg-surface p-1.5 pr-3 shadow-sm"
    onClick={(event) => {
      const target = event.target as Element
      // Not a press on the control, nor one from a popover it opened elsewhere in the page.
      if (!event.currentTarget.contains(target) || target.closest('button, a, input')) return
      event.currentTarget.querySelector('button')?.click()
    }}
  >
    {children}
    <p
      id={descriptionId}
      role={live ? 'status' : undefined}
      className="min-w-0 text-sm font-semibold leading-snug text-ink"
    >
      {description}
    </p>
  </div>
)
