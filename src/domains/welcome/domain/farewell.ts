import type { MapSettings } from '../../../shared/model/maps.ts'
import type { TrainerLevel } from '../../../shared/model/assessments.ts'
import type { WelcomeStep } from '../../../shared/model/welcome.ts'
import { isFinalStep, stageOf, type ClosingStatus } from '../../assessment/index.ts'
import { PLACEHOLDER } from './welcome.ts'

// The last screen of the closing: which level it ends and what it says. Pure.

export const LEVELS: readonly TrainerLevel[] = ['A1', 'A2', 'B1', 'B2']

export const nextLevelOf = (level: TrainerLevel): TrainerLevel | null =>
  LEVELS[LEVELS.indexOf(level) + 1] ?? null

// The level the map teaches: the author's word for the closing, else its training or exams.
// Null: a course that has no level, and so no farewell.
export const farewellLevel = (settings: MapSettings): TrainerLevel | null => {
  const own = settings.closing?.farewell?.level
  if (own) return own
  return settings.trainer && (settings.trainer.enabled || settings.assessments?.enabled)
    ? settings.trainer.level
    : null
}

export type FarewellMood = 'passed' | 'retry'

// Whether the student is sent on or encouraged to try again; null: nothing to say. With the
// attempts spent another screen explains what to do, and a final whose result is not known is
// neither congratulated nor lamented.
export const farewellMood = (
  status: ClosingStatus | null | undefined,
  steps: readonly WelcomeStep[]
): FarewellMood | null => {
  switch (stageOf(status)) {
    case 'passed_checkin':
    case 'final_passed':
      return 'passed'
    case 'final_ready':
    case 'final_locked':
      return 'retry'
    case 'exhausted':
      return null
    case 'unknown':
      return steps.some(isFinalStep) ? null : 'passed'
  }
}

export interface FarewellTexts {
  title: string
  message: string
}

// The author's words, else the level's own. They speak to who passed: the other screen keeps
// the app's.
export const farewellTexts = (
  settings: MapSettings,
  mood: FarewellMood,
  defaults: FarewellTexts,
  courseName: string
): FarewellTexts => {
  const own = mood === 'passed' ? settings.closing?.farewell : null
  const say = (text: string | null | undefined, otherwise: string) =>
    (text?.trim() || otherwise).split(PLACEHOLDER).join(courseName)
  return { title: say(own?.title, defaults.title), message: say(own?.message, defaults.message) }
}
