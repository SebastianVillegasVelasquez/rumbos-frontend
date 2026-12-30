import { Line, Circle } from '../../../../lib/konva.ts'
import type { MapSettings } from '../../../../shared/model/maps.ts'
import { isSegmentComplete } from '../../domain/path.ts'
import { PATH } from '../../../../fx/constants.ts'
import type { MapRoute } from './useMapRoute.ts'
import type { PathRefs } from './usePathAnimation.ts'

const PATH_DASH: Record<MapSettings['path']['style'], number[] | undefined> = {
  dashed: [PATH.dashLength, PATH.gapLength],
  dotted: [2, 7],
  solid: undefined,
}

// The path between the stops, its walked part, the stretch to the next stop and the light
// that travels it.
export const MapPath = ({
  pathSettings,
  route: { pathVisualStates, pathPoints, nextSegment },
  pathRef,
  completedPathRef,
  nextLineRef,
  travelerRef,
}: { pathSettings: MapSettings['path']; route: MapRoute } & PathRefs) =>
  pathSettings.visible &&
  pathPoints.length >= 4 && (
    <>
      <Line
        ref={pathRef}
        points={pathPoints}
        stroke={pathSettings.color ?? '#0e9aa7'}
        strokeWidth={4}
        dash={PATH_DASH[pathSettings.style]}
        lineCap="round"
        lineJoin="round"
        opacity={0.55}
      />
      {pathVisualStates.some(
        (state, i) => i > 0 && isSegmentComplete(pathVisualStates[i - 1], state)
      ) && (
        <Line
          ref={completedPathRef}
          points={pathPoints.slice(
            0,
            (pathVisualStates.findLastIndex((state) => state === 'complete') + 1) * 2
          )}
          stroke={pathSettings.color ?? '#2fbf71'}
          strokeWidth={4}
          dash={PATH_DASH[pathSettings.style]}
          lineCap="round"
          lineJoin="round"
          opacity={0.85}
        />
      )}
      {nextSegment && (
        <Line
          ref={nextLineRef}
          points={nextSegment}
          stroke="#ffffff"
          strokeWidth={5}
          dash={[2, 14]}
          lineCap="round"
        />
      )}
      <Circle
        ref={travelerRef}
        radius={5}
        fill="#ffffff"
        shadowColor="#ffd866"
        shadowBlur={8}
        shadowOpacity={0.9}
        visible={false}
      />
    </>
  )
