export type ContinueAction =
  | { kind: 'continue'; label: string; onClick: () => void }
  | { kind: 'next-level'; onClick: () => void }
  | { kind: 'done' }
  | { kind: 'none' }
