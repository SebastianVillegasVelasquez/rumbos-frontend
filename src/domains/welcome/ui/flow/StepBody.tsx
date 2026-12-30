import type { FlowMode } from '../../../flow/index.ts'
import type { JourneySettings } from '../../../assessment/index.ts'
import type { FlowKey, WelcomeDocument, WelcomeStep } from '../../../../shared/model/welcome.ts'
import { StepActivity } from './StepActivity.tsx'
import { StepHtml, StepPdf, StepQuiz, StepVideo, StepWelcome } from './FlowSteps.tsx'
import { StepAssessment, type Launch } from './StepAssessment.tsx'
import { StepPreviewExam } from './StepPreviewExam.tsx'
import { BoardingPass, StepRoute } from './StepExtras.tsx'
import { StepSharedModule } from './StepSharedModule.tsx'
import { StepSimulatedExam } from './StepSimulatedExam.tsx'
import type { FlowSimulation } from '../../domain/flowSimulation.ts'
import type { ComponentProps, Dispatch, ReactNode } from 'react'
import type { FlowEvent, FlowState } from '../../../flow/index.ts'

// The content of the current step.
export const StepBody = ({
  step,
  state,
  dispatch,
  flowKey,
  mode,
  documents,
  courseName,
  certificate,
  simulation,
  journeyTexts,
  boarding,
  onBoard,
  onLaunch,
  onNext: goNext,
  nextLabel,
  welcomeExtra,
  onVideoStart,
  onVideoHold,
}: {
  step: WelcomeStep
  state: FlowState
  dispatch: Dispatch<FlowEvent>
  flowKey: FlowKey
  mode: FlowMode
  documents: WelcomeDocument[]
  courseName: string
  certificate: boolean
  simulation: FlowSimulation | null
  journeyTexts: JourneySettings | null
  // The boarding pass is still to be torn.
  boarding: boolean
  onBoard: () => void
  onLaunch: (launch: Launch) => void
  onNext: () => void
  nextLabel: string
  // Goes under the welcome's message: the choice of music.
  welcomeExtra: ReactNode
  onVideoStart: () => void
  onVideoHold: ComponentProps<typeof StepVideo>['onHold']
}) => {
  switch (step.type) {
    case 'welcome':
      return <StepWelcome message={step.message} extra={welcomeExtra} />
    case 'video':
      return <StepVideo key={step.key} step={step} onStart={onVideoStart} onHold={onVideoHold} />
    case 'html':
      return <StepHtml key={step.key} step={step} state={state} dispatch={dispatch} />
    case 'pdf':
      return (
        <StepPdf
          key={step.key}
          step={step}
          document={documents.find((item) => item.assetId === step.assetId) ?? null}
          state={state}
          dispatch={dispatch}
        />
      )
    case 'assessment':
      if (simulation)
        return (
          <StepSimulatedExam
            key={step.key}
            step={step}
            state={state}
            dispatch={dispatch}
            simulation={simulation}
            journeyTexts={journeyTexts}
          />
        )
      // A preview never reaches the exam itself: no list, no "Empezar", no attempt.
      // The boarding pass leads to the diagnostic; torn once per visit.
      if (boarding) return <BoardingPass step={step} courseName={courseName} onBoard={onBoard} />
      if (mode === 'preview') return <StepPreviewExam key={step.key} />
      return (
        <StepAssessment
          key={step.key}
          step={step}
          state={state}
          dispatch={dispatch}
          onLaunch={onLaunch}
        />
      )
    case 'route':
      return (
        <StepRoute
          key={step.key}
          step={step}
          completed={state.acked[step.key] === true}
          onLeave={goNext}
          leaveLabel={nextLabel}
          onComplete={() => dispatch({ type: 'ack', checked: true })}
        />
      )
    // The passport is its own dialog (ClosingScene).
    case 'stamp':
      return null
    case 'quiz':
      return <StepQuiz key={step.key} step={step} state={state} dispatch={dispatch} />
    case 'shared_module':
      return <StepSharedModule key={step.key} step={step} state={state} dispatch={dispatch} />
    case 'moodle_activity':
      return (
        <StepActivity
          key={step.key}
          step={step}
          state={state}
          dispatch={dispatch}
          certificate={certificate}
          embedded={flowKey === 'closing'}
          // Only where "Continuar" is closed: elsewhere the footer already moves on.
          onLeave={
            mode === 'normal' && step.mandatory ? () => dispatch({ type: 'close' }) : undefined
          }
        />
      )
  }
}
