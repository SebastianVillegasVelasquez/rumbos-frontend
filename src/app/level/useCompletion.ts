import { useState } from 'react'
import {
  canConfigureCompletion,
  completionNotices,
  progressCounts,
  useCompletionNotices,
} from '../../domains/course-map/index.ts'
import {
  useEmbed,
  useHostCompletionEnabled,
  useHostSupportsActivitySettings,
} from '../../domains/embed/index.ts'
import type { RenderableBubble as Bubble } from '../../shared/model/bubbles.ts'
import { isContentBubble } from '../../shared/model/content.ts'
import type { Level } from './useLevel.ts'

// How far along the viewer is, and what the editor is told when Moodle does not track it.
export const useCompletion = ({
  level: { renderable, bubbles, moodle, resolvedByBubbleId },
  courseMapId,
  embed,
  isEditor,
  simulating,
  simCompleted,
  visiting,
}: {
  level: Level
  courseMapId: string | null
  embed: ReturnType<typeof useEmbed>
  isEditor: boolean
  simulating: boolean
  simCompleted: boolean
  visiting: (cmid: number) => boolean
}) => {
  // Content is information: always there, whatever Moodle says.
  const getAvailabilityForBubble = (bubble: Bubble) =>
    isContentBubble(bubble) || simCompleted
      ? 'available'
      : resolvedByBubbleId.get(bubble.id)?.availability
  const [celebrate, setCelebrate] = useState<{ key: number; cmids: number[] } | null>(null)
  useCompletionNotices({
    onCompleted: (cmids) => setCelebrate({ key: Date.now(), cmids }),
    levelKey: courseMapId,
    ready: !moodle.resolvedPending && !moodle.resolvedError,
    bubbles,
    // A teaser has no activity behind it, so its name is never spoken.
    nameOf: (bubble) => resolvedByBubbleId.get(bubble.id)?.activity?.name ?? null,
    // A simulation's made-up completions are nothing to tell anyone about.
    enabled: !isEditor && !simulating,
    visiting,
  })
  const progress = progressCounts(
    bubbles,
    getAvailabilityForBubble,
    isEditor ? 'editor' : 'student'
  )
  const mapMode = renderable?.settings.mode ?? 'explorative'
  // Editor: activities Moodle does not track (the host's v5.4 flags say whether
  // completion is on for the course and whether it can open the settings page).
  const completionEnabled = useHostCompletionEnabled()
  const supportsActivitySettings = useHostSupportsActivitySettings()
  const untrackedCount = isEditor
    ? bubbles.filter(
        (bubble) => bubble.tracked === false && getAvailabilityForBubble(bubble) !== 'missing'
      ).length
    : 0
  const notices = completionNotices({
    isEditor,
    embedded: Boolean(embed),
    completionEnabled,
    mode: mapMode,
    untrackedCount,
  })
  const configureCompletion =
    embed &&
    canConfigureCompletion({
      embedded: true,
      editorMode: embed.mode === 'editor',
      hostSpeaksV54: supportsActivitySettings,
    })
      ? (cmid: number) => embed.openActivitySettings(cmid)
      : undefined

  return {
    getAvailabilityForBubble,
    celebrate,
    progress,
    mapMode,
    untrackedCount,
    notices,
    configureCompletion,
  }
}
