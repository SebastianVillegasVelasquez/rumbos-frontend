import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseCapabilities, parseHostMessage, toWireMessage } from './protocol.ts'

const answer = (extra: Record<string, unknown> = {}) =>
  parseHostMessage({
    type: 'rumbos:host-next-level',
    v: 1,
    courseId: 12,
    available: true,
    name: ' Inglés A2 ',
    ...extra,
  })

describe('next level (contract v5.18)', () => {
  it('is on only for exactly true', () => {
    assert.equal(parseCapabilities({ nextLevel: true }).nextLevel, true)
    assert.equal(parseCapabilities({ nextLevel: 1 }).nextLevel, false)
    assert.equal(parseCapabilities({}).nextLevel, false)
  })

  it('reads the answer for a course, or for the chain, and drops an address', () => {
    const expected = { type: 'rumbos:host-next-level', v: 1, available: true, name: 'Inglés A2' }
    assert.deepEqual(answer({ url: 'https://evil.example' }), { ...expected, courseId: 12 })
    assert.deepEqual(answer({ courseId: null }), { ...expected, courseId: null })
  })

  it('refuses a malformed answer', () => {
    for (const bad of [{ courseId: 0 }, { courseId: '12' }, { available: 'yes' }, { name: 7 }])
      assert.equal(answer(bad), null, JSON.stringify(bad))
  })

  it('sends a course id or null, and nothing else', () => {
    for (const type of ['rumbos:request-next-level', 'rumbos:open-next-level'] as const) {
      assert.deepEqual(toWireMessage({ type, v: 1, courseId: null }), {
        type,
        v: 1,
        courseId: null,
      })
      assert.deepEqual(toWireMessage({ type, v: 1, courseId: 12 }), { type, v: 1, courseId: 12 })
      for (const courseId of [0, -1, 1.5])
        assert.equal(toWireMessage({ type, v: 1, courseId }), null)
    }
  })
})
