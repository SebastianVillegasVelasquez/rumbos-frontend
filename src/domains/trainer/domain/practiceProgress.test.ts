import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { finishedActivities, progressBySkill } from './practiceProgress.ts'
import type { Catalog } from './types.ts'

const act = (id: string, skill: string, state: string, best_percent: number | null = null) => ({
  id,
  skill,
  state,
  best_percent,
})
const catalog = {
  enabled: true,
  preview: false,
  modules: [
    {
      lessons: [
        { activities: [act('a', 'grammar', 'finished', 75), act('b', 'listening', 'not_started')] },
      ],
    },
    {
      lessons: [
        {
          activities: [act('c', 'grammar', 'in_progress'), act('d', 'grammar', 'in_progress', 40)],
        },
      ],
    },
  ],
} as unknown as Catalog

describe('practice progress', () => {
  it('counts the finished activities of each skill, across lessons', () => {
    assert.deepEqual(progressBySkill(catalog), [
      { skill: 'grammar', completed: 2, total: 3 },
      { skill: 'listening', completed: 0, total: 1 },
    ])
  })

  it('keeps an activity finished once while it is practised again', () => {
    assert.deepEqual(
      finishedActivities(catalog).map((item) => item.id),
      ['a', 'd']
    )
  })

  it('is empty for a catalog with nothing to practise', () => {
    assert.deepEqual(progressBySkill({ enabled: false, preview: false }), [])
  })
})
