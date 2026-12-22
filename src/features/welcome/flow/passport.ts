import type { StampOutcome } from './stamp.ts'

// The words of the passport stamp, kept apart from the drawing.

// Longest text that fits around the drawn stamp's ring.
const RING_LENGTH = 28

export const ringText = (text: string): string => {
  const upper = text.trim().toLocaleUpperCase('es-CO')
  return upper.length > RING_LENGTH ? `${upper.slice(0, RING_LENGTH - 1).trimEnd()}…` : upper
}

// The day Moodle marked the course complete, never today: a dash while there is none.
export const passportDate = (iso: string | null): string => {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
      .formatToParts(date)
      .map((part) => [part.type, part.value.replace('.', '')])
  )
  return `${parts.day} ${parts.month} ${parts.year}`
}

export const passportMessage = (
  outcome: StampOutcome,
  course: string,
  level: string | null | undefined
): string => {
  const route = [course, level].filter(Boolean).join(' · ')
  return outcome === 'passed'
    ? `¡Sello obtenido! Completaste ${route}.`
    : `Sello de visita. Recorriste ${route}.`
}
