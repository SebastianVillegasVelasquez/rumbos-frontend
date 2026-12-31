import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { RenderableBubble } from '../../../shared/model/bubbles.ts'
import { badgeNameOf, badgeOf, stopOrders } from './badge.ts'

const stop = (id: string, sequence: number, extra: Partial<RenderableBubble> = {}) =>
  ({ id, activityId: 1, sequence, icon: null, ...extra }) as RenderableBubble

it('numbers the stops along the route, without the content bubbles', () => {
  const content = { kind: 'content', activityId: null } as Partial<RenderableBubble>
  const orders = stopOrders([stop('c', 3), stop('info', 1, content), stop('a', 0)])
  assert.deepEqual(Object.fromEntries(orders), { a: 1, c: 2 })
})

it('draws the icon of the stop, or the one of its kind of activity', () => {
  const own = badgeOf(stop('a', 0, { icon: 'flag' }), 1, 'scorm')
  assert.equal(own.icon, badgeOf(stop('b', 1), 1, 'assign').icon)
  assert.notEqual(own.icon, badgeOf(stop('b', 1), 1, 'scorm').icon)
  // A quiz shows its question mark.
  assert.equal(badgeOf(stop('b', 1), 1, 'quiz').icon, null)
})

it('takes the name of the activity until the author writes another', () => {
  assert.equal(badgeNameOf(stop('a', 0), 'Passports at the dock'), 'Passports at the dock')
  const named = stop('a', 0, { stop: { badge: 'Pasaporte en regla' } })
  assert.equal(badgeNameOf(named, 'Passports at the dock'), 'Pasaporte en regla')
})
