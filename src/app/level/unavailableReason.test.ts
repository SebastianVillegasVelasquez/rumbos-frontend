import assert from 'node:assert/strict'
import { it } from 'node:test'
import { es } from '../../i18n/es.ts'
import type { RenderableBubble } from '../../shared/model/bubbles.ts'
import type { ResolvedBubble } from '../../shared/model/moodle.ts'
import { unavailableReason } from './unavailableReason.ts'

const bubble = { id: 'b1', kind: 'activity', activityId: 7 } as unknown as RenderableBubble
const ready = { resolvedPending: false, resolvedError: false }
const resolved = (availability: string, activity: object = {}) =>
  ({ bubbleId: 'b1', availability, activity }) as unknown as ResolvedBubble

it('says why a bubble cannot be opened', () => {
  const reason = (availability: string, activity?: object) =>
    unavailableReason(bubble, ready, resolved(availability, activity), true)
  assert.equal(reason('available'), null)
  assert.equal(reason('unknown'), null)
  assert.equal(reason('hidden'), es.bubble.hiddenTooltipStudent)
  assert.equal(reason('missing'), es.bubble.unavailable)
  assert.equal(reason('restricted'), es.bubble.restricted)
  assert.equal(reason('restricted', { availabilityInfo: ' Desde el lunes ' }), 'Desde el lunes')
})

it('waits for Moodle, and says when it does not answer', () => {
  const pending = { resolvedPending: true, resolvedError: false }
  const failed = { resolvedPending: false, resolvedError: true }
  assert.equal(unavailableReason(bubble, pending, undefined, true), es.bubble.loadingActivity)
  assert.equal(unavailableReason(bubble, failed, undefined, true), es.bubble.activitiesUnavailable)
})

it('refuses an unsafe link only outside Moodle, where the app opens it itself', () => {
  const unsafe = resolved('available', { url: 'javascript:alert(1)' })
  assert.equal(unavailableReason(bubble, ready, unsafe, false), es.bubble.cannotOpen)
  assert.equal(unavailableReason(bubble, ready, unsafe, true), null)
})
