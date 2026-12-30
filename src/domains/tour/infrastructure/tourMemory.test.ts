import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { doneVersion, rememberTour, shouldShowTour, type TourMemory } from './tourMemory.ts'
import { TOUR_VERSION } from '../domain/tourModel.ts'

const fakeStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  }
}
const withHost = (hostDone: number): TourMemory => ({
  hostRemembers: true,
  hostDone,
  storage: fakeStorage({ 'rumbos.tour.done': String(TOUR_VERSION) }),
})

describe('tour memory with a host that remembers', () => {
  it('shows the tour to a user who never finished it', () => {
    assert.equal(shouldShowTour(withHost(0)), true)
  })

  it('does not show it again to a user who finished this version', () => {
    assert.equal(shouldShowTour(withHost(TOUR_VERSION)), false)
  })

  it('shows a newer version once to someone who finished an older one', () => {
    assert.equal(shouldShowTour(withHost(TOUR_VERSION - 1)), true)
  })

  it('ignores what the browser says: another account in it has not seen the tour', () => {
    assert.equal(doneVersion(withHost(0)), 0)
  })

  it('reports the finished version to the host and writes nothing locally', () => {
    const memory = withHost(0)
    const reported: number[] = []
    const storage = memory.storage as ReturnType<typeof fakeStorage>
    storage.data = {}
    rememberTour(memory, (version) => reported.push(version))
    assert.deepEqual(reported, [TOUR_VERSION])
    assert.deepEqual(storage.data, {})
  })
})

describe('tour memory without a host that remembers', () => {
  it('uses the browser: not seen, then seen once remembered', () => {
    const storage = fakeStorage()
    const memory: TourMemory = { hostRemembers: false, hostDone: 0, storage }
    assert.equal(shouldShowTour(memory), true)
    const reported: number[] = []
    rememberTour(memory, (version) => reported.push(version))
    assert.deepEqual(reported, [])
    assert.equal(shouldShowTour(memory), false)
  })

  it('treats junk in the storage as never seen', () => {
    for (const junk of ['', 'x', '-1', '1.5'])
      assert.equal(
        shouldShowTour({
          hostRemembers: false,
          hostDone: 0,
          storage: fakeStorage({ 'rumbos.tour.done': junk }),
        }),
        true
      )
  })

  it('does not nag when the storage is blocked, and does not break when saving', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    const memory: TourMemory = { hostRemembers: false, hostDone: 0, storage: blocked }
    assert.equal(shouldShowTour(memory), false)
    assert.doesNotThrow(() => rememberTour(memory, () => {}))
    assert.equal(shouldShowTour({ ...memory, storage: null }), true)
  })
})
