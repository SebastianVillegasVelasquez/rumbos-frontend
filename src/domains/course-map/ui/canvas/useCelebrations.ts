import type Konva from 'konva'
import { useHostOverlayOpen } from '../../../../shared/hostOverlay.ts'
import { useEffect, useRef, useState } from 'react'
import { konva } from '../../../../lib/konva.ts'
import type { MapCanvasProps } from '../types/course-props.types.ts'
import { toDesignSpace, type DesignSize } from '../../../../shared/coordinates.ts'
import { progressCounts } from '../../domain/progress.ts'
import { useAnimationQuality } from '../../../../fx/quality.ts'
import { COMPLETION, TRANSITIONS } from '../../../../fx/constants.ts'
import { prefersReducedMotion } from './reducedMotion.ts'

// The level's celebration, and a burst at each stop just completed.
export const useCelebrations = ({
  bubbles,
  getAvailability,
  view,
  tier,
  celebrate,
  holdCelebration = false,
  designSize,
  resetView,
}: {
  view: 'editor' | 'student'
  tier: ReturnType<typeof useAnimationQuality>['tier']
  designSize: DesignSize
  resetView: () => void
} & Pick<MapCanvasProps, 'bubbles' | 'getAvailability' | 'celebrate' | 'holdCelebration'>) => {
  const [showLevelComplete, setShowLevelComplete] = useState(false)
  const burstLayerRef = useRef<Konva.Layer>(null)
  const wasAllCompleteRef = useRef<boolean | null>(null)
  const overlayOpen = useHostOverlayOpen()

  // Level completion celebration: fires only on an observed live
  // transition into "every bubble complete" (never on first load, via the
  // null-initialized ref), pulls the camera back to show the whole map,
  // and shows a brief banner plus a one-shot particle burst sized by
  // quality tier.
  useEffect(() => {
    // Nothing starts under a host overlay or over a stop's badge; afterwards this runs
    // again and the transition is seen as live (the ref still holds the earlier value).
    if (overlayOpen || holdCelebration || bubbles.length === 0) return
    const allComplete = progressCounts(
      bubbles,
      (bubble) => getAvailability?.(bubble),
      view
    ).allComplete
    const wasAllComplete = wasAllCompleteRef.current
    wasAllCompleteRef.current = allComplete
    if (wasAllComplete === null || wasAllComplete || !allComplete) return
    if (tier === 'off' || prefersReducedMotion()) return

    resetView()
    // One-shot imperative reaction to an observed live transition (not
    // derived render state), so a direct setState here is correct.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowLevelComplete(true)
    const hideTimeout = window.setTimeout(
      () => setShowLevelComplete(false),
      COMPLETION.bannerDurationMs
    )

    const burstLayer = burstLayerRef.current
    const count = COMPLETION.celebration[tier]
    if (burstLayer && count > 0) {
      const centerX = designSize.width / 2
      const centerY = designSize.height / 2
      const palette = ['#ffd866', '#7de3a8', '#5ed3dd', '#ffffff']
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3
        const distance = 120 + Math.random() * 180
        const particle = new konva.Circle({
          x: centerX,
          y: centerY,
          radius: 3 + Math.random() * 3,
          fill: palette[i % palette.length],
          opacity: 1,
          listening: false,
        })
        burstLayer.add(particle)
        new konva.Tween({
          node: particle,
          x: centerX + Math.cos(angle) * distance,
          y: centerY + Math.sin(angle) * distance,
          opacity: 0,
          duration: TRANSITIONS.burstDurationS,
          easing: konva.Easings.EaseOut,
          onFinish: () => particle.destroy(),
        }).play()
      }
    }

    return () => window.clearTimeout(hideTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bubbles, tier, overlayOpen, holdCelebration])

  // A burst at each stop just completed, once the activity popup is gone.
  const celebratedRef = useRef(0)
  useEffect(() => {
    if (!celebrate || celebrate.key === celebratedRef.current || overlayOpen) return
    celebratedRef.current = celebrate.key
    const layer = burstLayerRef.current
    if (!layer || tier === 'off' || prefersReducedMotion()) return
    for (const bubble of bubbles) {
      if (bubble.activityId === null || !celebrate.cmids.includes(bubble.activityId)) continue
      const at = toDesignSpace({ x: bubble.x, y: bubble.y }, designSize)
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2
        const particle = new konva.Circle({
          ...at,
          radius: 4,
          fill: ['#ffc425', '#1f6b4f', '#ffffff'][i % 3],
          listening: false,
        })
        layer.add(particle)
        new konva.Tween({
          node: particle,
          x: at.x + Math.cos(angle) * 80,
          y: at.y + Math.sin(angle) * 80,
          opacity: 0,
          duration: TRANSITIONS.burstDurationS,
          easing: konva.Easings.EaseOut,
          onFinish: () => particle.destroy(),
        }).play()
      }
    }
  }, [celebrate, overlayOpen, bubbles, designSize, tier])
  return { showLevelComplete, burstLayerRef }
}
