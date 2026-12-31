import { StudentStage, SUITCASE_BUTTON_ID } from '../../domains/hud/ui/index.ts'
import { QUESTS_BUTTON_ID } from '../../domains/quests/ui/index.ts'
import {
  useEmbed,
  getHostTour,
  useHostBrujulaAvailable,
  useHostTutorAvailable,
} from '../../domains/embed/index.ts'
import { LazyStopVisitScreen } from '../../domains/stops/ui/index.ts'
import { MAP_SUITCASE_ID } from '../../domains/suitcase/ui/index.ts'
import { LazyBagDialog } from '../../domains/welcome/ui/index.ts'
import {
  simAllDone,
  simAttempt,
  failureText,
  routeInstructionsText,
} from '../../domains/assessment/index.ts'
import { JourneySimulator, ClosingCard, RouteCard } from '../../domains/assessment/ui/index.ts'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { focusHudControl } from '../../shared/hud/ids.ts'
import { viewerStorage } from '../../shared/viewerStorage.ts'
import type { Activity } from '../../shared/model/moodle.ts'
import { es } from '../../i18n/es.ts'
import type { ComponentProps } from 'react'
import { stageOverlay } from './stageOverlay.tsx'
import type { ExitPreview } from '../shell/viewMode.ts'
import type { Journey } from './useJourney.ts'
import type { Level } from './useLevel.ts'
import type { Simulation } from './useSimulation.ts'
import type { Stops } from './useStops.ts'
import type { TrainerEntry } from './useTrainerEntry.ts'

type StageProps = ComponentProps<typeof StudentStage>

