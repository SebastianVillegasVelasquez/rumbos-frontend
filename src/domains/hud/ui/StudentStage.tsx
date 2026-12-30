import type { ContinueAction } from '../domain/continueAction.ts'
import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { subscribeHostBrujulaClosed, subscribeHostTutorClosed } from '../../embed/index.ts'
import type { ProgressCounts } from '../../course-map/index.ts'
import { GuidedTour } from '../../tour/ui/index.ts'
import { useTourControl, type TourMemory } from '../../tour/index.ts'
import { PANEL_WIDTH } from '../../quests/ui/index.ts'
import { ArrowLeft } from 'lucide-react'
import {
  GAP,
  GUTTER,
  TOUCH_TARGET,
  hudMetrics,
  type HudMetrics,
} from '../../../shared/hud/metrics.ts'
import { HUD_MENU_BUTTON_ID, focusHudControl } from '../../../shared/hud/ids.ts'
import { useIdleDim } from '../application/useIdleDim.ts'
import { useHudInsets } from '../application/useHudInsets.ts'
import { useStageSize } from '../application/useStageSize.ts'
import { isCoarsePointer } from '../infrastructure/pointer.ts'
import { ContinueButton } from './ContinueButton.tsx'
import { HudMenu } from './HudMenu.tsx'
import { HudTools, type HudToolsProps } from './HudTools.tsx'
import { LevelChip } from './LevelChip.tsx'
import { inset } from './inset.ts'
import {
  BRUJULA_BUTTON_ID,
  TUTOR_BUTTON_ID,
  type BrujulaEntry,
  type ClosingEntry,
  type FarewellEntry,
  type SuitcaseEntry,
  type TrainerEntry,
  type TutorEntry,
} from './hudEntries.ts'

interface StudentStageProps extends HudToolsProps {
  levelTitle: string
  levelPosition: { index: number; count: number } | null
  progress: ProgressCounts
  // Absent when the course has a single level.
  onOpenLevels?: () => void
  onToggleQuests: () => void
  trainer?: TrainerEntry | null
  tutor?: TutorEntry | null
  brujula?: BrujulaEntry | null
  closing?: ClosingEntry | null
  farewell?: FarewellEntry | null
  suitcase?: SuitcaseEntry | null
  // The trainer's stage, while it is open: drawn over the map, the HUD behind it inert.
  overlay?: ReactNode
  // The 3D world is on screen: tell its page what the HUD covers.
  reportInsets?: boolean
  // The welcome curtain, while it is up. The map is not mounted behind it (its
  // intro plays when the curtain closes), the HUD is inert and the first-run
  // marks wait.
  curtain?: ReactNode
  // "Ver bienvenida" in Ajustes; absent when the map has no welcome to show.
  onShowWelcome?: (() => void) | null
  continueAction: ContinueAction
  // An editor looking at the student view: the way back to editing.
  exitPreview: { label: string; onExit: () => void } | null
  // Misiones: the button toggles it, the panel itself is drawn by the caller
  // inside the stage (a side panel, or a bottom sheet when `compact`).
  // The guided tour: it starts by itself the first time for real students (never an editor's
  // preview), and again when asked for. `tourHidden`: something else has the screen.
  tourEligible: boolean
  tourHidden: boolean
  tourMemory: TourMemory
  reportTourDone: (version: number) => void
  questsOpen: boolean
  questsPanel: (layout: { compact: boolean; bottomOffset: string }) => ReactNode
  embedded: boolean
  children: (layout: Pick<HudMetrics, 'guardCompact'>) => ReactNode
}

