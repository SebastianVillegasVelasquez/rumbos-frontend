import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  NO_CAPABILITIES,
  parseCapabilities,
  parseHostMessage,
  parsePreferences,
  toWireMessage,
} from './protocol.ts'

const state = {
  schemaVersion: 1,
  courseId: 7,
  generatedAt: '2026-01-01T00:00:00Z',
  sections: [],
  activities: [],
  unavailableCmids: [],
}
const init = (extra: Record<string, unknown> = {}) =>
  parseHostMessage({
    type: 'rumbos:host-init',
    v: 1,
    mode: 'student',
    locale: 'es',
    courseId: 7,
    courseName: null,
    userName: null,
    courseCompletedAt: null,
    assertion: 'a.b.c',
    state,
    ...extra,
  })

describe('Brújula and tour capabilities (contract v5.14)', () => {
  it('turn on only for exactly true', () => {
    assert.equal(parseCapabilities({ brujula: true, tour: true }).brujula, true)
    assert.equal(parseCapabilities({ brujula: true, tour: true }).tour, true)
    for (const value of ['true', 1, null, {}, undefined]) {
      assert.equal(parseCapabilities({ brujula: value, tour: value }).brujula, false)
      assert.equal(parseCapabilities({ brujula: value, tour: value }).tour, false)
    }
  })

  it('are off for a host that predates them', () => {
    assert.deepEqual(parseCapabilities(undefined), NO_CAPABILITIES)
    assert.equal(NO_CAPABILITIES.brujula, false)
    assert.equal(NO_CAPABILITIES.tour, false)
  })
})

describe('host preferences (contract v5.14)', () => {
  it('reads the tour version the user finished', () => {
    const message = init({ preferences: { mapTour: 2 } })
    assert.equal(message?.type === 'rumbos:host-init' && message.preferences.mapTour, 2)
  })

  it('reads 0 when the host sends nothing usable', () => {
    for (const value of [
      undefined,
      null,
      'x',
      {},
      { mapTour: -1 },
      { mapTour: 1.5 },
      { mapTour: '2' },
      { mapTour: 100 },
    ])
      assert.deepEqual(parsePreferences(value), { mapTour: 0 })
  })
})

describe('Brújula messages', () => {
  it('accepts host-brujula-closed and nothing else about it', () => {
    assert.deepEqual(parseHostMessage({ type: 'rumbos:host-brujula-closed', v: 1 }), {
      type: 'rumbos:host-brujula-closed',
      v: 1,
    })
    assert.equal(parseHostMessage({ type: 'rumbos:host-brujula-closed', v: 2 }), null)
  })

  it('sends brujula-open with no payload at all', () => {
    const message = toWireMessage({ type: 'rumbos:brujula-open', v: 1, url: 'https://x' } as never)
    assert.deepEqual(message, { type: 'rumbos:brujula-open', v: 1 })
  })
})

describe('tour-done', () => {
  it('carries only a version from 1 to 99', () => {
    assert.deepEqual(
      toWireMessage({ type: 'rumbos:tour-done', v: 1, version: 2, extra: 1 } as never),
      {
        type: 'rumbos:tour-done',
        v: 1,
        version: 2,
      }
    )
    for (const version of [0, -1, 100, 1.5, '2', NaN, undefined])
      assert.equal(toWireMessage({ type: 'rumbos:tour-done', v: 1, version } as never), null)
  })
})
