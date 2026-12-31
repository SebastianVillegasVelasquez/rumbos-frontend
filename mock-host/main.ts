// Dev-only stand-in for the Moodle plugin (format_rumbos): embeds the app in an
// iframe and speaks the host side of the postMessage protocol (docs/EMBED.md).
// It is not part of the production build (it is not a Vite input).
import { encodeMockAssertion } from '../src/mocks/mockAssertion.ts'
import { TRANSFER_SCENARIOS } from '../src/mocks/mockTransfer.ts'

type Availability = 'available' | 'restricted' | 'hidden' | 'unavailable' | 'missing'
type Completion = 'none' | 'incomplete' | 'complete' | 'failed'

interface Row {
  cmid: number
  name: string
  modname: string
  sectionId: number
  availability: Availability
  info: string
  completion: Completion
  // Contract v5.19: the user has been in it.
  started?: boolean
  // Contract v5.17: a shared activity the user completed in another course.
  elsewhere?: boolean
}

// The activities the mock API knows (cmids 101-109, all on a level) and some it does not place.
const rows: Row[] = [
  [101, 'Quiz de introducción', 'quiz', 1, 'available', 'complete'],
  [102, 'Video de bienvenida', 'url', 1, 'available', 'complete'],
  [103, 'Taller 1: configuración del entorno', 'assign', 2, 'available', 'incomplete'],
  [104, 'Guía del curso', 'resource', 2, 'available', 'none'],
  [105, 'Quiz de mitad de curso', 'quiz', 3, 'restricted', 'none'],
  [106, 'Grabación: Semana 3', 'url', 3, 'available', 'failed'],
  [107, 'Entrega de proyecto final', 'assign', 4, 'hidden', 'none'],
  [108, 'Certificado del curso', 'customcert', 4, 'unavailable', 'none'],
  [109, 'Contenido SCORM: fundamentos', 'scorm', 2, 'available', 'none'],
  // Not on any mock level: what an import can be matched to.
  [110, 'Quiz de introducción', 'quiz', 1, 'available', 'none'],
  [111, 'Video de bienvenida', 'url', 1, 'available', 'none'],
  [112, 'Taller 1: configuración del entorno', 'assign', 2, 'available', 'none'],
  [113, 'Cuestionario de inicio', 'url', 1, 'available', 'none'],
  [114, 'Taller 1 – configuración del entorno (v2)', 'assign', 2, 'available', 'none'],
  [115, 'Foro de preguntas', 'forum', 2, 'available', 'none'],
  // The closing's certificate (mod_customcert): a flow step opens it, no level places it.
  [116, 'Certificado de cierre', 'customcert', 4, 'available', 'none'],
  // The SCORM every course of the Academia shares: the welcome's shared_module step opens it.
  [117, 'Unidad 0 · Pilares transversales del programa', 'scorm', 1, 'available', 'incomplete'],
].map(([cmid, name, modname, sectionId, availability, completion]) => ({
  cmid: cmid as number,
  name: name as string,
  modname: modname as string,
  sectionId: sectionId as number,
  availability: availability as Availability,
  info: availability === 'restricted' ? 'Disponible cuando completes «Taller 1».' : '',
  completion: completion as Completion,
}))

const sections = [1, 2, 3, 4].map((n) => ({ id: n, number: n, name: `Semana ${n}` }))

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const MAP_ACTIVITY = [
  'only noted',
  'completes',
  'completes late',
  'left unfinished',
  'no answer',
] as const

const config = {
  role: 'student' as 'student' | 'editor',
  courseId: 1,
  autoPush: true,
  // Moodle's editing mode; an editor gets host-init mode "editor" only while it is on.
  editing: true,
  tokenTtl: 900,
  tenantDisabled: false,
  wrongTenantHost: false,
  gone: false,
  frameSize: 'desktop' as 'desktop' | 'phone' | 'tablet',
  // Contract v5.4: "absent" plays a plugin that predates it.
  completionEnabled: 'true' as 'true' | 'false' | 'absent',
  // Contract v5.5: size the frame to the app's preferred aspect ratio.
  followPreferredSize: false,
  // Contract v5.6: host-init.courseName; "absent" plays a plugin that predates it.
  courseName: 'present' as 'present' | 'absent',
  // Contract v5.10: host-init.capabilities.tutor; "off" plays a plugin that does not announce it.
  tutor: 'off' as 'on' | 'off',
  // Contract v5.14: Brújula on the page (capabilities.brujula) and the host remembering the guided
  // tour (capabilities.tour + preferences.mapTour); "off" plays a plugin that predates it.
  brujula: 'off' as 'on' | 'off',
  tour: 'host' as 'host' | 'off',
  // Contract v5.11: what host-init announces about course activities. "full" is the real
  // plugin (activity for everyone, activities for an editor in editing mode); "off" plays a
  // plugin that predates it.
  activities: 'full' as 'full' | 'open only' | 'off',
  // Contract v5.15: host-init.capabilities.embed, the file of a resource handed over as bytes.
  // "off" plays a plugin that predates it (the default, so the overlay flows stay as they were).
  embed: 'off' as 'on' | 'off',
  // Contract v5.18: the course of the next level. "no access" is a student who cannot enter it;
  // "off" plays a plugin that predates it.
  nextLevel: 'open' as 'open' | 'no access' | 'off',
  // What happens in an activity opened from the map. Only noted by default.
  mapActivity: 'only noted' as (typeof MAP_ACTIVITY)[number],
  // What the mock backend reports for this tenant (GET /auth/me) and supports.
  widgets: false,
  contentSupport: true,
}

