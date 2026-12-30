import { useMemo, useRef } from 'react'
import { readResume, useResume } from '../../domains/hud/index.ts'
import type { MapInitialView } from '../../shared/model/maps.ts'
import { viewerStorage } from '../../shared/viewerStorage.ts'
import type { Level } from './useLevel.ts'

// Where the student left the camera on each level, kept as they move it.
export const useSavedView = (renderable: Level['renderable'], immersive: boolean) => {
  // The camera tagged with its level, for resuming (see useResume).
  const resumeViewRef = useRef<{ mapId: string; view: MapInitialView } | null>(null)
  const resumeCourseId = renderable?.moodleCourseId ?? null
  const resumeMapId = renderable?.id ?? null
  useResume({
    enabled: immersive && resumeMapId !== null,
    courseId: resumeCourseId,
    mapId: resumeMapId,
    viewRef: resumeViewRef,
  })
  // The camera the student had on this level, read once when it opens.
  const savedView = useMemo(
    () =>
      immersive && resumeCourseId !== null && resumeMapId !== null
        ? (readResume(viewerStorage(), resumeCourseId).views[resumeMapId] ?? null)
        : null,
    [immersive, resumeCourseId, resumeMapId]
  )

  return { savedView, resumeViewRef }
}
