import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseHostMessage } from './protocol.ts'

const base = { type: 'rumbos:host-display-prefs', v: 1, fontScale: 1.1, contrast: true }

describe('rumbos:host-display-prefs', () => {
  it('reads the text scale and the contrast mode', () => {
    assert.deepEqual(parseHostMessage(base), base)
  })

  it('reads that the site keeps its own bar in sight', () => {
    assert.deepEqual(parseHostMessage({ ...base, hostBar: true }), { ...base, hostBar: true })
    assert.deepEqual(parseHostMessage({ ...base, hostBar: 'yes' }), base)
  })

  it('rejects what could break the layout or is not the contract', () => {
    for (const bad of [{ fontScale: 0 }, { fontScale: 50 }, { fontScale: '1' }, { contrast: 1 }])
      assert.equal(parseHostMessage({ ...base, ...bad }), null)
  })
})
