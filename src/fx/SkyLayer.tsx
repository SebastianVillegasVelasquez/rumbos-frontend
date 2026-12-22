import { useEffect, useRef } from 'react'
import type Konva from 'konva'
import { konva, Layer } from '../lib/konva.ts'
import { sharedTicker } from '../features/course-map/viewport/ticker.ts'
import type { DesignSize } from '../features/course-map/coordinates.ts'
import type { QualityTier } from './quality.ts'

const BIRDS = [
  { x: 0.1, y: 0.12, speed: 0.045, scale: 1 },
  { x: 0.16, y: 0.16, speed: 0.045, scale: 0.7 },
  { x: 0.65, y: 0.3, speed: 0.032, scale: 0.85 },
]
const CLOUDS = [
  { x: 0.2, y: 0.06, speed: 0.008, scale: 1.3 },
  { x: 0.7, y: 0.18, speed: 0.012, scale: 0.9 },
]
const MARGIN = 160

// The sky of the student map: a few birds and clouds drifting left to right.
// Still (not drawn moving) when animations are off.
export const SkyLayer = ({ designSize, tier }: { designSize: DesignSize; tier: QualityTier }) => {
  const layerRef = useRef<Konva.Layer>(null)

  useEffect(() => {
    const layer = layerRef.current
    const stage = layer?.getStage()
    if (!layer || !stage) return

    const clouds = CLOUDS.map((c) => {
      const node = new konva.Group({ scaleX: c.scale, scaleY: c.scale, opacity: 0.55 })
      for (const [x, y, radius] of [
        [0, 6, 22],
        [26, -4, 30],
        [56, 6, 24],
      ])
        node.add(new konva.Circle({ x, y, radius, fill: '#ffffff' }))
      return { ...c, node, flaps: false }
    })
    const birds = BIRDS.map((b) => {
      const node = new konva.Line({
        points: [-12, 0, -5, -6, 0, 0, 5, -6, 12, 0],
        tension: 0.3,
        stroke: '#12284a',
        strokeWidth: 2.5,
        lineCap: 'round',
        scaleX: b.scale,
        scaleY: b.scale,
      })
      return { ...b, node, flaps: true }
    })
    const all = [...clouds, ...birds]
    for (const item of all) {
      item.node.position({ x: item.x * designSize.width, y: item.y * designSize.height })
      layer.add(item.node)
    }

    const unsubscribe =
      tier === 'off'
        ? undefined
        : sharedTicker.subscribe(stage, (frame) => {
            const span = designSize.width + MARGIN * 2
            for (const item of all) {
              const travelled = item.x * designSize.width + MARGIN + frame.time * item.speed
              item.node.x((travelled % span) - MARGIN)
              if (item.flaps)
                item.node.scaleY(item.scale * (0.55 + 0.45 * Math.sin(frame.time / 140)))
            }
            layer.batchDraw()
          })
    layer.batchDraw()

    return () => {
      unsubscribe?.()
      all.forEach((item) => item.node.destroy())
    }
  }, [designSize, tier])

  return <Layer ref={layerRef} listening={false} />
}
