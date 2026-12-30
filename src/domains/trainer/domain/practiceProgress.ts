import type { Catalog, CatalogActivity, Skill } from './types.ts'

// "Mi progreso", worked out from the catalog: it carries each activity's skill, state and best
// result. `GET /trainer/progress` counts by lesson only, which is not what the screen shows.

const activitiesOf = (catalog: Catalog): CatalogActivity[] =>
  (catalog.modules ?? []).flatMap((module) => module.lessons.flatMap((lesson) => lesson.activities))

// Practised again after a first finish, an activity reads as in progress: its best result
// still says it was finished once.
const isFinished = (activity: CatalogActivity): boolean =>
  activity.state === 'finished' || (activity.best_percent ?? null) !== null

export interface SkillProgress {
  skill: Skill
  completed: number
  total: number
}

// One entry per skill the catalog practises, in the catalog's order.
export const progressBySkill = (catalog: Catalog): SkillProgress[] => {
  const skills = new Map<Skill, SkillProgress>()
  for (const activity of activitiesOf(catalog)) {
    const entry = skills.get(activity.skill) ?? { skill: activity.skill, completed: 0, total: 0 }
    entry.total += 1
    if (isFinished(activity)) entry.completed += 1
    skills.set(activity.skill, entry)
  }
  return [...skills.values()]
}

export const finishedActivities = (catalog: Catalog): CatalogActivity[] =>
  activitiesOf(catalog).filter(isFinished)
