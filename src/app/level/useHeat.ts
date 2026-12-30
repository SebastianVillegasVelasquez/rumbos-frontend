import type { StepInput } from '../../domains/heatmap/index.ts'
import type { BubbleHeat } from '../../domains/course-map/index.ts'
import { useEmbed } from '../../domains/embed/index.ts'
import { useMemo, useState } from 'react'
import { isContentBubble } from '../../shared/model/content.ts'
import type { Level } from './useLevel.ts'

// The teacher's heat map: completion counts the host computes, drawn over the
// 2D map. Only an editor whose host is in editing mode (and so can answer);
// never for students. The numbers live in memory while it is on.
export const useHeat = ({
  embed,
  courseMapId,
  show3d,
  startsOn,
  bubbles,
  resolvedByBubbleId,
}: {
  embed: ReturnType<typeof useEmbed>
  courseMapId: string | null
  show3d: boolean
  startsOn: boolean
} & Pick<Level, 'bubbles' | 'resolvedByBubbleId'>) => {
  const heatAvailable =
    embed?.role === 'editor' && embed.mode === 'editor' && courseMapId !== null && !show3d
  const [heatWanted, setHeatWanted] = useState(() => startsOn)
  const heatOn = heatAvailable && heatWanted
  const [heatOverlay, setHeatOverlay] = useState<ReadonlyMap<string, BubbleHeat> | null>(null)
  const heatSteps = useMemo<StepInput[]>(
    () =>
      heatOn
        ? bubbles.flatMap((bubble) =>
            bubble.activityId === null || isContentBubble(bubble)
              ? []
              : [
                  {
                    bubbleId: bubble.id,
                    cmid: bubble.activityId,
                    name:
                      resolvedByBubbleId.get(bubble.id)?.activity?.name ?? `#${bubble.activityId}`,
                    sequence: bubble.sequence,
                  },
                ]
          )
        : [],
    [heatOn, bubbles, resolvedByBubbleId]
  )
  return { heatAvailable, heatOn, setHeatWanted, heatOverlay, setHeatOverlay, heatSteps }
}

export type Heat = ReturnType<typeof useHeat>
