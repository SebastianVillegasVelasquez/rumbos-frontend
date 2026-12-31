// The postMessage protocol between the Moodle plugin (host page) and this app
// (the iframe). Contract v5 to v5.8, always `v: 1`. Everything crossing the boundary
// is untrusted: incoming messages are parsed by hand-written guards that
// either return a clean, size-bounded value or null (ignore the message).
// Host-provided text is plain text: it is only ever rendered as a React text
// node, never as HTML.

export const EMBED_PROTOCOL_VERSION = 1

// ---- Limits -----------------------------------------------------------------

export const MAX_ASSERTION_LENGTH = 8_192
const MAX_SECTIONS = 500
const MAX_ACTIVITIES = 3_000
const MAX_UNAVAILABLE = 3_000
const MAX_NAME_LENGTH = 400
const MAX_INFO_LENGTH = 1_500
const MAX_SHORT_LENGTH = 64

// ---- Course state ----------------------------------------------------------------

export type HostAvailability = 'available' | 'restricted' | 'hidden'

export type HostCompletion = 'none' | 'incomplete' | 'complete' | 'failed'

export interface HostSection {
  id: number
  number: number
  name: string
}

export interface HostActivity {
  cmid: number
  name: string
  modname: string
  sectionId: number
  availability: HostAvailability
  // Plain text.
  availabilityInfo: string | null
  completion: HostCompletion
  // Contract v5.17: the user completed the same shared activity in another course. Absent
  // otherwise, and always from a host that predates it.
  completedElsewhere?: true
  // Contract v5.19: the user has been in it and has not completed it. Absent otherwise, and
  // always from a host that predates it.
  started?: true
}

// The contract also carries a `url` per activity. It is deliberately dropped
// while parsing: the app never opens or passes URLs, opening an activity sends
// its cmid and the host looks the URL up in its own state.
export interface CourseState {
  schemaVersion: 1
  courseId: number
  generatedAt: string
  sections: HostSection[]
  activities: HostActivity[]
  // Activities that exist but this user cannot see at all.
  unavailableCmids: number[]
  // Contract v5.4: whether completion tracking is enabled for the course.
  // Absent means the host predates v5.4: unknown, never "false". It is also
  // how the app knows the host speaks v5.4 (and so understands
  // open-activity-settings).
  courseCompletionEnabled?: boolean
}

// ---- Messages ---------------------------------------------------------------------

export type HostMode = 'student' | 'editor'

// Contract v5.10, additive (v5.11 adds two): what the host can do for the app. Absent from a
// host that predates it, and each flag reads false unless it is exactly `true`, so a newer
// value this app does not understand never turns anything on.
export interface HostCapabilities {
  // The host can open the virtual tutor (a page only the host's origin may frame).
  tutor: boolean
  // Contract v5.11, announced only to users who may edit the map: the host can list the
  // course's activities for the step picker.
  activities: boolean
  // Contract v5.11, announced to everyone: the host can open a course activity in its overlay.
  activity: boolean
  // Contract v5.14: the Brújula assistant is on the page and the host can open its panel.
  brujula: boolean
  // Contract v5.14: the host remembers, for the user, which guided tour they finished.
  tour: boolean
  // Contract v5.15: the host can hand over the file of a resource (a PDF, audio, an image) so the
  // closing flow shows it inside its own sheet instead of opening the overlay.
  embed: boolean
  // Contract v5.18: the host knows the course of the next level and can go there.
  nextLevel: boolean
}

// Contract v5.14: what the host remembers for the user. `mapTour` is the highest version of the
// guided tour they finished or skipped; 0 when never or when the host does not say.
export interface HostPreferences {
  mapTour: number
}

export const NO_PREFERENCES: HostPreferences = { mapTour: 0 }

export const parsePreferences = (value: unknown): HostPreferences =>
  isRecord(value) &&
  typeof value.mapTour === 'number' &&
  Number.isSafeInteger(value.mapTour) &&
  value.mapTour >= 0 &&
  value.mapTour <= 99
    ? { mapTour: value.mapTour }
    : NO_PREFERENCES

export const NO_CAPABILITIES: HostCapabilities = {
  tutor: false,
  activities: false,
  activity: false,
  brujula: false,
  tour: false,
  embed: false,
  nextLevel: false,
}

export const parseCapabilities = (value: unknown): HostCapabilities =>
  isRecord(value)
    ? {
        tutor: value.tutor === true,
        activities: value.activities === true,
        activity: value.activity === true,
        brujula: value.brujula === true,
        tour: value.tour === true,
        embed: value.embed === true,
        nextLevel: value.nextLevel === true,
      }
    : NO_CAPABILITIES