const alias = location.hostname === 'localhost' ? '127.0.0.1' : 'localhost'
const defaultAppUrl = `${location.protocol}//${alias}:${location.port}/embed`

let appUrl = defaultAppUrl
let hostParam = location.origin
let iframe: HTMLIFrameElement | null = null

const appOrigin = () => new URL(appUrl, location.href).origin

// ---- Log ------------------------------------------------------------------------

const logEl = $('log')
const log = (direction: string, message: unknown) => {
  const record = message as Record<string, unknown>
  const summary =
    typeof record === 'object' && record
      ? Object.entries(record)
          .filter(([key]) => key !== 'type' && key !== 'v')
          .map(([key, value]) =>
            key === 'assertion'
              ? 'assertion=[opaque]'
              : key === 'state'
                ? 'state=[CourseState]'
                : `${key}=${JSON.stringify(value)}`
          )
          .join(' ')
      : String(message)
  const line = document.createElement('div')
  line.textContent = `${new Date().toLocaleTimeString()} ${direction} ${String(record?.type ?? '?')} ${summary}`
  logEl.append(line)
  logEl.scrollTop = logEl.scrollHeight
}

// ---- CourseState ------------------------------------------------------------------

const buildState = () => {
  const activities = []
  const unavailableCmids: number[] = []
  for (const row of rows) {
    if (row.availability === 'missing') continue
    // Students cannot see hidden activities at all; editors see "hidden" ones
    // and an "unavailable" activity shows up to them as hidden.
    const cannotSee =
      row.availability === 'unavailable' ||
      (row.availability === 'hidden' && config.role === 'student')
    if (cannotSee && config.role === 'student') {
      unavailableCmids.push(row.cmid)
      continue
    }
    activities.push(
      toHostActivity(row, row.availability === 'unavailable' ? 'hidden' : row.availability)
    )
  }
  return {
    schemaVersion: 1,
    courseId: config.courseId,
    generatedAt: new Date().toISOString(),
    sections,
    activities,
    unavailableCmids,
    ...(config.completionEnabled === 'absent'
      ? {}
      : { courseCompletionEnabled: config.completionEnabled === 'true' }),
  }
}

const toHostActivity = (row: Row, availability: string) => ({
  cmid: row.cmid,
  name: row.name,
  modname: row.modname,
  sectionId: row.sectionId,
  url: `https://moodle.example/mod/${row.modname}/view.php?id=${row.cmid}`,
  availability,
  availabilityInfo: availability === 'restricted' ? row.info || null : null,
  completion: row.completion,
  ...(row.started && row.completion === 'incomplete' && { started: true }),
  ...(row.elsewhere && { completedElsewhere: true }),
})

// ---- Messaging --------------------------------------------------------------------

const assertion = () =>
  encodeMockAssertion({
    role: config.role,
    course: config.courseId,
    host: config.wrongTenantHost ? 'https://evil.example' : location.origin,
    jti: crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + 60,
    ttl: config.tokenTtl,
    tenantDisabled: config.tenantDisabled,
    widgets: config.widgets,
    contentSupport: config.contentSupport,
  })

const send = (message: Record<string, unknown>, transfer: Transferable[] = []) => {
  if (!iframe?.contentWindow) return
  // The bytes of an embedded file are not worth a log line.
  log('host→app', 'data' in message ? { ...message, data: '(bytes)' } : message)
  iframe.contentWindow.postMessage(message, appOrigin(), transfer)
}

// Contract v5.7 stand-in. `statsScenario` picks what the host answers.
const STATS_SCENARIOS = [
  'groups',
  'single group',
  'suppressed',
  'nobody tracked',
  'no permission',
  'unavailable',
  'older host',
] as const
let statsScenario: (typeof STATS_SCENARIOS)[number] = 'groups'

const answerStats = (groupId: number) => {
  if (statsScenario === 'older host') return
  if (statsScenario === 'no permission' || statsScenario === 'unavailable') {
    send({
      type: 'rumbos:host-stats',
      v: 1,
      stats: null,
      error: statsScenario === 'no permission' ? 'capability' : 'unavailable',
    })
    return
  }
  const groups =
    statsScenario === 'single group'
      ? [{ id: 7, name: 'Grupo A' }]
      : [
          { id: 7, name: 'Grupo A' },
          { id: 8, name: 'Grupo B' },
        ]
  const suppressed = statsScenario === 'suppressed'
  const tracked = suppressed ? 3 : statsScenario === 'nobody tracked' ? 0 : groupId === 8 ? 9 : 19
  const shape = groupId === 8 ? [8, 6, 5, 2, 1] : [18, 15, 12, 4, 2]
  const activities = [101, 102, 103, 104, 105].map((cmid, index) => ({
    cmid,
    completionTracked: cmid !== 104,
    complete: cmid === 104 ? 0 : Math.min(shape[index], tracked),
    failed: cmid === 103 ? 3 : 0,
  }))
  send({
    type: 'rumbos:host-stats',
    v: 1,
    error: null,
    stats: {
      schemaVersion: 1,
      generatedAt: new Date(Date.now() - 4 * 60_000).toISOString(),
      courseId: config.courseId,
      groupId,
      groups,
      tracked,
      minCohort: 5,
      suppressed,
      activities: suppressed || tracked === 0 ? [] : activities,
    },
  })
}

const pushState = () => send({ type: 'rumbos:host-state', v: 1, state: buildState() })

