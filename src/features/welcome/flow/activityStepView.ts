import type { ActivityView } from '../../embed/hostActivities.ts'

// What a Moodle-activity step shows, as data (no React, no host): the card has one open
// button, one line of status and, when something went wrong, the way out. Kept apart from the
// component so every state is a test, and a state with no text fails one (see stepStates.test).

export type ActivityMessage =
  | 'hint'
  | 'open'
  | 'seen'
  | 'not_found'
  | 'forbidden'
  // A certificate Moodle does not open yet: expected until it is earned, not a failure.
  | 'certificate_locked'
  // Any other reason a certificate did not open.
  | 'certificate_failed'
  | 'unsupported'
  | 'no_host'
  | 'silent'
  // Contract v5.15: the file is being fetched, or is on the sheet.
  | 'embedding'
  | 'embedded'

export type ActivityOpenLabel = 'open' | 'certificate' | 'opening' | 'reopen' | 'retry'

export interface ActivityStepInput {
  // The host announced capabilities.activity (and there is a host at all).
  capability: boolean
  view: ActivityView
  // The host did not answer an open within the wait.
  silent: boolean
  // The activity is a certificate (certificate.ts).
  certificate?: boolean
  // The step must be done: no "Continuar de todos modos".
  mandatory?: boolean
  // The course state lists the activity as one this student cannot see (`unavailableCmids`).
  hidden?: boolean
}

export interface ActivityStepModel {
  message: ActivityMessage
  // Null: no button (nothing the viewer could do).
  openLabel: ActivityOpenLabel | null
  openDisabled: boolean
  // The request is in flight (aria-busy).
  busy: boolean
  // The activity cannot be shown at all: the step does not block and records `unavailable`.
  unavailable: boolean
  // The recorded way out ("Continuar de todos modos"), offered when a retry may not help.
  escape: boolean
  seen: boolean
}

export const ACTIVITY_OPEN_WAIT_MS = 10_000

// A file that could not be shown inside the page falls back to the overlay: a missing activity or
// no access say so (as for the overlay), and any other reason leaves the usual open button.
const afterEmbedFailure = (view: ActivityView): ActivityView => {
  if (view.status !== 'embed_failed') return view
  return view.reason === 'forbidden' || view.reason === 'not_found'
    ? { status: 'failed', reason: view.reason }
    : { status: 'idle' }
}

export const activityStepModel = ({
  capability,
  view: asked,
  silent,
  certificate = false,
  mandatory = false,
  hidden = false,
}: ActivityStepInput): ActivityStepModel => {
  const view = afterEmbedFailure(asked)
  const open: ActivityOpenLabel = certificate ? 'certificate' : 'open'
  // A certificate that did not open is never completed, whatever the reason: no `unavailable`
  // record and no recorded way out. It can be asked again.
  const failed = (message: ActivityMessage, canRetry = true): ActivityStepModel => ({
    message,
    openLabel: canRetry ? 'retry' : null,
    openDisabled: !canRetry,
    busy: false,
    unavailable: false,
    escape: false,
    seen: false,
  })
  if (certificate) {
    if (!capability) return failed('certificate_failed', false)
    if (view.status === 'failed')
      return failed(view.reason === 'forbidden' ? 'certificate_locked' : 'certificate_failed')
    if (view.status === 'opening' && silent) return failed('silent')
  }
  // A host that cannot open activities: say so, and do not trap anyone. This reuses the
  // existing "content cannot be served" record; it is not a new way out.
  if (!capability)
    return {
      message: 'no_host',
      openLabel: null,
      openDisabled: true,
      busy: false,
      unavailable: true,
      escape: false,
      seen: false,
    }
  switch (view.status) {
    case 'embedding':
      if (silent)
        return {
          message: 'silent',
          openLabel: 'retry',
          openDisabled: false,
          busy: false,
          unavailable: false,
          escape: !mandatory,
          seen: false,
        }
      return {
        message: 'embedding',
        openLabel: null,
        openDisabled: true,
        busy: true,
        unavailable: false,
        escape: false,
        seen: false,
      }
    case 'embedded':
      // The file is on the sheet; the overlay stays one press away for a viewer that cannot show it.
      return {
        message: 'embedded',
        openLabel: open,
        openDisabled: false,
        busy: false,
        unavailable: false,
        escape: false,
        seen: false,
      }
    case 'embed_failed':
      // Translated above: never reached, and a view that is not understood is not a trap.
      return failed('forbidden')
    case 'opening':
      if (silent)
        return {
          message: 'silent',
          openLabel: 'retry',
          openDisabled: false,
          busy: false,
          unavailable: false,
          escape: !mandatory,
          seen: false,
        }
      return {
        message: 'hint',
        openLabel: 'opening',
        openDisabled: true,
        busy: true,
        unavailable: false,
        escape: false,
        seen: false,
      }
    case 'open':
      return {
        message: 'open',
        openLabel: open,
        openDisabled: true,
        busy: false,
        unavailable: false,
        escape: false,
        seen: false,
      }
    case 'seen':
      return {
        message: 'seen',
        openLabel: 'reopen',
        openDisabled: false,
        busy: false,
        unavailable: false,
        escape: false,
        seen: true,
      }
    case 'failed': {
      // The activity is gone or can never be opened here: nothing to retry. Not so for a
      // mandatory one the course says this student cannot see: it exists, and may open later.
      if (!(mandatory && hidden) && (view.reason === 'not_found' || view.reason === 'unsupported'))
        return {
          message: view.reason,
          openLabel: null,
          openDisabled: true,
          busy: false,
          unavailable: true,
          escape: false,
          seen: false,
        }
      // Forbidden may pass (a restriction opens, a hidden activity is shown): retry, and for an
      // optional step a way out.
      return {
        message: 'forbidden',
        openLabel: 'retry',
        openDisabled: false,
        busy: false,
        unavailable: false,
        escape: !mandatory,
        seen: false,
      }
    }
    case 'idle':
      return {
        message: 'hint',
        openLabel: open,
        openDisabled: false,
        busy: false,
        unavailable: false,
        escape: false,
        seen: false,
      }
  }
}
