export type ContinueAction =
  | { kind: 'continue'; label: string; onClick: () => void }
  | { kind: 'next-level'; onClick: () => void }
  // With onClick, it opens the end of the level.
  | { kind: 'done'; onClick: (() => void) | null }
  | { kind: 'none' }
