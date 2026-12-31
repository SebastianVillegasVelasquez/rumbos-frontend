import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { es } from '../../i18n/es.ts'
import { IconButton } from './Button.tsx'
import { useMenu } from './menuContext.ts'

interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode
  label: string
  // What it does, for a screen reader and as a tooltip: the list itself stays short.
  hint?: string
  // Shown under the name, when the entry has to explain itself (why it cannot open).
  note?: string | null
}

// One entry of a menu: an icon and its name, all of it the button. Out of the way while an
// entry shows its panel.
export const MenuItem = ({ icon, label, hint, note, className = '', ...props }: MenuItemProps) => {
  const { panel } = useMenu()
  const hintId = useId()
  if (panel !== null) return null
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={hint || note ? hintId : undefined}
      title={hint}
      className={`menu-item ${className}`}
      {...props}
    >
      <span className="menu-item-icon">{icon}</span>
      <span className="min-w-0 flex-1">
        {label}
        {note && <span className="block text-sm font-semibold text-ink-soft">{note}</span>}
      </span>
      {props['aria-haspopup'] && (
        <ChevronRight size={18} strokeWidth={2.5} aria-hidden className="shrink-0" />
      )}
      <span id={hintId} role={note ? 'status' : undefined} className="sr-only">
        {note ?? hint}
      </span>
    </button>
  )
}

// An entry with something inside: its panel takes the place of the list, with the way back and
// the way out. The name of the entry is the title of the panel.
export const MenuPanel = ({
  id,
  title,
  children,
  ...item
}: Omit<MenuItemProps, 'id' | 'title'> & { id: string; title: string; children: ReactNode }) => {
  const { panel, openPanel, back, close } = useMenu()
  if (panel !== id)
    return (
      <MenuItem
        {...item}
        data-menu-item={id}
        aria-haspopup="dialog"
        onClick={() => openPanel(id)}
      />
    )
  return (
    <>
      <div className="flex items-center gap-1 border-b-2 border-ink/15 p-1.5">
        <IconButton variant="ghost" data-menu-back aria-label={es.hud.back} onClick={back}>
          <ChevronLeft size={22} strokeWidth={2.5} aria-hidden />
        </IconButton>
        <h2 className="min-w-0 flex-1 font-heading text-lg font-extrabold text-ink">{title}</h2>
        <IconButton variant="ghost" aria-label={es.hud.close} onClick={close}>
          <X size={22} strokeWidth={2.5} aria-hidden />
        </IconButton>
      </div>
      <div className="min-h-0 overflow-y-auto p-4">{children}</div>
    </>
  )
}