export interface HostInitMessage {
  type: 'rumbos:host-init'
  v: 1
  mode: HostMode
  locale: string
  courseId: number
  // Contract v5.6: the course's name as plain text (at most 200 characters), or
  // null from a host that predates it. Untrusted: only ever rendered as text.
  courseName: string | null
  // Contract v5.16: what the passport stamp prints, or null when unknown. Personal
  // data: only ever shown, never stored or sent to the backend.
  userName: string | null
  courseCompletedAt: string | null
  // Contract v5.10: see HostCapabilities.
  capabilities: HostCapabilities
  // Contract v5.14: see HostPreferences.
  preferences: HostPreferences
  // Opaque to the app: handed to the backend untouched, never logged.
  assertion: string
  state: CourseState
}

export interface HostStateMessage {
  type: 'rumbos:host-state'
  v: 1
  state: CourseState
}

export interface HostLaunchMessage {
  type: 'rumbos:host-launch'
  v: 1
  assertion: string
}

export interface HostFullscreenMessage {
  type: 'rumbos:host-fullscreen'
  v: 1
  on: boolean
}

// Contract v5.10: the host closed the tutor it opened; the app returns focus to its
// button. Carries nothing else.
export interface HostTutorClosedMessage {
  type: 'rumbos:host-tutor-closed'
  v: 1
}

// Contract v5.14: the host minimized the Brújula panel it opened; the app returns focus to its
// button. Carries nothing else.
export interface HostBrujulaClosedMessage {
  type: 'rumbos:host-brujula-closed'
  v: 1
}

// Contract v5.3: the host opened or closed an overlay (an activity popup) above
// the app. After it closes the host sends a fresh host-state.
export interface HostOverlayMessage {
  type: 'rumbos:host-overlay'
  v: 1
  open: boolean
}

// Contract v5.7, editor mode only: aggregate completion counts for the course,
// computed by Moodle. Exactly one of `stats` and `error` is set. The numbers
// are never sent to the backend or stored (see domains/heatmap).
export type HostStatsError = 'capability' | 'unavailable'

export interface HostStatsActivity {
  cmid: number
  completionTracked: boolean
  complete: number
  failed: number
}

export interface HostStatsGroup {
  id: number
  name: string
}

export interface CourseStats {
  schemaVersion: 1
  generatedAt: string
  courseId: number
  groupId: number
  groups: HostStatsGroup[]
  // Students counted for the selected group.
  tracked: number
  minCohort: number
  // Too few students to show counts: `activities` is then empty by construction.
  suppressed: boolean
  activities: HostStatsActivity[]
}

export interface HostStatsMessage {
  type: 'rumbos:host-stats'
  v: 1
  stats: CourseStats | null
  error: HostStatsError | null
}

// Contract v5.8: the progress of the viewer through the welcome flow of a map,
// kept by Moodle. The app never sends progress anywhere else.
export type FlowMethod = 'completed' | 'fallback' | 'unavailable'

export interface FlowProgressItem {
  stepKey: string
  revision: number
  method: FlowMethod
  // ISO-8601 UTC.
  completedAt: string
}

export type FlowProgressError = 'readonly' | 'unavailable'

export type HostFlowProgressMessage = {
  type: 'rumbos:host-flow-progress'
  v: 1
  mapId: string
} & (
  | {
      items: FlowProgressItem[]
      // False: Moodle does not keep it (a guest, a preview): memory only.
      persistent: boolean
      config: { quizThreshold: number }
      error?: undefined
    }
  | { error: FlowProgressError; items?: undefined }
)

// What Moodle says about the attempts of the viewer at a quiz. A hidden grade
// arrives as percent null and passedThreshold null: a neutral result.
export interface QuizResult {
  attempts: number
  finishedAttempts: number
  inProgress: boolean
  percent: number | null
  pendingGrading: boolean
  passedThreshold: boolean | null
  // Contract v5.9, additive: a plugin that predates it sends none of these three,
  // and the app then decides from the counts above. `previewAttempts` are the
  // attempts of a non-student role (a teacher's preview), which never count.
  previewAttempts?: number
  canAttempt?: boolean
  reason?: QuizReason
}

export const QUIZ_REASONS = [
  'ok',
  'no_attempts',
  'in_progress',
  'preview_only',
  'cannot_attempt',
  'not_graded_yet',
] as const
export type QuizReason = (typeof QUIZ_REASONS)[number]

export type QuizResultError = 'not_found' | 'unavailable' | 'capability'

export type HostQuizResultMessage = {
  type: 'rumbos:host-quiz-result'
  v: 1
  cmid: number
} & ({ result: QuizResult; error?: undefined } | { error: QuizResultError; result?: undefined })

