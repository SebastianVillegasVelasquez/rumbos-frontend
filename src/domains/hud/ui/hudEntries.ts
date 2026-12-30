export const TRAINER_BUTTON_ID = 'hud-trainer-button'
export const TUTOR_BUTTON_ID = 'hud-tutor-button'
export const BRUJULA_BUTTON_ID = 'hud-brujula-button'
export const CLOSING_BUTTON_ID = 'hud-closing-button'
export const FAREWELL_BUTTON_ID = 'hud-farewell-button'
export const SUITCASE_BUTTON_ID = 'hud-suitcase-button'

// "Cierre": the editor's way to look at the closing flow from the student view. A student never
// gets it: the journey brings them to the closing (assessment/closingResume.ts).
export interface ClosingEntry {
  onOpen: () => void
}

// "Fin del nivel": the last screen of the closing, with the way to the next level. Only once the
// student finished the closing and passed.
export interface FarewellEntry {
  onOpen: () => void
}

// "Mi maleta": the keepsakes a student put in the closing suitcase, kept on the server, so a
// student who comes back to the map can open it. Only offered once there is something in it.
export interface SuitcaseEntry {
  count: number
  // Everything the closing gives.
  total: number
  onOpen: () => void
}

// "Tutor virtual": shown only when the host announced it can open the tutor (never a
// dead button). An editor previewing the student view on a host without it sees a
// quiet note instead.
export type TutorEntry = { kind: 'ready'; onOpen: () => void } | { kind: 'not-enabled' }

// "Brújula": the site's course assistant. Shown only when the host announced that it is on the
// page and can open its panel (contract v5.14); never a dead button.
export interface BrujulaEntry {
  onOpen: () => void
}

// "Entrenar": absent when the map has no trainer. Its state comes from the catalog
// (see trainer/availability.ts) and is never only implied: a button that cannot open
// says why in visible text (a UI convention, not a lock; editors are never blocked
// by the welcome flow).
export interface TrainerEntry {
  onOpen: () => void
  // `ready` and `error` open the stage (the error screen retries); the others cannot.
  mode: 'ready' | 'loading' | 'disabled' | 'error'
  // The words that go with the state; null when there is nothing to say.
  note: string | null
  // Editors keep the note on screen; students see it when they press the button.
  persistentNote: boolean
}
