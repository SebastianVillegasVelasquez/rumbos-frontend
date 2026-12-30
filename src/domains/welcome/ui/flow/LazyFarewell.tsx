import { lazy, Suspense } from 'react'
import { esFarewell } from '../../../../i18n/farewell.es.ts'
import type { MapSettings } from '../../../../shared/model/maps.ts'
import { useNextLevel, type NextLevel } from '../../application/useNextLevel.ts'
import {
  farewellLevel,
  farewellTexts,
  nextLevelOf,
  type FarewellMood,
} from '../../domain/farewell.ts'

const FarewellScreen = lazy(() => import('./FarewellScreen.tsx'))

// What the editor's preview shows: the button as a student who can enter sees it. It goes nowhere.
const SAMPLE: NextLevel = { available: true, name: '', going: false, failed: false, go: () => {} }

// The last screen of the closing, for a map's settings. Nothing when the map has no level.
export const LazyFarewell = ({
  settings,
  mood,
  courseName,
  onClose,
  sample = false,
}: {
  settings: MapSettings
  mood: FarewellMood
  courseName: string
  onClose: () => void
  sample?: boolean
}) => {
  const level = farewellLevel(settings)
  const leads = level !== null && mood === 'passed' && nextLevelOf(level) !== null
  const next = useNextLevel(settings.closing?.farewell?.nextCourseId ?? null, leads && !sample)
  if (level === null) return null
  const defaults = mood === 'passed' ? esFarewell.passed[level] : esFarewell.retry
  return (
    <Suspense fallback={<div className="absolute inset-0 z-50 bg-ink" />}>
      <FarewellScreen
        level={level}
        mood={mood}
        texts={farewellTexts(settings, mood, defaults, courseName)}
        next={sample && leads ? SAMPLE : next}
        onClose={onClose}
      />
    </Suspense>
  )
}
