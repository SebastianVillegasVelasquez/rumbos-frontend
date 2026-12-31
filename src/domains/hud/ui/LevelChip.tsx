import type { ProgressCounts } from '../../course-map/index.ts'
import { es } from '../../../i18n/es.ts'
import type { HudMetrics } from '../../../shared/hud/metrics.ts'
import { inset } from './inset.ts'

// Which level this is and how far along the student is.
export const LevelChip = ({
  levelTitle,
  levelPosition,
  progress,
  metrics,
  covered,
}: {
  levelTitle: string
  levelPosition: { index: number; count: number } | null
  progress: ProgressCounts
  metrics: HudMetrics
  covered: boolean
}) => {
  // The title gives way (with an ellipsis) so the progress is never cut off.
  const chipProgress = progress.nothingTracked
    ? es.hud.chipNoTracking
    : progress.total > 0
      ? es.hud.chipProgress(progress.completed, progress.total)
      : null
  return (
    <div
      className="hud-chip pointer-events-none absolute z-10 rounded-md px-3 py-1.5 text-white"
      data-hud-edge={metrics.chipOnTop ? 'top' : 'bottom'}
      inert={covered}
      style={{
        ...(covered && { visibility: 'hidden' }),
        background: 'var(--hud-scrim)',
        maxWidth: metrics.chipMaxWidth,
        ...(metrics.chipOnTop
          ? { top: inset('top'), left: metrics.chipCenter, transform: 'translateX(-50%)' }
          : {
              left: inset('left'),
              bottom: `calc(${inset('bottom')} + ${metrics.rects.guard ? '52px' : '0px'})`,
            }),
      }}
    >
      {levelPosition && (
        <span className="block text-xs font-semibold">
          {es.hud.levelPosition(levelPosition.index, levelPosition.count)}
        </span>
      )}
      <span className="flex gap-1 text-sm font-bold" title={levelTitle}>
        <span className="min-w-0 truncate">{levelTitle}</span>
        {chipProgress && <span className="shrink-0">{chipProgress}</span>}
      </span>
    </div>
  )
}