// ---- Welcome flow (contract v5.8) ----------------------------------------------------
// Progress is kept here, like Moodle would. `flowMode` picks what the plugin does.
const FLOW_MODES = [
  'persistent',
  'guest (not persistent)',
  'readonly',
  'unavailable',
  'older plugin (silent)',
] as const
let flowMode: (typeof FLOW_MODES)[number] = 'persistent'
interface FlowItem {
  stepKey: string
  revision: number
  method: string
  completedAt: string
}
let flowItems: FlowItem[] = []
const FLOW_QUIZ_THRESHOLD = 70

const isoNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')

const answerFlowProgress = (mapId: unknown) => {
  if (flowMode === 'older plugin (silent)') return
  if (flowMode === 'readonly' || flowMode === 'unavailable') {
    send({ type: 'rumbos:host-flow-progress', v: 1, mapId, error: flowMode })
    return
  }
  send({
    type: 'rumbos:host-flow-progress',
    v: 1,
    mapId,
    items: flowMode === 'persistent' ? flowItems : [],
    persistent: flowMode === 'persistent',
    config: { quizThreshold: FLOW_QUIZ_THRESHOLD },
  })
}

// What Moodle would say about the quiz attempts of this user. "interactive" is
// driven by the buttons below (a quiz handed in inside the overlay).
const QUIZ_SCENARIOS = [
  'no attempts',
  'in progress',
  'passed (85%)',
  'failed (40%)',
  'hidden grade',
  'pending grading',
  'not found',
  'unavailable',
  'no permission',
  'older plugin (silent)',
  // Contract v5.9: the plugin says why.
  'no attempts (v5.9)',
  'in progress (v5.9)',
  'passed (v5.9)',
  'preview only (v5.9)',
  'cannot attempt (v5.9)',
  'not graded yet (v5.9)',
  // Answers the first ask, then never again: a host that stops replying.
  'answers once, then silent',
  // The plugin answers (no attempts, no reason) but only after 2 s: the pending state.
  'answers after 2 s',
] as const
let quizScenario: (typeof QUIZ_SCENARIOS)[number] = 'no attempts'
let quizAttempts = { attempts: 0, finished: 0, inProgress: false, percent: null as number | null }
let quizAsks = 0

const quizResultFor = (cmid: number) => {
  const row = rows.find((item) => item.cmid === cmid)
  const visible =
    row &&
    row.modname === 'quiz' &&
    !['hidden', 'unavailable', 'missing'].includes(row.availability)
  quizAsks++
  if (quizScenario === 'older plugin (silent)') return null
  if (quizScenario === 'answers once, then silent' && quizAsks > 1) return null
  if (quizScenario === 'no permission') return { error: 'capability' }
  if (quizScenario === 'unavailable') return { error: 'unavailable' }
  if (!visible || quizScenario === 'not found') return { error: 'not_found' }
  const base = (finished: number, inProgress: boolean, percent: number | null) => ({
    attempts: finished + (inProgress ? 1 : 0),
    finishedAttempts: finished,
    inProgress,
    percent,
    pendingGrading: false,
    passedThreshold: percent === null ? null : percent >= FLOW_QUIZ_THRESHOLD,
  })
  const v59 = (
    reason: string,
    patch: Partial<ReturnType<typeof base>> = {},
    extra: { previewAttempts: number; canAttempt: boolean } = {
      previewAttempts: 0,
      canAttempt: true,
    }
  ) => ({ result: { ...base(0, false, null), ...patch, ...extra, reason } })
  switch (quizScenario) {
    case 'no attempts (v5.9)':
      return v59('no_attempts')
    case 'in progress (v5.9)':
      return v59('in_progress', { attempts: 1, inProgress: true })
    case 'passed (v5.9)':
      return v59('ok', base(1, false, 85))
    case 'preview only (v5.9)':
      return v59('preview_only', {}, { previewAttempts: 1, canAttempt: false })
    case 'cannot attempt (v5.9)':
      return v59('cannot_attempt', {}, { previewAttempts: 0, canAttempt: false })
    case 'not graded yet (v5.9)':
      return v59('not_graded_yet', { ...base(1, false, null), pendingGrading: true })
    case 'in progress':
      return { result: base(0, true, null) }
    case 'passed (85%)':
      return { result: base(1, false, 85) }
    case 'failed (40%)':
      return { result: base(1, false, 40) }
    case 'hidden grade':
      return { result: base(1, false, null) }
    case 'pending grading':
      return { result: { ...base(1, false, null), pendingGrading: true } }
    default:
      return { result: base(quizAttempts.finished, quizAttempts.inProgress, quizAttempts.percent) }
  }
}

const answerQuizResult = (cmid: unknown) => {
  if (typeof cmid !== 'number') return
  const answer = quizResultFor(cmid)
  if (!answer) return
  const reply = () => send({ type: 'rumbos:host-quiz-result', v: 1, cmid, ...answer })
  if (quizScenario === 'answers after 2 s') setTimeout(reply, 2000)
  else reply()
}

// ---- Course activities (contract v5.11) ------------------------------------------------

const ACTIVITY_ROWS = [
  { cmid: 41, name: 'Guía de inicio', modname: 'resource', visible: true },
  { cmid: 42, name: 'Lectura: la célula', modname: 'page', visible: true },
  { cmid: 43, name: 'Enlace del museo', modname: 'url', visible: false },
  { cmid: 116, name: 'Certificado de cierre', modname: 'customcert', visible: true },
]

const ACTIVITY_SCENARIOS = [
  'opens, closes after 1 s',
  'opens, never closes',
  'not_found',
  'forbidden',
  'unsupported',
  'no answer',
  'list unavailable',
] as const
let activityScenario: (typeof ACTIVITY_SCENARIOS)[number] = 'opens, closes after 1 s'

