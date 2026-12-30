import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { MenuContext, type MenuApi } from '../../../components/ui/menuContext.ts'
import type { HudGroup, HudSurface } from '../application/useHudSurface.ts'

interface HudFanProps {
  // The id of the button that unfolds the group.
  id: string
  group: HudGroup
  surface: HudSurface
  // The accessible name of that button and of the list. It starts with the visible word.
  label: string
  shortLabel: string
  // A phone has no room for the word: the icon alone.
  iconOnly?: boolean
  // The button's icon while the group is folded; an X replaces it while unfolded.
  icon: ReactNode
  // The room it may use: the list, or a panel, scrolls when it does not fit.
  listWidth: number
  panelWidth: number
  maxHeight: number
  // Where the button sits (inset from the stage edges).
  style: CSSProperties
  // Where the surface sits from its button.
  surfaceStyle: CSSProperties
  inert?: boolean
  children: ReactNode
}

// One button per corner that unfolds a short list (see components/ui/MenuItem). An entry with a
// panel shows it in the place of the list, never over it. The entries stay mounted while folded
// (hidden and out of the tab order) so what lives in them, like the music, keeps running.
// Escape goes one step back; a second press or a press outside folds it. The outside press is
// only listened to, never stopped, so dragging or pinching the map still works.
export const HudFan = ({
  id,
  group,
  surface,
  label,
  shortLabel,
  iconOnly = false,
  icon,
  listWidth,
  panelWidth,
  maxHeight,
  style,
  surfaceStyle,
  inert,
  children,
}: HudFanProps) => {
  const open = surface.group === group
  const panel = open ? surface.panel : null
  const { close, back } = surface
  const surfaceId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Focus follows what is on show: into a panel, back to its entry, or to the button when the
  // group folds with the focus inside (it would be lost).
  const before = useRef({ open, panel })
  useEffect(() => {
    const was = before.current
    before.current = { open, panel }
    const list = surfaceRef.current
    if (open && panel !== null && was.panel !== panel)
      list?.querySelector<HTMLElement>('[data-menu-back]')?.focus()
    else if (open && panel === null && was.panel !== null)
      list?.querySelector<HTMLElement>(`[data-menu-item="${was.panel}"]`)?.focus()
    if (open || !was.open) return
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement
      if (active === document.body || list?.contains(active)) buttonRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open, panel])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && !rootRef.current?.contains(event.target)) close()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open, close])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return
    event.stopPropagation()
    if (panel !== null) {
      back()
      return
    }
    close()
    buttonRef.current?.focus()
  }

  const api: MenuApi = { panel, openPanel: surface.openPanel, back, close }
  const list = (
    <div
      ref={surfaceRef}
      id={surfaceId}
      role="group"
      aria-label={label}
      className="hud-fan-panel border-soft pointer-events-auto absolute flex flex-col rounded-lg bg-surface shadow-sm"
      data-open={open}
      data-panel={panel ?? undefined}
      inert={!open}
      style={{ width: panel === null ? listWidth : panelWidth, maxHeight, ...surfaceStyle }}
    >
      <MenuContext value={api}>{children}</MenuContext>
    </div>
  )
  // Document order is the visual order: the list of a bottom corner sits above its button.
  const above = 'bottom' in surfaceStyle

  return (
    <div
      ref={rootRef}
      data-hud-edge={group === 'menu' ? 'left' : 'right'}
      className={`hud-fan pointer-events-none absolute h-11 ${open ? 'z-[60]' : 'z-20'}`}
      inert={inert}
      style={style}
      onKeyDown={onKeyDown}
    >
      {above && list}
      <Button
        ref={buttonRef}
        id={id}
        data-tour={group}
        variant="surface"
        size="sm"
        dense
        className={`pointer-events-auto ${iconOnly ? 'w-11' : 'min-w-24'}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={surfaceId}
        onClick={(event) => {
          surface.toggle(group)
          // From the keyboard (no pointer), step into the list.
          if (!open && event.detail === 0)
            requestAnimationFrame(() =>
              surfaceRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus()
            )
        }}
      >
        {open ? <X size={20} strokeWidth={3} aria-hidden /> : icon}
        {!iconOnly && <span className="text-base">{shortLabel}</span>}
      </Button>
      {!above && list}
    </div>
  )
}
