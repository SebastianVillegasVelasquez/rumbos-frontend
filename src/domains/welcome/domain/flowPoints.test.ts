import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { flowPoints, readBonus, saveBonus } from './flowPoints.ts'

const memory = (initial: string | null = null) => {
  let value = initial
  return { getItem: () => value, setItem: (_: string, next: string) => void (value = next) }
}

describe('the points of a flow', () => {
  it('are the same after a reload', () => {
    const storage = memory()
    saveBonus(storage, 'video', 15)
    const before = flowPoints(new Set(['a', 'video']), {}, { video: 15 })
    assert.equal(before, 65)
    assert.equal(flowPoints(new Set(['a', 'video']), readBonus(storage), {}), before)
  })

  it('do not grow by playing the same step again', () => {
    assert.equal(flowPoints(new Set(['video']), { video: 15 }, { video: 10 }), 40)
    assert.equal(flowPoints(new Set(['video']), { video: 15 }, { video: 20 }), 45)
  })

  it('ignore a remembered bonus of a step that is not done', () => {
    assert.equal(flowPoints(new Set(), { video: 15 }, {}), 0)
  })

  it('keep the best bonus, and survive a storage that is broken or absent', () => {
    const storage = memory()
    saveBonus(storage, 'video', 15)
    saveBonus(storage, 'video', 5)
    assert.deepEqual(readBonus(storage), { video: 15 })
    assert.deepEqual(readBonus(memory('no json')), {})
    assert.deepEqual(readBonus(memory('null')), {})
    assert.deepEqual(readBonus(null), {})
    assert.doesNotThrow(() => saveBonus(null, 'video', 5))
  })
})