// What the real plugin announces: `activity` to everyone, `activities` only to a user who may
// edit the map (an editor while Moodle's editing mode is on). An absent key means off.
// The tour version the host remembers for the user, kept while the mock page lives (reloading
// the app does not reset it, like the real user preference).
let hostTourDone = 0

const announcedCapabilities = () => {
  const capabilities: Record<string, boolean> = {}
  if (config.tutor === 'on') capabilities.tutor = true
  if (config.brujula === 'on') capabilities.brujula = true
  if (config.tour === 'host') capabilities.tour = true
  if (config.activities !== 'off') capabilities.activity = true
  if (config.embed === 'on') capabilities.embed = true
  if (config.nextLevel !== 'off') capabilities.nextLevel = true
  if (config.activities === 'full' && config.role === 'editor' && config.editing)
    capabilities.activities = true
  return Object.keys(capabilities).length > 0 ? capabilities : null
}

const answerNextLevel = (courseId: unknown) => {
  const available = config.nextLevel === 'open'
  const name = available
    ? courseId === null
      ? 'Inglés: siguiente nivel'
      : `Curso ${courseId}`
    : ''
  send({ type: 'rumbos:host-next-level', v: 1, courseId, available, name })
}

const answerActivities = () => {
  if (activityScenario === 'list unavailable')
    return send({ type: 'rumbos:host-activities', v: 1, error: 'unavailable' })
  if (config.role === 'editor' && config.editing && config.activities === 'full')
    return send({ type: 'rumbos:host-activities', v: 1, items: ACTIVITY_ROWS })
  send({ type: 'rumbos:host-activities', v: 1, error: 'capability' })
}

const answerActivityOpen = (cmid: unknown, extra: Record<string, unknown>) => {
  // The message carries the cmid and nothing else: an address in it would be a bug of the app.
  if (typeof cmid !== 'number' || !Number.isSafeInteger(cmid) || cmid <= 0) return
  if (Object.keys(extra).some((key) => key !== 'type' && key !== 'v' && key !== 'cmid')) {
    log('host', { type: 'note', text: 'Refused activity-open: it carries more than a cmid' })
    return
  }
  if (activityScenario === 'no answer') return
  const failure = ['not_found', 'forbidden', 'unsupported'].find(
    (item) => item === activityScenario
  )
  const unknown = !ACTIVITY_ROWS.some((row) => row.cmid === cmid)
  if (failure || unknown) {
    send({
      type: 'rumbos:host-activity-open-failed',
      v: 1,
      cmid,
      reason: failure ?? 'not_found',
    })
    return
  }
  send({ type: 'rumbos:host-overlay', v: 1, open: true })
  send({ type: 'rumbos:host-activity-opened', v: 1, cmid })
  log('host', { type: 'note', text: `Overlay open for cmid ${cmid} (the plugin builds the URL)` })
  if (activityScenario === 'opens, closes after 1 s')
    setTimeout(() => {
      send({ type: 'rumbos:host-overlay', v: 1, open: false })
      send({ type: 'rumbos:host-activity-closed', v: 1, cmid })
    }, 1000)
}

// An activity of the map: the plugin sends the refreshed state first, then the end of the
// overlay. "late": the completion is written after that first state, as a slow SCORM does.
const playMapActivity = (row: (typeof rows)[number]) => {
  if (config.mapActivity === 'only noted') return
  send({ type: 'rumbos:host-overlay', v: 1, open: true })
  setTimeout(() => {
    row.started = true
    if (config.mapActivity === 'completes') row.completion = 'complete'
    if (config.mapActivity !== 'no answer') pushState()
    if (config.mapActivity === 'completes late') row.completion = 'complete'
    send({ type: 'rumbos:host-overlay', v: 1, open: false })
  }, 700)
}

// ---- The file of a resource inside the app's page (contract v5.15) -----------------------

const EMBED_SCENARIOS = [
  'pdf',
  'audio',
  'too_large',
  'unsupported',
  'forbidden',
  'not html',
  'no answer',
] as const
let embedScenario: (typeof EMBED_SCENARIOS)[number] = 'pdf'

const ascii = (value: string) => [...value].map((char) => char.charCodeAt(0))

// A one-page PDF that says "Cartilla" and a short silent WAV: real files, a few hundred bytes.
const samplePdf = () =>
  new TextEncoder().encode(
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n' +
      '4 0 obj<</Length 44>>stream\nBT /F1 24 Tf 20 40 Td (Cartilla) Tj ET\nendstream endobj\n' +
      '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
  ).buffer