// Contract v5.11: the course activities a flow step may show, for a map editor. Exactly one of
// `items` and `error` is set. `name` is the activity's own name: untrusted plain text, never
// markup. `visible: false` means hidden from students, so the editor sees a step would fail.
export interface HostActivityItem {
  cmid: number
  name: string
  modname: string
  visible: boolean
}

export type HostActivitiesError = 'capability' | 'unavailable'

export type HostActivitiesMessage = { type: 'rumbos:host-activities'; v: 1 } & (
  | { items: HostActivityItem[]; error?: undefined }
  | { items?: undefined; error: HostActivitiesError }
)

// Why the host could not open an activity (contract v5.11). `not_found` also answers an id
// that does not exist, so ids cannot be probed.
export type ActivityOpenReason = 'not_found' | 'forbidden' | 'unsupported'

export interface HostActivityOpenedMessage {
  type: 'rumbos:host-activity-opened'
  v: 1
  cmid: number
}

export interface HostActivityOpenFailedMessage {
  type: 'rumbos:host-activity-open-failed'
  v: 1
  cmid: number
  reason: ActivityOpenReason
}

// Whoever closed the overlay (button, Escape, the page): the student has seen the activity.
export interface HostActivityClosedMessage {
  type: 'rumbos:host-activity-closed'
  v: 1
  cmid: number
}

// Contract v5.15: the file of a resource, handed over by the host as bytes (never an address). Why it
// could not be: `too_large` and `unsupported` are the host's own limits; the app then falls back to
// the overlay.
export type ActivityEmbedReason =
  'not_found' | 'forbidden' | 'unsupported' | 'too_large' | 'unavailable'

export const EMBED_FILE_TYPES = [
  'application/pdf',
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/wav',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
] as const
export type EmbedFileType = (typeof EMBED_FILE_TYPES)[number]

// The most bytes of a file the app takes (the host's own limit, checked again here).
export const MAX_EMBED_BYTES = 64 * 1024 * 1024

export interface HostActivityEmbeddedMessage {
  type: 'rumbos:host-activity-embedded'
  v: 1
  cmid: number
  fileType: EmbedFileType
  // The file's own name, plain text: only ever rendered as a text node or a download name.
  name: string
  data: ArrayBuffer
}

export interface HostActivityEmbedFailedMessage {
  type: 'rumbos:host-activity-embed-failed'
  v: 1
  cmid: number
  reason: ActivityEmbedReason
}

// The host page's own accessibility menu (text size, high contrast), mirrored here.
export type HostDisplayPrefsMessage = {
  type: 'rumbos:host-display-prefs'
  v: 1
  fontScale: number
  contrast: boolean
  // The host keeps the site's own bar in sight in fullscreen (plugin 0.9.16): the app draws none.
  hostBar?: true
}

// Contract v5.18: whether the user can go on to the next level, and its name. `courseId` is the one
// the app asked with (null: the site's chain of levels). No address and no reason ever travel.
export interface HostNextLevelMessage {
  type: 'rumbos:host-next-level'
  v: 1
  courseId: number | null
  available: boolean
  name: string
}

export type HostMessage =
  | HostNextLevelMessage
  | HostDisplayPrefsMessage
  | HostFlowProgressMessage
  | HostQuizResultMessage
  | HostStatsMessage
  | HostInitMessage
  | HostStateMessage
  | HostLaunchMessage
  | HostFullscreenMessage
  | HostOverlayMessage
  | HostTutorClosedMessage
  | HostBrujulaClosedMessage
  | HostActivitiesMessage
  | HostActivityOpenedMessage
  | HostActivityOpenFailedMessage
  | HostActivityClosedMessage
  | HostActivityEmbeddedMessage
  | HostActivityEmbedFailedMessage

// Why the app gave up. The plugin uses it to fall back to the standard course
// content, so a student is never left on a dead page.
export type EmbedErrorCode =
  | 'not_embedded'
  | 'invalid_host'
  | 'handshake_timeout'
  | 'launch_invalid'
  | 'tenant_disabled'
  | 'origin_mismatch'
  | 'course_mismatch'
  | 'backend_unreachable'
  | 'session_expired'

// The only codes the plugin understands on the wire (contract v5.1). The
// internal EmbedErrorCode set is finer-grained and drives the in-app messages;
// toWireErrorCode is the single place that maps one onto the other.
export type WireErrorCode =
  'launch_failed' | 'token_refresh_failed' | 'app_crashed' | 'protocol_unsupported'

export type ReportedErrorCode = EmbedErrorCode | WireErrorCode

export const MAX_ERROR_DETAIL_LENGTH = 200

const WIRE_ERROR_CODES: readonly string[] = [
  'launch_failed',
  'token_refresh_failed',
  'app_crashed',
  'protocol_unsupported',
]

