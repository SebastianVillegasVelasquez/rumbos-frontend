import { resolveImageUrl } from '../../domains/assets/index.ts'
import { useImageSize } from '../../domains/course-map/ui/index.ts'
import { preferredAspectRatio, useEmbed } from '../../domains/embed/index.ts'
import { useEffect } from 'react'
import type { Level } from './useLevel.ts'

// What the host is told about the open level.
export const useHostReports = ({
  embed,
  hostStudentMode,
  renderable,
  levelNotSaved,
  onlyLevelIsEmpty,
}: {
  embed: ReturnType<typeof useEmbed>
  hostStudentMode: boolean
} & Pick<Level, 'renderable' | 'levelNotSaved' | 'onlyLevelIsEmpty'>) => {
  // Contract v5.5: the ratio the host may size the area to, reported once the
  // level is on screen and again when the level (or its fit) changes.
  const backgroundSize = useImageSize(renderable ? resolveImageUrl(renderable.imageUrl) : null)
  const reportPreferredSize = hostStudentMode ? embed?.reportPreferredSize : undefined
  const levelFit = renderable?.settings.fit ?? null
  const aspectRatio = levelFit ? preferredAspectRatio(levelFit, backgroundSize) : null
  useEffect(() => {
    if (reportPreferredSize && aspectRatio !== null) reportPreferredSize(aspectRatio)
  }, [reportPreferredSize, aspectRatio])

  // Contract v5.5: a student who would see nothing is sent back to the standard
  // course content by the host. Only the student UI reports, and only once the
  // data is in (a failed or pending query says nothing about emptiness).
  const reportNoContent = hostStudentMode ? embed?.reportNoContent : undefined
  useEffect(() => {
    if (!reportNoContent) return
    if (levelNotSaved) reportNoContent('no_saved_map')
    else if (onlyLevelIsEmpty) reportNoContent('empty_map')
  }, [reportNoContent, levelNotSaved, onlyLevelIsEmpty])
}
