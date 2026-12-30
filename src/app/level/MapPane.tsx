import { LazyHeatmapPanel } from '../../domains/heatmap/ui/index.ts'
import { completionNotices } from '../../domains/course-map/index.ts'
import { type ReactNode } from 'react'
import { TriangleAlert, RefreshCw, Flame } from 'lucide-react'
import { Button } from '../../components/ui/Button.tsx'
import { es } from '../../i18n/es.ts'
import type { Heat } from './useHeat.ts'
import type { Level } from './useLevel.ts'
import type { LevelEdits } from './useLevelEdits.ts'

// The map's place on the page: the notices above it and the preview's heat map over it.
export const MapPane = ({
  isEditor,
  immersive,
  notices,
  untrackedCount,
  moodleStatus,
  onRetryMoodle,
  saveErrorMessage,
  dismissSaveError,
  heat: { heatAvailable, heatOn, heatSteps, setHeatOverlay, setHeatWanted },
  cachedNoticeDismissed,
  setCachedNoticeDismissed,
  configureCompletion,
  children,
}: {
  isEditor: boolean
  immersive: boolean
  notices: ReturnType<typeof completionNotices>
  untrackedCount: number
  moodleStatus: Level['moodleStatus']
  onRetryMoodle: () => void
  heat: Heat
  cachedNoticeDismissed: boolean
  setCachedNoticeDismissed: (dismissed: boolean) => void
  configureCompletion: ((cmid: number) => void) | undefined
  children: ReactNode
} & Pick<LevelEdits, 'saveErrorMessage' | 'dismissSaveError'>) => {
  return (
    <div className="flex flex-1 overflow-hidden">
      <main
        className={`flex min-h-0 flex-1 flex-col overflow-hidden ${immersive ? '' : 'p-1 sm:p-1.5'}`}
      >
        {notices.courseDisabled && (
          <div
            role="status"
            className="border-soft mb-2 flex items-start gap-2 rounded-md bg-sun-tint px-3 py-2 text-sm font-semibold text-sun-dark"
          >
            <TriangleAlert size={18} strokeWidth={2.5} aria-hidden className="mt-0.5 shrink-0" />
            <span>{es.completion.disabledBanner}</span>
          </div>
        )}
        {notices.guidedWithUntracked && (
          <div
            role="alert"
            className="border-strong mb-2 flex items-start gap-2 rounded-md bg-danger-tint px-3 py-2 text-sm font-bold text-danger"
          >
            <TriangleAlert size={20} strokeWidth={2.5} aria-hidden className="mt-0.5 shrink-0" />
            <span>
              {es.completion.guidedWarning}{' '}
              <span className="font-semibold">
                {es.completion.guidedWarningCount(untrackedCount)}
              </span>
            </span>
          </div>
        )}
        {isEditor && (
          <p className="px-1 pb-1 text-xs font-semibold text-ink-soft">
            {es.publication.autosaveHint}
          </p>
        )}
        {moodleStatus === 'unavailable' && (
          <div
            role="alert"
            className="border-soft mb-3 flex items-center justify-between gap-3 rounded-md bg-sun-tint px-4 py-2 text-sm font-semibold text-sun-dark"
          >
            <span>{es.moodleBanner.unavailable}</span>
            <button
              type="button"
              onClick={onRetryMoodle}
              className="flex min-h-[44px] shrink-0 items-center gap-1 font-bold underline-offset-2 hover:underline"
            >
              <RefreshCw size={16} strokeWidth={2.5} />
              {es.moodleBanner.retry}
            </button>
          </div>
        )}
        {moodleStatus === 'cached' && !cachedNoticeDismissed && (
          <div className="border-soft mb-3 flex items-center justify-between gap-3 rounded-md bg-surface-muted px-4 py-2 text-xs font-semibold text-ink-soft">
            <span>{es.moodleBanner.cached}</span>
            <button
              type="button"
              onClick={() => setCachedNoticeDismissed(true)}
              className="min-h-[44px] font-bold underline-offset-2 hover:underline"
            >
              {es.app.dismiss}
            </button>
          </div>
        )}
        {saveErrorMessage && (
          <div
            role="alert"
            className="border-soft mb-3 flex items-center justify-between rounded-md bg-danger-tint px-4 py-2 text-sm font-semibold text-danger"
          >
            <span>{saveErrorMessage}</span>
            <button
              type="button"
              onClick={dismissSaveError}
              className="ml-4 min-h-[44px] font-bold underline-offset-2 hover:underline"
            >
              {es.app.dismiss}
            </button>
          </div>
        )}
        <div className="relative min-h-0 flex-1">
          {heatAvailable && !isEditor && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex w-[min(22rem,calc(100%-1.5rem))] flex-col items-start gap-2">
              {heatOn ? (
                <div className="pointer-events-auto w-full">
                  <LazyHeatmapPanel
                    steps={heatSteps}
                    onOverlay={setHeatOverlay}
                    onHide={() => setHeatWanted(false)}
                    onConfigure={configureCompletion}
                  />
                </div>
              ) : (
                // The editor's own header has the switch; the preview has no header.
                !isEditor && (
                  <Button
                    variant="surface"
                    size="sm"
                    className="pointer-events-auto"
                    aria-pressed={false}
                    onClick={() => setHeatWanted(true)}
                  >
                    <Flame size={16} strokeWidth={2.5} aria-hidden />
                    {es.heatmap.toggle}
                  </Button>
                )
              )}
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  )
}
