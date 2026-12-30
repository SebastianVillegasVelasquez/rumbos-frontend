import { ScrollRegion } from '../../domains/editor-shell/ui/index.ts'
import type { SectionId } from '../../domains/editor-shell/index.ts'
import { LazyHeatmapPanel } from '../../domains/heatmap/ui/index.ts'
import {
  ActivitiesOverviewBody,
  CourseLevels,
  LazyActivitySidebar,
} from '../../domains/course-map/ui/index.ts'
import { Flame } from 'lucide-react'
import { Button } from '../../components/ui/Button.tsx'
import { es } from '../../i18n/es.ts'
import { LazyTransferMenu } from '../../domains/transfer/ui/index.ts'
import type { ComponentProps, ReactNode } from 'react'
import type { ViewMode } from '../shell/viewMode.ts'
import type { Heat } from './useHeat.ts'
import type { Level } from './useLevel.ts'
import type { LevelEdits } from './useLevelEdits.ts'

// What each section of the editor's rail shows besides the map. Not a component: the
// shell wants one panel per section, and none where a section is not available.
export const editorSections = ({
  level: { renderable, bubbles, activities, moodle, moodleCourseId, levelTitleById },
  edits: { pendingActivityIds, placeFromList },
  heat: { heatAvailable, heatOn, heatSteps, setHeatOverlay, setHeatWanted },
  courseMapId,
  section,
  setSection,
  viewMode,
  openLevel,
  onAddContent,
  appearance,
  getAvailability,
  onSelectBubble,
  configureCompletion,
}: {
  level: Level
  edits: LevelEdits
  heat: Heat
  courseMapId: string | null
  section: SectionId
  setSection: (section: SectionId) => void
  viewMode: ViewMode
  openLevel: (id: string) => void
  onAddContent: (() => void) | undefined
  appearance: ReactNode
  configureCompletion: ((cmid: number) => void) | undefined
} & Pick<ComponentProps<typeof ActivitiesOverviewBody>, 'getAvailability' | 'onSelectBubble'>) => {
  const sidebarProps = {
    activities,
    pendingActivityIds,
    isLoading: moodle.activitiesPending,
    error: moodle.activitiesError,
    onRetry: moodle.refetchActivities,
    currentCourseMapId: courseMapId ?? undefined,
    levelTitleById,
    sectionFilter: renderable?.moodleSectionId ?? null,
    onAddContent,
  }
  return {
    activities: (
      <ScrollRegion memoryKey="activities" active={section === 'activities'} className="p-3 sm:p-4">
        <LazyActivitySidebar
          {...sidebarProps}
          onPlace={placeFromList}
          className="flex min-w-0 flex-col"
        />
      </ScrollRegion>
    ),
    levels:
      moodleCourseId !== null ? (
        <ScrollRegion memoryKey="levels" active={section === 'levels'} className="p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <LazyTransferMenu moodleCourseId={moodleCourseId} onOpenLevel={openLevel} />
          </div>
          <CourseLevels
            embedded
            moodleCourseId={moodleCourseId}
            viewMode={viewMode}
            onOpenLevel={openLevel}
          />
        </ScrollRegion>
      ) : null,
    heat: heatAvailable ? (
      <ScrollRegion memoryKey="heat" active={section === 'heat'} className="p-3 sm:p-4">
        {heatOn ? (
          <LazyHeatmapPanel
            steps={heatSteps}
            onOverlay={setHeatOverlay}
            onHide={() => {
              setHeatWanted(false)
              setSection('map')
            }}
            onConfigure={configureCompletion}
          />
        ) : (
          <Button variant="surface" size="sm" onClick={() => setHeatWanted(true)}>
            <Flame size={16} strokeWidth={2.5} aria-hidden />
            {es.heatmap.toggle}
          </Button>
        )}
      </ScrollRegion>
    ) : null,
    appearance,
    summary: (
      <ScrollRegion memoryKey="summary" active={section === 'summary'} className="p-3 sm:p-4">
        <ActivitiesOverviewBody
          bubbles={bubbles}
          activities={activities}
          mode={renderable?.settings.mode ?? 'explorative'}
          view="editor"
          getAvailability={getAvailability}
          onSelectBubble={onSelectBubble}
          onConfigureCompletion={configureCompletion}
        />
      </ScrollRegion>
    ),
  }
}
