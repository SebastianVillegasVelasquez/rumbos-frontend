import type { KeyboardEvent } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

// Tab goes round inside the dialog.
export const trapFocus = (event: KeyboardEvent, root: HTMLElement | null) => {
  if (event.key !== 'Tab') return
  const items = [...(root?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
  if (items.length === 0) return
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