const sampleWav = () => {
  const samples = 800
  const view = new DataView(new ArrayBuffer(44 + samples * 2))
  const put = (at: number, text: string) =>
    ascii(text).forEach((code, i) => view.setUint8(at + i, code))
  put(0, 'RIFF')
  view.setUint32(4, 36 + samples * 2, true)
  put(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true)
  view.setUint32(28, 16000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  put(36, 'data')
  view.setUint32(40, samples * 2, true)
  return view.buffer
}

// What the plugin's embed page keeps for the "closed" that follows the student's "done".
let embeddedCmid: number | null = null

const answerActivityEmbed = (cmid: unknown, extra: Record<string, unknown>) => {
  if (typeof cmid !== 'number' || !Number.isSafeInteger(cmid) || cmid <= 0) return
  if (Object.keys(extra).some((key) => key !== 'type' && key !== 'v' && key !== 'cmid')) {
    log('host', { type: 'note', text: 'Refused activity-embed: it carries more than a cmid' })
    return
  }
  if (config.embed !== 'on' || embedScenario === 'no answer') return
  const failure = { too_large: 'too_large', unsupported: 'unsupported', forbidden: 'forbidden' }[
    embedScenario as string
  ]
  if (failure || !ACTIVITY_ROWS.some((row) => row.cmid === cmid)) {
    send({ type: 'rumbos:host-activity-embed-failed', v: 1, cmid, reason: failure ?? 'not_found' })
    return
  }
  const audio = embedScenario === 'audio'
  const data =
    embedScenario === 'not html'
      ? new TextEncoder().encode('<script>alert(1)</script>').buffer
      : audio
        ? sampleWav()
        : samplePdf()
  embeddedCmid = cmid
  send(
    {
      type: 'rumbos:host-activity-embedded',
      v: 1,
      cmid,
      fileType: audio ? 'audio/wav' : 'application/pdf',
      name: audio ? 'Audiolibro.wav' : 'Cartilla.pdf',
      data,
    },
    [data]
  )
}

const answerActivityEmbedDone = (cmid: unknown) => {
  // Only for the file this host handed over, once: anything else is ignored.
  if (cmid !== embeddedCmid || typeof cmid !== 'number') return
  embeddedCmid = null
  send({ type: 'rumbos:host-activity-closed', v: 1, cmid })
}

window.addEventListener('message', (event) => {
  if (!iframe || event.source !== iframe.contentWindow || event.origin !== appOrigin()) return
  const data = event.data as Record<string, unknown> | null
  if (config.gone) {
    log('app→host', { ...data, ignored: 'host is gone' })
    return
  }
  log('app→host', data)
  switch (data?.type) {
    case 'rumbos:embed-ready':
      send({
        type: 'rumbos:host-init',
        v: 1,
        mode: config.role === 'editor' && config.editing ? 'editor' : 'student',
        locale: 'es',
        courseId: config.courseId,
        ...(config.courseName === 'present'
          ? {
              courseName: 'Introducción a la Ecología',
              // Contract v5.16: who the passport stamp belongs to.
              userName: 'Laura Gómez',
              courseCompletedAt: '2026-12-01T15:00:00Z',
            }
          : {}),
        ...(announcedCapabilities() ? { capabilities: announcedCapabilities() } : {}),
        ...(config.tour === 'host' ? { preferences: { mapTour: hostTourDone } } : {}),
        assertion: assertion(),
        state: buildState(),
      })
      return
    case 'rumbos:request-state':
      pushState()
      return
    case 'rumbos:request-stats':
      answerStats(typeof data.groupId === 'number' ? data.groupId : 0)
      return
    case 'rumbos:request-flow-progress':
      answerFlowProgress(data.mapId)
      return
    case 'rumbos:flow-step-done': {
      // The plugin validates the key (A-Za-z0-9_-, 1..16), the revision
      // (0..1000000) and the method, and answers with the refreshed progress.
      const valid =
        typeof data.stepKey === 'string' &&
        /^[A-Za-z0-9_-]{1,16}$/.test(data.stepKey) &&
        Number.isInteger(data.revision) &&
        (data.revision as number) >= 0 &&
        (data.revision as number) <= 1_000_000 &&
        ['completed', 'fallback', 'unavailable'].includes(String(data.method))
      if (!valid) {
        log('host', { type: 'note', text: 'Refused flow-step-done (invalid fields)' })
        return
      }
      if (flowMode === 'persistent') {
        flowItems = [
          ...flowItems.filter((item) => item.stepKey !== data.stepKey),
          {
            stepKey: data.stepKey as string,
            revision: data.revision as number,
            method: String(data.method),
            completedAt: isoNow(),
          },
        ]
      }
      answerFlowProgress(data.mapId)
      return
    }
    case 'rumbos:request-quiz-result':
      answerQuizResult(data.cmid)
      return
    case 'rumbos:request-next-level':
      answerNextLevel(data.courseId)
      return
    case 'rumbos:open-next-level':
      log('host', {
        type: 'note',
        text: `Would go to the next level: course ${String(data.courseId)}`,
      })
      return
    case 'rumbos:flow-reset': {
      // Own progress only, and only while Moodle editing mode is on.
      if (config.role === 'editor' && config.editing && flowMode === 'persistent') {
        flowItems = []
        answerFlowProgress(data.mapId)
      } else send({ type: 'rumbos:host-flow-progress', v: 1, mapId: data.mapId, error: 'readonly' })
      return
    }
    case 'rumbos:request-launch':
      send({ type: 'rumbos:host-launch', v: 1, assertion: assertion() })
      return
    case 'rumbos:open-activity': {
      const row = rows.find((item) => item.cmid === data.cmid)
      const note = row
        ? `Would open https://moodle.example/mod/${row.modname}/view.php?id=${row.cmid}`
        : `Unknown cmid ${String(data.cmid)}: nothing to open`
      log('host', { type: 'note', text: note })
      if (row) playMapActivity(row)
      return
    }
    case 'rumbos:open-activity-settings': {
      // Contract v5.4: editor mode only, and the cmid must be in the last state.
      const row = rows.find((item) => item.cmid === data.cmid)
      const allowed = config.role === 'editor' && config.editing && row
      log('host', {
        type: 'note',
        text: allowed
          ? `Would open https://moodle.example/course/modedit.php?update=${row.cmid} in a new tab`
          : `Refused open-activity-settings for ${String(data.cmid)} (needs an editor and a known cmid)`,
      })
      return
    }
    case 'rumbos:request-activities':
      answerActivities()
      return
    case 'rumbos:activity-open':
      answerActivityOpen(data.cmid, data)
      return
    case 'rumbos:activity-embed':
      answerActivityEmbed(data.cmid, data)
      return
    case 'rumbos:activity-embed-done':
      answerActivityEmbedDone(data.cmid)
      return
    case 'rumbos:tutor-open':
      // The plugin owns the URL and the frame; here the tutor "opens" and closes at once.
      setTimeout(() => send({ type: 'rumbos:host-tutor-closed', v: 1 }), 150)
      return
    case 'rumbos:brujula-open':
      // The panel "opens" and is minimized at once, like the tutor.
      setTimeout(() => send({ type: 'rumbos:host-brujula-closed', v: 1 }), 150)
      return
    case 'rumbos:tour-done':
      if (typeof data.version === 'number' && Number.isSafeInteger(data.version))
        hostTourDone = Math.max(hostTourDone, data.version)
      return
    case 'rumbos:request-fullscreen':
      setFullscreen(data.on === true)
      return
    case 'rumbos:no-content': {
      // Contract v5.5: the plugin shows the standard course content instead.
      const fallback = $('fallback')
      fallback.style.display = 'block'
      fallback.textContent = `The plugin would now show the standard course content (no-content: ${String(data.reason)}).`
      return
    }
    case 'rumbos:preferred-size': {
      const ratio = data.aspectRatio
      const valid = typeof ratio === 'number' && ratio >= 0.5 && ratio <= 4
      log('host', {
        type: 'note',
        text: valid
          ? `preferred aspect ratio ${ratio.toFixed(3)}${config.followPreferredSize ? ': frame resized' : ' (not following)'}`
          : `Refused preferred-size ${String(ratio)} (outside 0.5..4)`,
      })
      if (valid && config.followPreferredSize) {
        const wrap = $('frame-wrap')
        wrap.style.height = `${Math.round(wrap.clientWidth / ratio)}px`
      }
      return
    }
    case 'rumbos:error':
      $('fallback').style.display = 'block'
      $('fallback').textContent =
        `The plugin would now fall back to the standard course content (code: ${String(data.code)}).`
      return
  }
})

// ---- Fullscreen (contract v5.4) ----------------------------------------------------
// While fullscreen the host owns the exit: a button that floats in the top-right 64x64 corner,
// above the app like the plugin's, and Escape. The app only follows host-fullscreen.

let exitControl: HTMLButtonElement | null = null
let inlineSize = ''

const setFullscreen = (on: boolean) => {
  const wrap = $('frame-wrap')
  wrap.classList.toggle('fullscreen', on)
  if (on && !exitControl) {
    // The size of the frame control waits outside: fullscreen takes the window.
    inlineSize = wrap.style.cssText
    wrap.style.cssText = ''
    exitControl = Object.assign(document.createElement('button'), {
      title: 'Exit full screen',
      innerHTML:
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>',
      onclick: () => setFullscreen(false),
    })
    exitControl.style.cssText =
      'position:fixed;top:8px;right:8px;width:44px;height:44px;z-index:200;display:grid;place-items:center;padding:0;background:#fff;color:#12284a;border:2px solid #12284a;border-radius:14px;cursor:pointer'
    document.body.append(exitControl)
  }
  if (!on) {
    if (exitControl && !wrap.style.cssText) wrap.style.cssText = inlineSize
    exitControl?.remove()
    exitControl = null
  }
  send({ type: 'rumbos:host-fullscreen', v: 1, on })
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && exitControl) setFullscreen(false)
})

