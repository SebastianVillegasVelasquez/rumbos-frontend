import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeDocument, WelcomeStep } from '../../../../shared/model/welcome.ts'
import { createFlowState, isCertificateStep, toStepInfo } from '../../../flow/index.ts'
import { SuitcaseDialog } from '../../../suitcase/ui/index.ts'
import { keepsakeKind, kindOf } from '../../domain/closingKinds.ts'
import { StepHtml, StepPdf, StepVideo } from './FlowSteps.tsx'
import { LiveStepActivity } from './StepActivity.tsx'

const ignore = () => {}

// A keepsake looked at again: its content alone. Nothing is asked and nothing is recorded.
const KeepsakeBody = ({
  step,
  documents,
  certificate,
}: {
  step: WelcomeStep
  documents: readonly WelcomeDocument[]
  certificate: boolean
}) => {
  const state = createFlowState([toStepInfo(step, new Set())], [], 'review')
  switch (step.type) {
    case 'moodle_activity':
      return <LiveStepActivity step={step} dispatch={ignore} certificate={certificate} embedded />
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
    default:
      return null
  }
}

// The suitcase a student opens from the map. Loaded on demand: most visits never open it.
const BagDialog = ({
  open,
  onOpenChange,
  steps,
  kept,
  documents,
  certificates,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Every keepsake of the closing, and the keys of those the student has.
  steps: readonly WelcomeStep[]
  kept: ReadonlySet<string>
  documents: readonly WelcomeDocument[]
  certificates: ReadonlySet<number>
}) => {
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const picked = steps.find((step) => step.key === pickedKey)
  return (
    <SuitcaseDialog
      open={open}
      onOpenChange={onOpenChange}
      title={es.hud.suitcaseTitle}
      subtitle={es.hud.suitcaseHint}
      empty={es.suitcase.empty}
      items={steps.map((step) => ({
        key: step.key,
        title: step.title,
        kind: keepsakeKind(kindOf(step, isCertificateStep(step, certificates))),
        kept: kept.has(step.key),
      }))}
      onPick={setPickedKey}
    >
      {picked && (
        <div className="case-sheet flow-world">
          <div className="flex items-center gap-3">
            <Button variant="surface" size="sm" autoFocus onClick={() => setPickedKey(null)}>
              <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
              {es.hud.suitcaseBack}
            </Button>
            <h3 className="font-heading text-lg font-extrabold">{picked.title}</h3>
          </div>
          <KeepsakeBody
            step={picked}
            documents={documents}
            certificate={isCertificateStep(picked, certificates)}
          />
        </div>
      )}
    </SuitcaseDialog>
  )
}

export default BagDialog
