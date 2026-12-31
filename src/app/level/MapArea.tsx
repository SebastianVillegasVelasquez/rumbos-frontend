import { resolveImageUrl } from '../../domains/assets/index.ts'
import {
  type BubbleHeat,
  themePath as themedPath,
  publishBubbleLayout,
  progressCounts,
} from '../../domains/course-map/index.ts'
import { type MapCanvasControls, LazyMapCanvas } from '../../domains/course-map/ui/index.ts'
import { useEmbed } from '../../domains/embed/index.ts'
import { Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '../../shared/api/client.ts'
import type { RenderableBubble as Bubble } from '../../shared/model/bubbles.ts'
import type { MapInitialView } from '../../shared/model/maps.ts'
import { Button } from '../../components/ui/Button.tsx'
import { es } from '../../i18n/es.ts'
import type { ComponentProps, RefObject } from 'react'
import type { Level } from './useLevel.ts'
import type { LevelEdits } from './useLevelEdits.ts'

const Loading = ({ label }: { label: string }) => (
  <p className="flex items-center gap-2 text-sm text-ink-soft">
    <Loader2 size={16} className="animate-spin" />
    {label}
  </p>
)

// The 2D map, or why it is not there: loading, not found, failed or empty.
export const MapArea = ({
  level,
  edits: { updateBubble, deleteBubble, placeActivity },
  isEditor,
  hostStudentMode,
  showPublished,
  embed,
  guardCompact,
  progress,
  celebrate,
  holdCelebration,
  onOpenKeepsakes,
  controlsRef,
  configureCompletion,
  heat,
  savedView,
  onView,
  onNewContent,
  onEditContent,
  onBubbleClick,
  getUnavailableReason,
  getAvailability,
  focusBubbleId,
  onFocusHandled,
  onHome,
}: {
  level: Level
  edits: LevelEdits
  isEditor: boolean
  hostStudentMode: boolean
  showPublished: boolean
  embed: ReturnType<typeof useEmbed>
  guardCompact?: boolean
  progress: ReturnType<typeof progressCounts>
  controlsRef: RefObject<MapCanvasControls | null>
  configureCompletion: ((cmid: number) => void) | undefined
  heat: ReadonlyMap<string, BubbleHeat> | undefined
  savedView: MapInitialView | null
  onView: (mapId: string, view: MapInitialView) => void
  onNewContent: ((x: number, y: number) => void) | undefined
  onEditContent: (bubble: Bubble) => void
  onBubbleClick: (bubble: Bubble) => void
  onHome: () => void
} & Pick<
  ComponentProps<typeof LazyMapCanvas>,
  | 'celebrate'
  | 'holdCelebration'
  | 'onOpenKeepsakes'
  | 'getUnavailableReason'
  | 'getAvailability'
  | 'focusBubbleId'
  | 'onFocusHandled'
>) => {
  const { mapQuery, renderable, bubbles, siblingLevels, theme, themedSkins, getModname } = level
  const immersive = !isEditor
  if (mapQuery.isPending) {
    return <Loading label={es.app.loadingCourseMap} />
  }

  if (mapQuery.isError || !renderable) {
    const status = mapQuery.error instanceof ApiError ? mapQuery.error.status : null
    if (showPublished && status === 404) {
      // A link to a level that was never saved (404 not_published). An editor
      // seen in student mode is told how to set it up.
      const editorNeedsEditing = embed?.role === 'editor'
      return (
        <div className="space-y-3" role="status">
          <p className="font-heading text-lg font-semibold text-ink">
            {editorNeedsEditing ? es.embed.noSavedMap : es.student.levelUnavailable}
          </p>
          {!editorNeedsEditing && (
            <p className="text-sm text-ink-soft">{es.student.levelUnavailableHint}</p>
          )}
          <Button variant="secondary" onClick={onHome}>
            {es.app.backToHome}
          </Button>
        </div>
      )
    }
    if (status === 404) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-ink-soft">{es.app.courseMapNotFound}</p>
          <Button variant="secondary" onClick={onHome}>
            {es.app.createNewMap}
          </Button>
        </div>
      )
    }
    return (
      <div className="space-y-3">
        <p className="text-sm text-coral-dark">{es.app.courseMapLoadError}</p>
        <Button variant="secondary" onClick={() => void mapQuery.refetch()}>
          {es.app.retry}
        </Button>
      </div>
    )
  }

  if (hostStudentMode && bubbles.length === 0 && siblingLevels.length > 1) {
    return (
      <div className="space-y-3 p-4" role="status">
        <p className="font-heading text-lg font-semibold text-ink">{es.student.emptyLevel}</p>
        <p className="text-sm text-ink-soft">{es.student.emptyLevelHint}</p>
        <Button variant="secondary" onClick={onHome}>
          {es.app.backToHome}
        </Button>
      </div>
    )
  }

  return (
    <Suspense fallback={<Loading label={es.app.loadingCourseMap} />}>
      <LazyMapCanvas
        backgroundUrl={resolveImageUrl(renderable.imageUrl)}
        ariaLabel={
          progress.nothingTracked
            ? es.canvas.ariaLabelNoTracking(renderable.title)
            : es.canvas.ariaLabelWithProgress(renderable.title, progress.completed, progress.total)
        }
        bubbles={bubbles}
        editable={isEditor}
        studentMap={!isEditor}
        celebrate={celebrate}
        holdCelebration={holdCelebration}
        onOpenKeepsakes={onOpenKeepsakes}
        touchGuard={Boolean(embed)}
        controlsRef={controlsRef}
        onConfigureCompletion={
          configureCompletion
            ? (bubble) => {
                if (bubble.activityId !== null) configureCompletion(bubble.activityId)
              }
            : undefined
        }
        heat={heat}
        hideControls={immersive}
        compactGuard={guardCompact}
        fit={renderable.settings.fit}
        mapMode={renderable.settings.mode}
        key={renderable.id}
        initialView={savedView ?? renderable.settings.initialView}
        homeView={renderable.settings.initialView}
        intro={savedView ? 'none' : renderable.settings.intro}
        pathSettings={themedPath(renderable.settings.path, theme)}
        ambient={renderable.settings.ambient}
        onBubbleLayout={immersive && !isEditor ? publishBubbleLayout : undefined}
        onViewportChange={(view) => onView(renderable.id, view)}
        skins={themedSkins}
        defaultSkinId={renderable.defaultSkinId}
        skinRules={renderable.skinRules}
        onBubbleMove={(bubbleId, x, y) => updateBubble.mutate({ bubbleId, input: { x, y } })}
        onBubbleUpdate={(bubbleId, input) => updateBubble.mutate({ bubbleId, input })}
        onBubbleDelete={(bubbleId) => deleteBubble.mutate(bubbleId)}
        onContentDrop={onNewContent}
        onEditContent={onEditContent}
        onActivityDrop={placeActivity}
        onBubbleClick={onBubbleClick}
        getUnavailableReason={getUnavailableReason}
        getAvailability={getAvailability}
        getModnameForBubble={getModname}
        getResolvedActivity={(bubble) => level.resolvedByBubbleId.get(bubble.id)?.activity ?? null}
        focusBubbleId={focusBubbleId}
        onFocusHandled={onFocusHandled}
      />
    </Suspense>
  )
}