// ---- Frame ----------------------------------------------------------------------------

const frameStyle = () => {
  const wrap = $('frame-wrap')
  wrap.style.width =
    config.frameSize === 'phone' ? '390px' : config.frameSize === 'tablet' ? '820px' : '100%'
  wrap.style.maxWidth = '100%'
  wrap.style.height = config.frameSize === 'desktop' ? '640px' : '80dvh'
  wrap.style.minHeight = '320px'
}

const mountFrame = () => {
  $('fallback').style.display = 'none'
  $('frame-wrap').classList.remove('fullscreen')
  const url = new URL(appUrl, location.href)
  url.searchParams.set('host', hostParam)
  const next = document.createElement('iframe')
  next.title = 'Rumbos'
  next.allow = 'fullscreen'
  next.src = url.toString()
  $('frame-wrap').replaceChildren(next)
  iframe = next
  config.gone = false
  frameStyle()
  log('host', { type: 'note', text: `iframe → ${url.origin}${url.pathname}?host=${hostParam}` })
}

// ---- Controls ----------------------------------------------------------------------------

const button = (label: string, onClick: () => void) => {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = label
  element.addEventListener('click', onClick)
  return element
}

const labelled = (text: string, control: HTMLElement) => {
  const label = document.createElement('label')
  label.append(text, control)
  return label
}

const select = <T extends string>(
  options: readonly T[],
  value: T,
  onChange: (value: T) => void
) => {
  const element = document.createElement('select')
  for (const option of options) element.append(new Option(option, option, false, option === value))
  element.addEventListener('change', () => onChange(element.value as T))
  return element
}

const checkbox = (checked: boolean, onChange: (checked: boolean) => void) => {
  const element = document.createElement('input')
  element.type = 'checkbox'
  element.checked = checked
  element.addEventListener('change', () => onChange(element.checked))
  return element
}

