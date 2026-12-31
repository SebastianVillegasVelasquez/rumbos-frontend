// A visit to a stop, from the tap on the map to the way back. The badge is never decided here:
// it is won only when the host's own state says the activity is complete.

export type VisitKind =
  // Reading about the stop, before anything opens.
  | 'entry'
  // The activity was asked for and its window is not open yet.
  | 'going'
  | 'inside'
  // Back on the map, waiting for the host to say whether it is complete.
  | 'saving'
  // The three ways it can end.
  | 'win'
  | 'half'
  | 'again'

export interface Visit {
  kind: VisitKind
  bubbleId: string
  // It was complete, or its badge already celebrated, before this visit.
  had: boolean
  // Moodle tracks its completion; otherwise there is no badge to win.
  tracked: boolean
}

export type VisitEvent =
  | { type: 'enter'; bubbleId: string; had: boolean; tracked: boolean }
  | { type: 'start' }
  | { type: 'overlay'; open: boolean }
  // The host says the activity is complete. `seen`: its badge was already celebrated.
  | { type: 'complete'; seen: boolean }
  // The host answered after the way back, and it is not complete.
  | { type: 'incomplete' }
  // The host never answered, or the activity never opened.
  | { type: 'gave-up' }
  // A badge won earlier that nobody has celebrated yet.
  | { type: 'pending'; bubbleId: string }
  | { type: 'close' }

export const nextVisit = (visit: Visit | null, event: VisitEvent): Visit | null => {
  if (!visit) {
    if (event.type === 'enter')
      return {
        kind: 'entry',
        bubbleId: event.bubbleId,
        had: event.had,
        tracked: event.tracked,
      }
    if (event.type === 'pending')
      return { kind: 'win', bubbleId: event.bubbleId, had: false, tracked: true }
    return null
  }
  const { kind } = visit
  switch (event.type) {
    case 'start':
      return kind === 'entry' || kind === 'half' ? { ...visit, kind: 'going' } : visit
    case 'overlay':
      if (event.open) return kind === 'going' ? { ...visit, kind: 'inside' } : visit
      if (kind !== 'inside') return visit
      return visit.tracked ? { ...visit, kind: 'saving' } : null
    case 'complete':
      if (kind !== 'saving' && kind !== 'half') return visit
      return { ...visit, kind: visit.had || event.seen ? 'again' : 'win' }
    case 'incomplete':
      return kind === 'saving' ? { ...visit, kind: 'half' } : visit
    case 'gave-up':
      return kind === 'saving' || kind === 'going' ? null : visit
    case 'close':
      return null
    default:
      return visit
  }
}