// not_embedded, invalid_host, handshake_timeout, launch_invalid, tenant_disabled,
// origin_mismatch, course_mismatch, backend_unreachable -> launch_failed
// session_expired                                        -> token_refresh_failed
// the four wire codes                                    -> themselves
// anything else (unknown)                                -> launch_failed
export const toWireErrorCode = (code: string): WireErrorCode => {
  if (WIRE_ERROR_CODES.includes(code)) return code as WireErrorCode
  if (code === 'session_expired') return 'token_refresh_failed'
  return 'launch_failed'
}

export type AppMessage =
  // Presses one of the host's accessibility buttons, for when fullscreen hides them.
  | { type: 'rumbos:set-display-prefs'; v: 1; action: 'font-up' | 'font-down' | 'contrast' }
  | { type: 'rumbos:embed-ready'; v: 1 }
  | { type: 'rumbos:request-state'; v: 1 }
  | { type: 'rumbos:request-launch'; v: 1 }
  | { type: 'rumbos:open-activity'; v: 1; cmid: number }
  // Contract v5.4, editor mode only: the host validates the capability and
  // that the cmid is in its last state, then opens the activity's settings
  // page in a new tab. The app never supplies a URL.
  | { type: 'rumbos:open-activity-settings'; v: 1; cmid: number }
  | { type: 'rumbos:request-fullscreen'; v: 1; on: boolean }
  // Contract v5.10: ask the host to open the virtual tutor. No URL, no payload: the
  // host owns what it opens, and the app never chooses it.
  | { type: 'rumbos:tutor-open'; v: 1 }
  // Contract v5.14: ask the host to open the Brújula panel (capabilities.brujula). No payload.
  | { type: 'rumbos:brujula-open'; v: 1 }
  // Contract v5.14: the user finished or skipped this version of the guided tour (1 to 99); the
  // host remembers it for them (capabilities.tour). It never answers.
  | { type: 'rumbos:tour-done'; v: 1; version: number }
  // Contract v5.11: ask for the course's activities (a map editor, with capabilities.activities).
  | { type: 'rumbos:request-activities'; v: 1 }
  // Contract v5.11: open one course activity in the host's overlay (capabilities.activity). Only
  // the cmid travels: the host validates it and builds the address itself, never the app.
  | { type: 'rumbos:activity-open'; v: 1; cmid: number }
  // Contract v5.15: ask for the bytes of a resource's file to show inside the app's own page
  // (capabilities.embed); and tell the host the student closed that sheet, which it turns into
  // host-activity-closed. Only the cmid travels, as for activity-open.
  | { type: 'rumbos:activity-embed'; v: 1; cmid: number }
  | { type: 'rumbos:activity-embed-done'; v: 1; cmid: number }
  | { type: 'rumbos:error'; v: 1; code: ReportedErrorCode; detail?: string }
  // Contract v5.5: the student has nothing to see, so the host falls back to
  // the standard course content.
  | { type: 'rumbos:no-content'; v: 1; reason: NoContentReason }
  // Contract v5.5: width / height the host may size the area to.
  | { type: 'rumbos:preferred-size'; v: 1; aspectRatio: number }
  // Contract v5.7, editor mode only: ask for the course's completion counts,
  // for one group when `groupId` is given.
  | { type: 'rumbos:request-stats'; v: 1; groupId?: number }
  // Contract v5.8, the welcome flow. request-flow-progress and flow-step-done
  // are answered with a host-flow-progress; flow-reset is editor mode only and
  // resets the own progress of the current user on that map.
  | { type: 'rumbos:request-flow-progress'; v: 1; mapId: string }
  | {
      type: 'rumbos:flow-step-done'
      v: 1
      mapId: string
      stepKey: string
      revision: number
      method: FlowMethod
    }
  | { type: 'rumbos:request-quiz-result'; v: 1; cmid: number }
  | { type: 'rumbos:flow-reset'; v: 1; mapId: string }
  // Contract v5.18: ask whether the user can enter the next level, and go there. A course id or
  // null, never an address: the host builds it.
  | { type: 'rumbos:request-next-level'; v: 1; courseId: number | null }
  | { type: 'rumbos:open-next-level'; v: 1; courseId: number | null }

export type NoContentReason = 'no_saved_map' | 'empty_map'

export const MIN_ASPECT_RATIO = 0.5
export const MAX_ASPECT_RATIO = 4

export const clampAspectRatio = (ratio: number): number | null =>
  Number.isFinite(ratio) && ratio > 0
    ? Math.min(MAX_ASPECT_RATIO, Math.max(MIN_ASPECT_RATIO, ratio))
    : null