const buildControls = () => {
  const controls = $('controls')

  const session = document.createElement('fieldset')
  session.append(
    Object.assign(document.createElement('legend'), { textContent: 'Session' }),
    labelled(
      'role',
      select(['student', 'editor'] as const, config.role, (value) => {
        config.role = value
        mountFrame()
      })
    ),
    labelled(
      'editing on',
      checkbox(config.editing, (value) => {
        config.editing = value
        mountFrame()
      })
    ),
    labelled(
      'course',
      Object.assign(document.createElement('input'), {
        type: 'number',
        value: String(config.courseId),
        style: 'width: 4rem',
        onchange: (event: Event) => {
          config.courseId = Number((event.target as HTMLInputElement).value) || 1
        },
      })
    ),
    labelled(
      'token ttl (s)',
      Object.assign(document.createElement('input'), {
        type: 'number',
        value: String(config.tokenTtl),
        style: 'width: 4rem',
        onchange: (event: Event) => {
          config.tokenTtl = Number((event.target as HTMLInputElement).value) || 900
        },
      })
    ),
    labelled(
      'tenant disabled',
      checkbox(config.tenantDisabled, (value) => (config.tenantDisabled = value))
    ),
    labelled(
      'widgets enabled for the tenant',
      checkbox(config.widgets, (value) => {
        config.widgets = value
        mountFrame()
      })
    ),
    labelled(
      'backend supports content bubbles',
      checkbox(config.contentSupport, (value) => {
        config.contentSupport = value
        mountFrame()
      })
    ),
    labelled(
      'backend knows another host',
      checkbox(config.wrongTenantHost, (value) => (config.wrongTenantHost = value))
    ),
    labelled(
      'app URL',
      Object.assign(document.createElement('input'), {
        value: appUrl,
        style: 'width: 22rem',
        onchange: (event: Event) => {
          appUrl = (event.target as HTMLInputElement).value
        },
      })
    ),
    button('(Re)load app', mountFrame),
    button('Load with wrong ?host=', () => {
      hostParam = 'https://evil.example'
      mountFrame()
      hostParam = location.origin
    }),
    button('Load with no ?host=', () => {
      const keep = hostParam
      hostParam = ''
      mountFrame()
      hostParam = keep
    })
  )

  const scenarios = document.createElement('fieldset')
  scenarios.append(
    Object.assign(document.createElement('legend'), { textContent: 'Scenarios' }),
    labelled(
      'frame',
      select(['desktop', 'tablet', 'phone'] as const, config.frameSize, (value) => {
        config.frameSize = value
        frameStyle()
      })
    ),
    labelled(
      'push state on every change',
      checkbox(config.autoPush, (value) => (config.autoPush = value))
    ),
    labelled(
      'courseName (v5.6)',
      select(['present', 'absent'] as const, config.courseName, (value) => {
        config.courseName = value
        mountFrame()
      })
    ),
    labelled(
      'tutor capability (v5.10)',
      select(['on', 'off'] as const, config.tutor, (value) => {
        config.tutor = value
        mountFrame()
      })
    ),
    labelled(
      'brujula capability (v5.14)',
      select(['on', 'off'] as const, config.brujula, (value) => {
        config.brujula = value
        mountFrame()
      })
    ),
    labelled(
      'tour memory (v5.14)',
      select(['host', 'off'] as const, config.tour, (value) => {
        config.tour = value
        mountFrame()
      })
    ),
    labelled(
      'activities capability (v5.11)',
      select(['full', 'open only', 'off'] as const, config.activities, (value) => {
        config.activities = value
        mountFrame()
      })
    ),
    labelled(
      'embed capability (v5.15)',
      select(['off', 'on'] as const, config.embed, (value) => {
        config.embed = value
        mountFrame()
      })
    ),
    labelled(
      'next level (v5.18)',
      select(['open', 'no access', 'off'] as const, config.nextLevel, (value) => {
        config.nextLevel = value
        mountFrame()
      })
    ),
    labelled(
      'embed scenario (v5.15)',
      select(EMBED_SCENARIOS, embedScenario, (value) => (embedScenario = value))
    ),
    labelled(
      'activity scenario (v5.11)',
      select(ACTIVITY_SCENARIOS, activityScenario, (value) => (activityScenario = value))
    ),
    // Which outcome the mock backend plays for export and import of levels.
    labelled(
      'export/import scenario',
      select(TRANSFER_SCENARIOS, 'perfect', (value) =>
        send({ type: 'rumbos:dev-transfer-scenario', v: 1, scenario: value })
      )
    ),
    // Which answer the host gives to the teacher heat map (v5.7).
    labelled(
      'stats scenario',
      select(STATS_SCENARIOS, statsScenario, (value) => (statsScenario = value))
    ),
    labelled(
      'follow preferred-size',
      checkbox(config.followPreferredSize, (value) => {
        config.followPreferredSize = value
        if (!value) frameStyle()
      })
    ),
    // The container height is the host's call: the app must lay out at any height.
    labelled(
      'frame height',
      Object.assign(document.createElement('input'), {
        type: 'range',
        min: '240',
        max: '900',
        value: '640',
        oninput: (event: Event) => {
          $('frame-wrap').style.height = `${(event.target as HTMLInputElement).value}px`
        },
      })
    ),
    button('Course 4: no saved map', () => {
      config.courseId = 4
      mountFrame()
    }),
    button('Course 5: empty map', () => {
      config.courseId = 5
      mountFrame()
    }),
    button('Course 1: normal', () => {
      config.courseId = 1
      mountFrame()
    }),
    button('Push state now', pushState),
    button('Expire token (dev)', () => {
      send({ type: 'rumbos:dev-expire-token', v: 1 })
    }),
    button('Host disappears / returns', () => {
      config.gone = !config.gone
      log('host', { type: 'note', text: config.gone ? 'host stops answering' : 'host answers' })
    }),
    button('Send malformed messages', () => {
      const target = iframe?.contentWindow
      if (!target) return
      const bad: unknown[] = [
        'rumbos:host-state',
        { type: 'rumbos:host-state', v: 1 },
        { type: 'rumbos:host-state', v: 1, state: { schemaVersion: 1 } },
        { type: 'rumbos:host-state', v: 2, state: buildState() },
        { type: 'rumbos:host-launch', v: 1, assertion: 'x'.repeat(100_000) },
        { type: 'rumbos:unknown', v: 1 },
        {
          type: 'rumbos:host-state',
          v: 1,
          state: { ...buildState(), activities: [{ cmid: 'NaN' }] },
        },
        null,
      ]
      for (const message of bad) {
        log('host→app', { type: 'malformed', sample: JSON.stringify(message)?.slice(0, 60) })
        target.postMessage(message, appOrigin())
      }
    }),
    button('Unsolicited host-launch', () =>
      send({ type: 'rumbos:host-launch', v: 1, assertion: assertion() })
    ),
    labelled(
      'activity opened from the map',
      select(MAP_ACTIVITY, config.mapActivity, (value) => (config.mapActivity = value))
    ),
    // An activity popup above the app: the app pauses; on close the host sends
    // the refreshed state (change a completion first to see the live effects).
    button('Overlay open', () => send({ type: 'rumbos:host-overlay', v: 1, open: true })),
    button('Overlay close + state', () => {
      send({ type: 'rumbos:host-overlay', v: 1, open: false })
      pushState()
    }),
    // The host forgets to refresh: the app must ask once by itself.
    button('Overlay close, no state', () =>
      send({ type: 'rumbos:host-overlay', v: 1, open: false })
    ),
    // A quiz handed in inside the popup: 103 completes, the popup closes.
    button('Quiz submitted (103 complete, overlay close + state)', () => {
      const row = rows.find((item) => item.cmid === 103)
      if (row) row.completion = 'complete'
      send({ type: 'rumbos:host-overlay', v: 1, open: true })
      setTimeout(() => {
        send({ type: 'rumbos:host-overlay', v: 1, open: false })
        pushState()
      }, 600)
    }),
    // The shared module (v5.17): done in another course, whatever this one says.
    labelled(
      'module 0 (117) in another course (v5.17)',
      select(['not done', 'done'] as const, 'not done', (value) => {
        const row = rows.find((item) => item.cmid === 117)
        if (row) row.elsewhere = value === 'done'
        pushState()
      })
    ),
    // The welcome flow (v5.8): what the plugin does with progress, and the quiz.
    labelled(
      'flow progress (v5.8)',
      select(FLOW_MODES, flowMode, (value) => (flowMode = value))
    ),
    labelled(
      'quiz result (v5.8/v5.9)',
      select(QUIZ_SCENARIOS, quizScenario, (value) => (quizScenario = value))
    ),
    button('Reset flow progress (host side)', () => {
      quizAsks = 0
      flowItems = []
      quizAttempts = { attempts: 0, finished: 0, inProgress: false, percent: null }
    }),
    // A quiz handed in inside the overlay: the attempt finishes, the overlay
    // closes, the state refreshes. Use with the quiz result "no attempts".
    button('Quiz attempt finished (85%), overlay close + state', () => {
      quizAttempts = { attempts: 1, finished: 1, inProgress: false, percent: 85 }
      send({ type: 'rumbos:host-overlay', v: 1, open: true })
      setTimeout(() => {
        send({ type: 'rumbos:host-overlay', v: 1, open: false })
        pushState()
      }, 300)
    }),
    labelled(
      'courseCompletionEnabled',
      select(['true', 'false', 'absent'] as const, config.completionEnabled, (value) => {
        config.completionEnabled = value
        pushState()
      })
    )
  )

  const table = document.createElement('table')
  const head = table.createTHead().insertRow()
  for (const title of [
    'cmid',
    'activity',
    'section',
    'availability',
    'restriction text',
    'completion',
  ])
    head.append(Object.assign(document.createElement('th'), { textContent: title }))
  const body = table.createTBody()
  const changed = () => {
    if (config.autoPush) pushState()
  }
  for (const row of rows) {
    const tr = body.insertRow()
    tr.insertCell().textContent = String(row.cmid)
    tr.insertCell().textContent = row.name
    tr.insertCell().textContent = String(row.sectionId)
    tr.insertCell().append(
      select(
        ['available', 'restricted', 'hidden', 'unavailable', 'missing'] as const,
        row.availability,
        (value) => {
          row.availability = value
          changed()
        }
      )
    )
    tr.insertCell().append(
      Object.assign(document.createElement('input'), {
        value: row.info,
        style: 'width: 16rem',
        onchange: (event: Event) => {
          row.info = (event.target as HTMLInputElement).value
          changed()
        },
      })
    )
    tr.insertCell().append(
      select(['none', 'incomplete', 'complete', 'failed'] as const, row.completion, (value) => {
        row.completion = value
        changed()
      })
    )
  }

  controls.append(session, scenarios, table)
}

const filler = (lines: number) =>
  Array.from({ length: lines }, (_, i) => `Host page content, line ${i + 1}.`).join(' ')

$('filler-top').textContent = filler(30)
$('filler-bottom').textContent = filler(60)
buildControls()
mountFrame()
