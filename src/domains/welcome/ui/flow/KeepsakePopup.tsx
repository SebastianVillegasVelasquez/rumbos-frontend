import { useRef } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { esJourney } from '../../../../i18n/closingJourney.es.ts'
import type { WelcomeDocument, WelcomeStep } from '../../../../shared/model/welcome.ts'
import { congratulationsValues, type ClosingStatus } from '../../../assessment/index.ts'
import { useHostHolder } from '../../../embed/index.ts'
import { createFlowState, isCertificateStep, toStepInfo } from '../../../flow/index.ts'
import { KeepsakeArt } from '../../../suitcase/ui/index.ts'
import { keepsakeKind, kindOf } from '../../domain/closingKinds.ts'
import { completedAt, passportDate, passportMessage } from '../../domain/passport.ts'
import { stampFor } from '../../domain/stamp.ts'
import { StepHtml, StepPdf, StepVideo } from './FlowSteps.tsx'
import { StampMark } from './StampMark.tsx'
import { StepActivity } from './StepActivity.tsx'

const words = esJourney.popup
const ignore = () => {}

export interface KeepsakePopupProps {
  // What was touched in the suitcase; null while nothing is open.
  step: WelcomeStep | null
  onClose: () => void
  documents: readonly WelcomeDocument[]
  certificates: ReadonlySet<number>
  courseName: string
  // The backend's word (or the simulation's) on the exams, for the exam and the stamp.
  status: ClosingStatus | null
  // False in a preview or a simulation: no activity of the course is opened by itself.
  live: boolean
}

const Exam = ({ status }: { status: ClosingStatus | null }) => {
  const { score, threshold } = congratulationsValues(status, 'final')
  const strict = status?.outcome?.final.passOperator === 'gt'
  return (
    <div className="keep-result">
      {score !== null && <b className="keep-score">{words.score(score)}</b>}
      <p>{words.examPassed}</p>
      {threshold !== null && <small>{words.threshold(threshold, strict)}</small>}
    </div>
  )
}

const Seal = ({
  step,
  courseName,
  status,
  live,
}: {
  step: Extract<WelcomeStep, { type: 'stamp' }>
} & Pick<KeepsakePopupProps, 'courseName' | 'status' | 'live'>) => {
  const holder = useHostHolder()
  const outcome = stampFor(status ?? undefined)
  return (
    <div className="keep-result">
      <div className="keep-seal">
        <StampMark
          step={step}
          course={courseName}
          outcome={outcome}
          date={passportDate(live ? completedAt(holder.courseCompletedAt, status) : null)}
        />
      </div>
      <p>{passportMessage(outcome, courseName, step.label?.trim() || null)}</p>
    </div>
  )
}

// The content alone: nothing is asked and nothing is recorded.
const Content = ({
  step,
  documents,
  certificates,
  courseName,
  status,
  live,
}: Omit<KeepsakePopupProps, 'step' | 'onClose'> & { step: WelcomeStep }) => {
  const state = createFlowState([toStepInfo(step, certificates)], [], live ? 'review' : 'preview')
  switch (step.type) {
    case 'moodle_activity':
      return (
        <StepActivity
          step={step}
          state={state}
          dispatch={ignore}
          certificate={isCertificateStep(step, certificates)}
          embedded
        />
      )
    case 'video':
      return (
        <StepVideo
          step={{ ...step, words: null, question: null }}
          onStart={ignore}
          onHold={ignore}
        />
      )
    case 'html':
      return <StepHtml step={{ ...step, ack: null }} state={state} dispatch={ignore} />
    case 'pdf':
      return (
        <StepPdf
          step={{ ...step, ack: null }}
          document={documents.find((item) => item.assetId === step.assetId) ?? null}
          state={state}
          dispatch={ignore}
        />
      )
    case 'assessment':
      return <Exam status={status} />
    case 'stamp':
      return <Seal step={step} courseName={courseName} status={status} live={live} />
    default:
      return (
        <div className="keep-result">
          <p>{words.quizDone}</p>
        </div>
      )
  }
}

// A keepsake opened from the suitcase, in a window of its own over it. It never moves the
// traveller or changes the step: closing it leaves the suitcase as it was.
export const KeepsakePopup = ({ step, onClose, ...rest }: KeepsakePopupProps) => {
  // There is no trigger of its own: the focus goes back to what was touched.
  const opener = useRef<HTMLElement | null>(null)
  if (!step) return null
  const kind = kindOf(step, isCertificateStep(step, rest.certificates))
  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="keep-veil" />
        <RadixDialog.Content
          aria-describedby={undefined}
          data-testid="keepsake"
          data-kind={kind}
          className="keep flow-world"
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            opener.current?.focus()
          }}
          // Events bubble through the portal: the flow below has a focus trap of its own.
          onKeyDown={(event) => event.stopPropagation()}
        >
          <header>
            <KeepsakeArt kind={keepsakeKind(kind)} />
            <div className="min-w-0 flex-1">
              <small>{words.kinds[kind]}</small>
              <RadixDialog.Title className="font-heading text-xl font-extrabold">
                {step.title}
              </RadixDialog.Title>
            </div>
            <RadixDialog.Close
              aria-label={words.close}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-surface text-ink"
            >
              <X size={20} strokeWidth={3} aria-hidden />
            </RadixDialog.Close>
          </header>
          <div className="keep-body">
            <Content step={step} {...rest} />
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