// A level as a student sees it: the immersive stage, and the cards and dialogs of the
// way to the closing.
export const StudentView = ({
  renderable,
  level: { siblingLevels, currentLevelIndex },
  embed,
  exitPreview,
  isFullscreen,
  hostCourseName,
  trainer,
  simulation,
  journey,
  contentOpen,
  stops,
  previewedActivity,
  setPreviewedActivity,
  openActivity,
  onHome,
  progress,
  questsOpen,
  onToggleQuests,
  questsPanel,
  view,
  zoom,
  show3d,
  curtain,
  onShowWelcome,
  audio,
  continueAction,
  children,
}: {
  renderable: NonNullable<Level['renderable']>
  level: Level
  embed: ReturnType<typeof useEmbed>
  exitPreview: ExitPreview
  isFullscreen: boolean
  hostCourseName: string | null | undefined
  trainer: TrainerEntry
  simulation: Simulation
  journey: Journey
  // A content bubble is being read.
  contentOpen: boolean
  stops: Stops
  previewedActivity: Activity | null
  setPreviewedActivity: (activity: Activity | null) => void
  openActivity: (activity: Activity) => void
  onHome: () => void
  show3d: boolean
} & Pick<
  StageProps,
  | 'progress'
  | 'questsOpen'
  | 'onToggleQuests'
  | 'questsPanel'
  | 'view'
  | 'zoom'
  | 'curtain'
  | 'onShowWelcome'
  | 'audio'
  | 'continueAction'
  | 'children'
>) => {
  const { sim, updateSim, closingOpen, setClosingOpen } = simulation
  const {
    closingSteps,
    certificates,
    studentJourney,
    keepsakes,
    bag,
    suitcaseOpen,
    setSuitcaseOpen,
    simRules,
    simWelcome,
    closingStatus,
    simOffered,
    startSimulation,
    resetSimulation,
    exitSimulation,
    journeySteps,
    journeyBlocked,
    showClosingCard,
    showRouteCard,
    simFailed,
    stageTaken,
    editorSeesClosing,
    dismissRoute,
    openFarewell,
  } = journey
  // A stop is being entered or left: the cards of the journey wait for the map.
  const visiting = stops.current !== null
  const tutorAvailable = useHostTutorAvailable()
  const brujulaAvailable = useHostBrujulaAvailable()
  return (
    <>
      <StudentStage
        levelTitle={renderable.title}
        levelPosition={
          siblingLevels.length > 1 && currentLevelIndex !== -1
            ? { index: currentLevelIndex + 1, count: siblingLevels.length }
            : null
        }
        progress={progress}
        onOpenLevels={siblingLevels.length > 1 ? onHome : undefined}
        tourEligible={!exitPreview && !contentOpen && !stageTaken}
        tourHidden={
          showClosingCard ||
          showRouteCard ||
          journeyBlocked ||
          stageTaken ||
          contentOpen ||
          visiting
        }
        tourMemory={{
          hostRemembers: getHostTour().remembers,
          hostDone: getHostTour().done,
          storage: viewerStorage(),
        }}
        reportTourDone={(version) => embed?.reportTourDone(version)}
        questsOpen={questsOpen}
        onToggleQuests={onToggleQuests}
        trainer={trainer.entry}
        tutor={
          embed && tutorAvailable
            ? { kind: 'ready', onOpen: embed.openTutor }
            : embed && exitPreview
              ? { kind: 'not-enabled' }
              : null
        }
        brujula={embed && brujulaAvailable ? { onOpen: embed.openBrujula } : null}
        suitcase={
          studentJourney && bag.length > 0
            ? { count: bag.length, total: keepsakes.length, onOpen: () => setSuitcaseOpen(true) }
            : null
        }
        closing={
          editorSeesClosing && journeySteps.length > 0
            ? { onOpen: () => setClosingOpen(true) }
            : null
        }
        farewell={openFarewell ? { onOpen: openFarewell } : null}
        overlay={
          visiting
            ? null
            : stageOverlay({
                renderable,
                trainer,
                simulation,
                journey,
                exitPreview,
                hostCourseName,
              })
        }
        questsPanel={questsPanel}
        view={view}
        zoom={zoom}
        reportInsets={show3d}
        curtain={curtain}
        onShowWelcome={onShowWelcome}
        audio={audio}
        onEnterFullscreen={embed && !isFullscreen ? () => embed.requestFullscreen(true) : null}
        continueAction={continueAction}
        exitPreview={exitPreview}
        embedded={Boolean(embed)}
      >
        {children}
      </StudentStage>
      {stops.current && (
        <LazyStopVisitScreen
          {...stops.current}
          cornerTaken={isFullscreen}
          camera={stops.camera}
          spotOf={stops.spotOf}
          suitcaseId={MAP_SUITCASE_ID}
          onStart={stops.onStart}
          onOpen={stops.onOpen}
          onClose={stops.onClose}
          onWon={stops.onWon}
        />
      )}
      {simOffered && (
        <JourneySimulator
          state={sim}
          rules={simRules}
          addedCheckin={simWelcome.addedCheckin}
          hasClosing={closingSteps.length > 0}
          closingOpen={closingOpen}
          onStart={startSimulation}
          onAllDone={() => updateSim((state) => simAllDone(state, simRules))}
          onAttempt={(outcome) => updateSim((state) => simAttempt(state, outcome, simRules))}
          onReset={resetSimulation}
          onExit={exitSimulation}
        />
      )}
      {closingStatus && showClosingCard && !visiting && (
        <ClosingCard
          status={closingStatus}
          failure={
            simFailed === null
              ? null
              : failureText(renderable.settings, {
                  attempt: simFailed,
                  max: simRules.finalMaxAttempts,
                  threshold: simRules.policy.pass_percent,
                })
          }
          onOpen={() => setClosingOpen(true)}
        />
      )}
      <LazyBagDialog
        open={suitcaseOpen && bag.length > 0}
        onOpenChange={(open) => {
          setSuitcaseOpen(open)
          if (!open) focusHudControl(SUITCASE_BUTTON_ID, QUESTS_BUTTON_ID)
        }}
        steps={keepsakes}
        kept={new Set(bag.map((step) => step.key))}
        documents={renderable.welcomeDocuments ?? []}
        certificates={certificates}
        courseName={hostCourseName?.trim() || renderable.title}
        status={closingStatus}
      />
      <ConfirmDialog
        open={previewedActivity !== null}
        onOpenChange={(open) => !open && setPreviewedActivity(null)}
        title={previewedActivity?.name ?? ''}
        description={es.flow.previewActivity.placeholder}
        confirmLabel={es.flow.previewActivity.openForReal}
        cancelLabel={es.flow.previewActivity.close}
        destructive={false}
        onConfirm={() => {
          if (previewedActivity) openActivity(previewedActivity)
          setPreviewedActivity(null)
        }}
      />
      {showRouteCard && !visiting && (
        <RouteCard text={routeInstructionsText(renderable.settings)} onDismiss={dismissRoute} />
      )}
    </>
  )
}
