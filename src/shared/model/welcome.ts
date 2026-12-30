// Mirrors the backend's camelCase JSON (app/schemas in rumbos-backend).
import type { TrainerLevel } from './assessments.ts'

export type WelcomeShow = 'first_visit' | 'always'

export interface MapWelcome {
  enabled: boolean
  // At most 120 characters; the only placeholder allowed is {curso}.
  title: string | null
  // At most 300 characters.
  message: string | null
  video: { provider: 'youtube' | 'vimeo'; videoId: string } | null
  // Start the video when the viewer enters (default true). Null when the
  // welcome has steps: the contract wants it empty then (see appearanceWire.ts).
  playOnEnter: boolean | null
  show: WelcomeShow
  // The welcome flow (contract: steps 1..12). When present the four legacy
  // fields above must be null; the editor converts a legacy welcome on its
  // first save. Absent or null: the curtain of the legacy fields.
  steps?: WelcomeStep[] | null
}

export const WELCOME_LIMITS = { titleMax: 120, messageMax: 300 } as const

export type WelcomeStepType =
  | 'welcome'
  | 'video'
  | 'html'
  | 'pdf'
  | 'quiz'
  | 'assessment'
  | 'moodle_activity'
  | 'shared_module'
  | 'route'
  | 'stamp'

// "I have read it": a checkbox with its label. Null: no acknowledgement.
export interface StepAck {
  label: string
}

interface StepCommon {
  // ^[a-z0-9]{6,16}$, unique in the flow and stable: progress is keyed by it.
  key: string
  title: string
  mandatory: boolean
  // Raised by the editor to ask again of those who already completed the step.
  revision: number
}

export interface WelcomeMessageStep extends StepCommon {
  type: 'welcome'
  message: string | null
  buttonLabel: string | null
}

export interface WelcomeVideoStep extends StepCommon {
  type: 'video'
  video: { provider: 'youtube' | 'vimeo'; videoId: string }
  // Still on the wire (the backend schema keeps it) but no longer read: a video never
  // gates the step, so there is no way out to offer.
  allowFallback: boolean
  // Words that show up at a second of the video, to be taken. Absent: none.
  words?: VideoWord[] | null
  // A preference asked beside the video; never gates.
  question?: VideoQuestion | null
}

export interface VideoQuestion {
  prompt: string
  choices: string[]
}

export interface VideoWord {
  text: string
  atSeconds: number
}

export interface RouteStop {
  title: string
  // What this point of the way explains.
  text?: string | null
}

// Welcome flow only: how the student will go through the course, stop by stop.
export interface WelcomeRouteStep extends StepCommon {
  type: 'route'
  intro?: string | null
  stops: RouteStop[]
}

// Closing flow only: the passport stamp.
export interface WelcomeStampStep extends StepCommon {
  type: 'stamp'
  // Printed on the stamp above the outcome.
  label?: string | null
  // A PNG asset of the tenant to stamp instead of the drawn stamp, one per outcome. An outcome
  // without one is drawn by the app.
  passedAssetId?: string | null
  visitedAssetId?: string | null
}

export interface WelcomeHtmlStep extends StepCommon {
  type: 'html'
  html: string
  css: string | null
  ack: StepAck | null
  minSeconds: number
}

export interface WelcomePdfStep extends StepCommon {
  type: 'pdf'
  assetId: string
  ack: StepAck | null
  minSeconds: number
}

export interface WelcomeQuizStep extends StepCommon {
  type: 'quiz'
  // The Moodle course module of the quiz; null: not linked yet.
  cmid: number | null
  intro: string | null
  outcomeAbove: string | null
  outcomeBelow: string | null
}

// An activity of the Moodle course (a PDF resource, a page, a link) the student opens from the
// flow. `cmid` is the course-module id of THIS course: a duplicated or restored course gives its
// activities new ids, so an id the host cannot open reads as "activity not available". The
// backend does not check it exists and no address is ever stored: the plugin builds it.
export interface WelcomeMoodleActivityStep extends StepCommon {
  type: 'moodle_activity'
  cmid: number
}

// Welcome flow only: a SCORM that is the same in several courses ("Unidad 0 · Pilares
// transversales") and is done once per student. `cmid` is this course's copy; whether the student
// did it, here or in another course, is Moodle's word (see flow/sharedModule.ts).
export interface WelcomeSharedModuleStep extends StepCommon {
  type: 'shared_module'
  cmid: number
}

// The native check-in (contract v2, /trainer/assessments). It replaces the Moodle quiz
// step when the editor chooses it; the quiz step stays as the fallback.
export interface WelcomeAssessmentStep extends StepCommon {
  type: 'assessment'
  // The welcome flow only carries the check-in; the closing flow only the final exam.
  purpose: 'check_in' | 'final'
  // What the boarding pass reads; unset: the default words.
  passFrom?: string | null
  passTo?: string | null
  passBrand?: string | null
}

// The two guided flows built from the same steps and the same editor.
export type FlowKey = 'welcome' | 'closing'

// DRAFT, not in contracts/openapi.json: the closing flow the student sees on finishing
// the level. It has the welcome flow's shape (enabled + steps; the legacy fields stay
// null) so the player and the editor are shared. Never sent to the backend until the
// contract declares it (see serializeAppearance); when a student reaches it is said by
// GET /trainer/closing.
export interface MapClosing extends MapWelcome {
  farewell?: ClosingFarewell | null
}

// The last screen of the closing: it sends the student on to the next level. Everything is
// optional; the app has its own words for each level.
export interface ClosingFarewell {
  // The level this map ends; null: the map's training level.
  level?: TrainerLevel | null
  title?: string | null
  message?: string | null
  // The Moodle course of the next level; null: the site's own chain of levels says which.
  nextCourseId?: number | null
}

export type WelcomeStep =
  | WelcomeMessageStep
  | WelcomeVideoStep
  | WelcomeHtmlStep
  | WelcomePdfStep
  | WelcomeQuizStep
  | WelcomeAssessmentStep
  | WelcomeMoodleActivityStep
  | WelcomeSharedModuleStep
  | WelcomeRouteStep
  | WelcomeStampStep

export const FLOW_LIMITS = {
  stepsMax: 12,
  stepTitleMax: 120,
  htmlMaxBytes: 100 * 1024,
  cssMaxBytes: 50 * 1024,
  minSecondsMax: 600,
  quizMax: 3,
  keyPattern: /^[a-z0-9]{6,16}$/,
} as const

// Read-only on the map reads: the documents the steps use.
export interface WelcomeDocument {
  assetId: string
  url: string
  title: string
  pageCount: number
  bytes: number
  // False when the file can no longer be served.
  available: boolean
}
