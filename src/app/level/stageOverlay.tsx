import { LazyTrainerStage } from '../../domains/trainer/ui/index.ts'
import { LazyFarewell, LazyWelcomeFlow } from '../../domains/welcome/ui/index.ts'
import { entriesToOpenWith } from '../../domains/assessment/index.ts'
import { JourneyOverlay } from '../../domains/assessment/ui/index.ts'
import type { ReactNode } from 'react'
import type { ExitPreview } from '../shell/viewMode.ts'
import type { Journey } from './useJourney.ts'
import type { Level } from './useLevel.ts'
import type { Simulation } from './useSimulation.ts'
import type { TrainerEntry } from './useTrainerEntry.ts'

// What takes the whole stage over the map: the trainer, the closing flow or a screen of
// the journey. Not a component: the stage asks whether there is one.
export const stageOverlay = ({
  renderable,
  trainer: { trainerOpen, closeTrainer },
  simulation: { sim, simulating, closingOpen },
  journey: {
    closingStatus,
    closingProgress,
    certificates,
    certificateWithheld,
    flowSimulation,
    journeySteps,
    keepsakes,
    journeyScreen,
    finishJourneyScreen,
    finishClosing,
    farewell,
    closeFarewell,
  },
  exitPreview,
  hostCourseName,
}: {
  renderable: NonNullable<Level['renderable']>
  trainer: TrainerEntry
  simulation: Simulation
  journey: Journey
  exitPreview: ExitPreview
  hostCourseName: string | null | undefined
}): ReactNode =>
  trainerOpen ? (
    <LazyTrainerStage imageUrl={renderable.imageUrl} onClose={closeTrainer} />
  ) : closingOpen && journeySteps.length > 0 ? (
    <LazyWelcomeFlow
      key={`${renderable.id}:closing:${sim?.run ?? 'real'}`}
      simulation={flowSimulation}
      flowKey="closing"
      steps={journeySteps}
      keepsakes={keepsakes}
      closingStatus={closingStatus}
      mode={exitPreview !== null ? 'preview' : 'normal'}
      entries={
        exitPreview !== null
          ? []
          : entriesToOpenWith(
              closingStatus,
              journeySteps,
              closingProgress.entries ?? [],
              certificates
            )
      }
      persistence={exitPreview !== null ? null : closingProgress.persistence}
      journeyTexts={renderable.settings}
      certificateWithheld={certificateWithheld}
      certificates={certificates}
      documents={renderable.welcomeDocuments ?? []}
      courseName={hostCourseName?.trim() || renderable.title}
      imageUrl={renderable.imageUrl}
      hasMusic={false}
      onFinish={finishClosing}
    />
  ) : journeyScreen ? (
    <JourneyOverlay
      screen={journeyScreen}
      congratulations={renderable.settings.congratulations}
      status={closingStatus}
      onContinue={finishJourneyScreen}
      simulated={simulating}
      journeyTexts={renderable.settings}
    />
  ) : farewell ? (
    <LazyFarewell
      settings={renderable.settings}
      mood={farewell}
      courseName={hostCourseName?.trim() || renderable.title}
      onClose={closeFarewell}
    />
  ) : null