// What actually crosses the boundary: error codes are mapped to the wire set
// and the detail is cut to plain text of at most 200 characters.
export const toWireMessage = (message: AppMessage): unknown => {
  // The flow messages carry ids only, never anything typed by the viewer; a
  // value that does not fit the contract is not sent.
  if (message.type === 'rumbos:request-flow-progress' || message.type === 'rumbos:flow-reset')
    return isMapId(message.mapId) ? message : null
  if (message.type === 'rumbos:flow-step-done')
    return isMapId(message.mapId) &&
      isStepKey(message.stepKey) &&
      isRevision(message.revision) &&
      FLOW_METHODS.includes(message.method)
      ? message
      : null
  if (message.type === 'rumbos:request-next-level' || message.type === 'rumbos:open-next-level')
    return message.courseId === null || isPositiveId(message.courseId) ? message : null
  if (message.type === 'rumbos:request-quiz-result')
    return isPositiveId(message.cmid) ? message : null
  if (message.type === 'rumbos:request-stats') {
    return message.groupId !== undefined && isId(message.groupId)
      ? message
      : { type: message.type, v: 1 }
  }
  // Never anything but the type: the host owns what it opens.
  if (message.type === 'rumbos:tutor-open') return { type: message.type, v: 1 }
  if (message.type === 'rumbos:brujula-open') return { type: message.type, v: 1 }
  if (message.type === 'rumbos:tour-done')
    return typeof message.version === 'number' &&
      Number.isSafeInteger(message.version) &&
      message.version >= 1 &&
      message.version <= 99
      ? { type: message.type, v: 1, version: message.version }
      : null
  if (message.type === 'rumbos:request-activities') return { type: message.type, v: 1 }
  // The cmid and nothing else, whatever the object carried: no address crosses.
  if (message.type === 'rumbos:activity-open')
    return isPositiveId(message.cmid) ? { type: message.type, v: 1, cmid: message.cmid } : null
  if (message.type === 'rumbos:activity-embed' || message.type === 'rumbos:activity-embed-done')
    return isPositiveId(message.cmid) ? { type: message.type, v: 1, cmid: message.cmid } : null
  if (message.type === 'rumbos:preferred-size') {
    const aspectRatio = clampAspectRatio(message.aspectRatio)
    return aspectRatio === null ? null : { ...message, aspectRatio }
  }
  if (message.type !== 'rumbos:error') return message
  const wire: { type: 'rumbos:error'; v: 1; code: WireErrorCode; detail?: string } = {
    type: 'rumbos:error',
    v: 1,
    code: toWireErrorCode(message.code),
  }
  const detail = cleanText(message.detail, MAX_ERROR_DETAIL_LENGTH)
  if (detail) wire.detail = detail
  return wire
}

// ---- Guards -------------------------------------------------------------------------

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const isPositiveId = (value: unknown): value is number => isId(value) && value > 0

// Limits of the plugin (v5.8): step keys [A-Za-z0-9_-]{1,16}, revisions
// 0..1000000. A map id is an opaque id of the backend.
const isMapId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
const isStepKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,16}$/.test(value)
const isRevision = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1_000_000
const FLOW_METHODS: readonly string[] = ['completed', 'fallback', 'unavailable']
// 2026-01-31T12:00:00Z or with fractional seconds; UTC only.
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/
const MAX_FLOW_ITEMS = 100
const MAX_QUIZ_COUNT = 100_000

// Drops control characters (keeps tab and newline) and caps the length, so a
// hostile or buggy host cannot flood the UI. The result is still just text.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/g

export const cleanText = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null
  // Slice first so a huge string never goes through the regex.
  const cleaned = value.slice(0, max * 2).replace(CONTROL_CHARS, '')
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned
}

const AVAILABILITIES: readonly string[] = ['available', 'restricted', 'hidden']
const COMPLETIONS: readonly string[] = ['none', 'incomplete', 'complete', 'failed']

