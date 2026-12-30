import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { Activity, ResolvedCourseMap } from '../../../shared/model/moodle.ts'
import { nameWithoutCode, withoutCodes } from './activityCodes.ts'

describe('nameWithoutCode', () => {
  for (const [name, expected] of [
    ['Passports at the dock [M1E1S1]', 'Passports at the dock'],
    ['The town map [M10E3S12] ', 'The town map'],
    ['Liam’s report', 'Liam’s report'],
    ['Lectura [opcional]', 'Lectura [opcional]'],
    ['[M1E1S1] al comienzo', '[M1E1S1] al comienzo'],
    // Nothing would be left: the code is better than a stop with no name.
    ['[M1E1S1]', '[M1E1S1]'],
  ])
    it(name, () => assert.equal(nameWithoutCode(name), expected))
})

describe('withoutCodes', () => {
  const activity = { activityId: 73, name: 'The town map [M3E3S1]' } as Activity

  it('cleans the list and the stops, and leaves the source as it was', () => {
    const resolved: ResolvedCourseMap = {
      moodleStatus: 'live',
      bubbles: [
        { bubbleId: 'a', availability: 'available', activity },
        { bubbleId: 'b', availability: 'missing', activity: null },
      ],
    }
    const clean = withoutCodes({ activities: [activity], resolved })
    assert.equal(clean.activities[0].name, 'The town map')
    assert.deepEqual(
      clean.resolved?.bubbles.map((bubble) => bubble.activity?.name),
      ['The town map', undefined]
    )
    assert.equal(activity.name, 'The town map [M3E3S1]')
  })

  it('waits for Moodle like its source', () => {
    assert.equal(withoutCodes({ activities: [], resolved: undefined }).resolved, undefined)
  })
})
