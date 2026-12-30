import type { ClosingStatus } from '../../assessment/index.ts'
import type { StampOutcome } from './stamp.ts'

// The words of the passport stamp, kept apart from the drawing.

// Longest text that fits around the drawn stamp's ring.
const RING_LENGTH = 28

export const ringText = (text: string): string => {
  const upper = text.trim().toLocaleUpperCase('es-CO')
  return upper.length > RING_LENGTH ? `${upper.slice(0, RING_LENGTH - 1).trimEnd()}…` : upper
}

// When the student finished: the day Moodle marked the course complete or, until its cron does,
// the day the final exam was passed. Never today: null while there is neither.
export const completedAt = (
  courseCompletedAt: string | null,
  status: Pick<ClosingStatus, 'final'> | null | undefined
): string | null => {
  if (courseCompletedAt) return courseCompletedAt
  const best = status?.final?.item?.best
  return best?.passed ? best.finished_at : null
}

export const passportDate = (iso: string | null): string | null => {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return null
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