const parseSection = (value: unknown): HostSection | null => {
  if (!isRecord(value) || !isId(value.id) || !isId(value.number)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  return name === null ? null : { id: value.id, number: value.number, name }
}

const parseActivity = (value: unknown): HostActivity | null => {
  if (!isRecord(value) || !isPositiveId(value.cmid) || !isId(value.sectionId)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  const modname = cleanText(value.modname, MAX_SHORT_LENGTH)
  if (name === null || modname === null) return null
  if (typeof value.availability !== 'string' || !AVAILABILITIES.includes(value.availability))
    return null
  if (typeof value.completion !== 'string' || !COMPLETIONS.includes(value.completion)) return null
  if (value.url !== null && value.url !== undefined && typeof value.url !== 'string') return null
  if (
    value.availabilityInfo !== null &&
    value.availabilityInfo !== undefined &&
    typeof value.availabilityInfo !== 'string'
  )
    return null
  const info =
    typeof value.availabilityInfo === 'string'
      ? cleanText(value.availabilityInfo, MAX_INFO_LENGTH)
      : null
  return {
    cmid: value.cmid,
    name,
    modname,
    sectionId: value.sectionId,
    availability: value.availability as HostAvailability,
    availabilityInfo: info,
    completion: value.completion as HostCompletion,
    ...(value.completedElsewhere === true && { completedElsewhere: true }),
    ...(value.started === true && { started: true }),
  }
}

const parseList = <T>(
  value: unknown,
  max: number,
  parseItem: (item: unknown) => T | null
): T[] | null => {
  if (!Array.isArray(value) || value.length > max) return null
  const items: T[] = []
  for (const raw of value) {
    const item = parseItem(raw)
    if (item === null) return null
    items.push(item)
  }
  return items
}

// A malformed entry rejects the whole state: applying half of it could show a
// student a wrong lock or completion.
export const parseCourseState = (value: unknown): CourseState | null => {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isPositiveId(value.courseId)) return null
  const generatedAt = cleanText(value.generatedAt, MAX_SHORT_LENGTH)
  const sections = parseList(value.sections, MAX_SECTIONS, parseSection)
  const activities = parseList(value.activities, MAX_ACTIVITIES, parseActivity)
  const unavailable = parseList(value.unavailableCmids, MAX_UNAVAILABLE, (item) =>
    isPositiveId(item) ? item : null
  )
  if (generatedAt === null || !sections || !activities || !unavailable) return null

  const seen = new Set<number>()
  const unique = activities.filter((activity) => {
    if (seen.has(activity.cmid)) return false
    seen.add(activity.cmid)
    return true
  })
  const parsed: CourseState = {
    schemaVersion: 1,
    courseId: value.courseId,
    generatedAt,
    sections,
    activities: unique,
    unavailableCmids: unavailable,
  }
  // Optional and tolerant: anything but a boolean is "unknown", not a reason to
  // drop the whole state.
  if (typeof value.courseCompletionEnabled === 'boolean')
    parsed.courseCompletionEnabled = value.courseCompletionEnabled
  return parsed
}

const MAX_STATS_ACTIVITIES = 3_000
const MAX_STATS_GROUPS = 200

const parseStatsGroup = (value: unknown): HostStatsGroup | null => {
  if (!isRecord(value) || !isId(value.id)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  return name === null ? null : { id: value.id, name }
}

const parseStatsActivity = (value: unknown, tracked: number): HostStatsActivity | null => {
  if (!isRecord(value) || !isPositiveId(value.cmid)) return null
  if (typeof value.completionTracked !== 'boolean') return null
  if (!isId(value.complete) || !isId(value.failed)) return null
  // More completions than students is a host bug; a percentage over 100 would
  // be shown as fact.
  if (value.complete > tracked || value.failed > tracked) return null
  return {
    cmid: value.cmid,
    completionTracked: value.completionTracked,
    complete: value.complete,
    failed: value.failed,
  }
}

export const parseCourseStats = (value: unknown): CourseStats | null => {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isPositiveId(value.courseId)) return null
  const generatedAt = cleanText(value.generatedAt, MAX_SHORT_LENGTH)
  if (generatedAt === null || !isId(value.groupId)) return null
  if (!isId(value.tracked) || !isId(value.minCohort)) return null
  if (typeof value.suppressed !== 'boolean') return null
  const groups = parseList(value.groups, MAX_STATS_GROUPS, parseStatsGroup)
  if (!groups) return null
  const tracked = value.tracked
  // Suppressed stats carry no counts, whatever else arrives with them.
  const activities = value.suppressed
    ? []
    : parseList(value.activities, MAX_STATS_ACTIVITIES, (item) => parseStatsActivity(item, tracked))
  if (!activities) return null
  const seen = new Set<number>()
  return {
    schemaVersion: 1,
    generatedAt,
    courseId: value.courseId,
    groupId: value.groupId,
    groups,
    tracked,
    minCohort: value.minCohort,
    suppressed: value.suppressed,
    activities: activities.filter((activity) => {
      if (seen.has(activity.cmid)) return false
      seen.add(activity.cmid)
      return true
    }),
  }
}

const parseAssertion = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_ASSERTION_LENGTH
    ? value
    : null

const MAX_COURSE_NAME_LENGTH = 200

const parseCourseName = (value: unknown): string | null => {
  const name = cleanText(value, MAX_COURSE_NAME_LENGTH)?.trim()
  return name ? name : null
}

const parseIsoUtc = (value: unknown): string | null =>
  typeof value === 'string' && ISO_UTC.test(value) ? value : null

const parseFlowItem = (value: unknown): FlowProgressItem | null =>
  isRecord(value) &&
  isStepKey(value.stepKey) &&
  isRevision(value.revision) &&
  typeof value.method === 'string' &&
  FLOW_METHODS.includes(value.method) &&
  typeof value.completedAt === 'string' &&
  ISO_UTC.test(value.completedAt)
    ? {
        stepKey: value.stepKey,
        revision: value.revision,
        method: value.method as FlowMethod,
        completedAt: value.completedAt,
      }
    : null

const MAX_ACTIVITY_ITEMS = 500
const MAX_ACTIVITY_NAME_LENGTH = 255

const parseActivityItem = (value: unknown): HostActivityItem | null => {
  if (!isRecord(value) || !isPositiveId(value.cmid) || typeof value.visible !== 'boolean')
    return null
  const name = cleanText(value.name, MAX_ACTIVITY_NAME_LENGTH)
  const modname = cleanText(value.modname, MAX_SHORT_LENGTH)
  return name === null || modname === null
    ? null
    : { cmid: value.cmid, name, modname, visible: value.visible }
}

const parseQuizResult = (value: unknown): QuizResult | null => {
  if (!isRecord(value)) return null
  const { attempts, finishedAttempts, inProgress, percent, pendingGrading, passedThreshold } = value
  if (!isId(attempts) || !isId(finishedAttempts)) return null
  if (attempts > MAX_QUIZ_COUNT || finishedAttempts > attempts) return null
  if (typeof inProgress !== 'boolean' || typeof pendingGrading !== 'boolean') return null
  if (percent !== null && !(typeof percent === 'number' && percent >= 0 && percent <= 100))
    return null
  if (passedThreshold !== null && typeof passedThreshold !== 'boolean') return null
  const result: QuizResult = {
    attempts,
    finishedAttempts,
    inProgress,
    percent,
    pendingGrading,
    passedThreshold,
  }
  // The v5.9 fields are optional and never reject the message: a value this app
  // does not understand (a newer plugin) reads as absent, so the step falls back
  // to the counts instead of dropping the whole answer.
  const { previewAttempts, canAttempt, reason } = value
  if (isId(previewAttempts) && previewAttempts <= MAX_QUIZ_COUNT)
    result.previewAttempts = previewAttempts
  if (typeof canAttempt === 'boolean') result.canAttempt = canAttempt
  if (typeof reason === 'string' && (QUIZ_REASONS as readonly string[]).includes(reason))
    result.reason = reason as QuizReason
  return result
}

export const parseHostMessage = (data: unknown): HostMessage | null => {
  if (!isRecord(data) || data.v !== EMBED_PROTOCOL_VERSION) return null
  switch (data.type) {
    case 'rumbos:host-init': {
      const state = parseCourseState(data.state)
      const assertion = parseAssertion(data.assertion)
      const locale = cleanText(data.locale, MAX_SHORT_LENGTH)
      if (!state || !assertion || locale === null || !isPositiveId(data.courseId)) return null
      if (data.mode !== 'student' && data.mode !== 'editor') return null
      if (state.courseId !== data.courseId) return null
      return {
        type: 'rumbos:host-init',
        v: 1,
        mode: data.mode,
        locale,
        courseId: data.courseId,
        courseName: parseCourseName(data.courseName),
        // Same rules as the course name: plain text, at most 200 characters.
        userName: parseCourseName(data.userName),
        courseCompletedAt: parseIsoUtc(data.courseCompletedAt),
        capabilities: parseCapabilities(data.capabilities),
        preferences: parsePreferences(data.preferences),
        assertion,
        state,
      }
    }
    case 'rumbos:host-state': {
      const state = parseCourseState(data.state)
      return state ? { type: 'rumbos:host-state', v: 1, state } : null
    }
    case 'rumbos:host-launch': {
      const assertion = parseAssertion(data.assertion)
      return assertion ? { type: 'rumbos:host-launch', v: 1, assertion } : null
    }
    case 'rumbos:host-fullscreen':
      return typeof data.on === 'boolean'
        ? { type: 'rumbos:host-fullscreen', v: 1, on: data.on }
        : null
    case 'rumbos:host-display-prefs': {
      const { fontScale, contrast } = data
      return typeof fontScale === 'number' &&
        fontScale >= 0.5 &&
        fontScale <= 3 &&
        typeof contrast === 'boolean'
        ? {
            type: 'rumbos:host-display-prefs',
            v: 1,
            fontScale,
            contrast,
            ...(data.hostBar === true && { hostBar: true }),
          }
        : null
    }
    case 'rumbos:host-tutor-closed':
      return { type: 'rumbos:host-tutor-closed', v: 1 }
    case 'rumbos:host-brujula-closed':
      return { type: 'rumbos:host-brujula-closed', v: 1 }
    case 'rumbos:host-overlay':
      return typeof data.open === 'boolean'
        ? { type: 'rumbos:host-overlay', v: 1, open: data.open }
        : null
    case 'rumbos:host-flow-progress': {
      if (!isMapId(data.mapId)) return null
      if (data.error === 'readonly' || data.error === 'unavailable')
        return { type: 'rumbos:host-flow-progress', v: 1, mapId: data.mapId, error: data.error }
      if (data.error !== undefined && data.error !== null) return null
      if (typeof data.persistent !== 'boolean' || !isRecord(data.config)) return null
      const threshold = data.config.quizThreshold
      if (!isId(threshold) || threshold > 100) return null
      const items = parseList(data.items, MAX_FLOW_ITEMS, parseFlowItem)
      if (!items) return null
      return {
        type: 'rumbos:host-flow-progress',
        v: 1,
        mapId: data.mapId,
        items,
        persistent: data.persistent,
        config: { quizThreshold: threshold },
      }
    }
    case 'rumbos:host-quiz-result': {
      if (!isPositiveId(data.cmid)) return null
      if (data.error === 'not_found' || data.error === 'unavailable' || data.error === 'capability')
        return { type: 'rumbos:host-quiz-result', v: 1, cmid: data.cmid, error: data.error }
      if (data.error !== undefined && data.error !== null) return null
      const result = parseQuizResult(data.result)
      return result ? { type: 'rumbos:host-quiz-result', v: 1, cmid: data.cmid, result } : null
    }
    case 'rumbos:host-next-level': {
      const { courseId, available } = data
      if (courseId !== null && !isPositiveId(courseId)) return null
      const name = cleanText(data.name, MAX_COURSE_NAME_LENGTH)
      if (typeof available !== 'boolean' || name === null) return null
      return { type: 'rumbos:host-next-level', v: 1, courseId, available, name: name.trim() }
    }
    case 'rumbos:host-activities': {
      if (data.error === 'capability' || data.error === 'unavailable')
        return { type: 'rumbos:host-activities', v: 1, error: data.error }
      if (data.error !== undefined && data.error !== null) return null
      const items = parseList(data.items, MAX_ACTIVITY_ITEMS, parseActivityItem)
      return items ? { type: 'rumbos:host-activities', v: 1, items } : null
    }
    case 'rumbos:host-activity-opened':
      return isPositiveId(data.cmid)
        ? { type: 'rumbos:host-activity-opened', v: 1, cmid: data.cmid }
        : null
    case 'rumbos:host-activity-open-failed': {
      if (!isPositiveId(data.cmid)) return null
      // A reason a newer host adds reads as the plain "not found", like the plugin does.
      const reason: ActivityOpenReason =
        data.reason === 'forbidden' || data.reason === 'unsupported' ? data.reason : 'not_found'
      return { type: 'rumbos:host-activity-open-failed', v: 1, cmid: data.cmid, reason }
    }
    case 'rumbos:host-activity-closed':
      return isPositiveId(data.cmid)
        ? { type: 'rumbos:host-activity-closed', v: 1, cmid: data.cmid }
        : null
    case 'rumbos:host-activity-embedded': {
      if (!isPositiveId(data.cmid)) return null
      const fileType = EMBED_FILE_TYPES.find((type) => type === data.fileType)
      const name = cleanText(data.name, MAX_NAME_LENGTH)
      if (!fileType || name === null) return null
      if (!(data.data instanceof ArrayBuffer)) return null
      if (data.data.byteLength === 0 || data.data.byteLength > MAX_EMBED_BYTES) return null
      return {
        type: 'rumbos:host-activity-embedded',
        v: 1,
        cmid: data.cmid,
        fileType,
        name,
        data: data.data,
      }
    }
    case 'rumbos:host-activity-embed-failed': {
      if (!isPositiveId(data.cmid)) return null
      // A reason a newer host adds reads as "unavailable": the app falls back to the overlay.
      const reason: ActivityEmbedReason =
        data.reason === 'not_found' ||
        data.reason === 'forbidden' ||
        data.reason === 'unsupported' ||
        data.reason === 'too_large'
          ? data.reason
          : 'unavailable'
      return { type: 'rumbos:host-activity-embed-failed', v: 1, cmid: data.cmid, reason }
    }
    case 'rumbos:host-stats': {
      if (data.error === 'capability' || data.error === 'unavailable')
        return { type: 'rumbos:host-stats', v: 1, stats: null, error: data.error }
      if (data.error !== undefined && data.error !== null) return null
      const stats = parseCourseStats(data.stats)
      return stats ? { type: 'rumbos:host-stats', v: 1, stats, error: null } : null
    }
    default:
      return null
  }
}