// The student's stage: the map fills the screen and every control floats at an
// edge. The top-right corner stays empty on purpose; the host puts its exit
// control there in fullscreen. Placement rules live in metrics.ts, where a test
// checks them across screen sizes.
export const StudentStage = ({
  levelTitle,
  levelPosition,
  progress,
  onOpenLevels,
  onToggleQuests,
  trainer = null,
  tutor = null,
  brujula = null,
  closing = null,
  farewell = null,
  suitcase = null,
  overlay = null,
  view,
  zoom,
  audio,
  onEnterFullscreen,
  continueAction,
  exitPreview,
  tourEligible,
  tourHidden,
  tourMemory,
  reportTourDone,
  questsOpen,
  questsPanel,
  embedded,
  reportInsets = false,
  curtain = null,
  onShowWelcome = null,
  children,
}: StudentStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const { width, height } = useStageSize(stageRef)
  const dimmed = useIdleDim(questsOpen)
  const tourRunning = useTourControl().running
  useHudInsets(stageRef, reportInsets)

  // The host closed the tutor it opened: the button gets focus back.
  useEffect(() => subscribeHostTutorClosed(() => focusHudControl(TUTOR_BUTTON_ID)), [])
  // The same for Brújula's panel, which the host minimized.
  useEffect(
    () => subscribeHostBrujulaClosed(() => focusHudControl(BRUJULA_BUTTON_ID, HUD_MENU_BUTTON_ID)),
    []
  )

  // The toast stack would sit on top of "Continuar".
  useEffect(() => {
    document.documentElement.style.setProperty('--hud-toast-lift', '4rem')
    return () => {
      document.documentElement.style.removeProperty('--hud-toast-lift')
    }
  }, [])

  const metrics = hudMetrics({
    width,
    height,
    guardsTouch: embedded && isCoarsePointer(),
    hasPreviewPill: Boolean(exitPreview),
  })

  // An open bottom sheet owns the lower part of the screen: what it covers is
  // hidden and out of the tab order. An open side panel pushes the chip and the
  // preview pill to its right instead.
  const sheetOpen = questsOpen && metrics.compact
  const panelOffset = questsOpen && !metrics.compact ? PANEL_WIDTH + 2 * GUTTER : 0
  const coveredStyle = sheetOpen ? ({ visibility: 'hidden' } as const) : undefined

  return (
    <div ref={stageRef} className="relative h-full w-full" data-hud-dim={dimmed}>
      {curtain ? null : children({ guardCompact: metrics.guardCompact })}
      {curtain}

      <div className="contents" inert={curtain !== null || overlay !== null || tourRunning}>
        <HudMenu
          metrics={metrics}
          onOpenLevels={onOpenLevels}
          onToggleQuests={onToggleQuests}
          questsOpen={questsOpen}
          trainer={trainer}
          tutor={tutor}
          brujula={brujula}
          closing={closing}
          farewell={farewell}
          suitcase={suitcase}
          onShowWelcome={onShowWelcome}
        />

        <LevelChip
          levelTitle={levelTitle}
          levelPosition={levelPosition}
          progress={progress}
          metrics={metrics}
          covered={sheetOpen}
        />

        {exitPreview && (
          <Button
            variant="secondary"
            size="sm"
            dense
            className="hud-dimmable pointer-events-auto absolute z-10"
            data-hud-edge="left"
            inert={sheetOpen}
            style={{
              ...coveredStyle,
              left: panelOffset || inset('left'),
              top: metrics.rects.pill?.y,
              maxWidth: metrics.pillMaxWidth,
            }}
            onClick={exitPreview.onExit}
          >
            <ArrowLeft size={16} strokeWidth={2.5} aria-hidden className="shrink-0" />
            <span className="min-w-0 truncate">{exitPreview.label}</span>
          </Button>
        )}

        <HudTools
          metrics={metrics}
          covered={sheetOpen}
          view={view}
          zoom={zoom}
          audio={audio}
          onEnterFullscreen={onEnterFullscreen}
        />

        {continueAction.kind !== 'none' && (
          <ContinueButton action={continueAction} metrics={metrics} covered={sheetOpen} />
        )}
        {questsPanel({
          compact: metrics.compact,
          // Clear of the bottom row (chip, Continuar, "Mover el mapa").
          bottomOffset: `calc(${inset('bottom')} + ${TOUCH_TARGET + 2 * GAP + (metrics.rects.guard ? TOUCH_TARGET + GAP : 0)}px)`,
        })}
      </div>
      {curtain === null && (
        <GuidedTour
          eligible={tourEligible}
          hidden={tourHidden || questsOpen}
          memory={tourMemory}
          reportDone={reportTourDone}
          stageRef={stageRef}
          controls={{
            levels: Boolean(onOpenLevels),
            trainer: trainer !== null,
            tutor: tutor?.kind === 'ready',
            brujula: brujula !== null,
            zoom: zoom !== null && zoom !== undefined,
            view: view !== null && view !== undefined,
            fullscreen: onEnterFullscreen !== null,
            music: audio !== null,
            continueButton: continueAction.kind === 'continue',
          }}
        />
      )}
      {overlay}
    </div>
  )
}
