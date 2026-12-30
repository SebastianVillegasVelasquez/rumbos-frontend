import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { Dialog } from '../../../../components/ui/Dialog.tsx'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeStep } from '../../../../shared/model/welcome.ts'
import { BagList } from './BagList.tsx'
import { isCertificateStep } from '../../../flow/index.ts'
import { ICONS, kindOf } from '../../domain/closingKinds.ts'
import { LiveStepActivity } from './StepActivity.tsx'

const ignore = () => {}

// The suitcase a student opens from the map. Loaded on demand: most visits never open it.
const BagDialog = ({
  open,
  onOpenChange,
  steps,
  certificates,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  steps: readonly WelcomeStep[]
  certificates: ReadonlySet<number>
}) => {
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const picked = steps.find((step) => step.key === pickedKey)
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={es.hud.suitcaseTitle}
      description={es.hud.suitcaseHint}
    >
      {picked?.type === 'moodle_activity' ? (
        <div className="space-y-2">
          <Button variant="surface" size="sm" autoFocus onClick={() => setPickedKey(null)}>
            <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
            {es.hud.suitcaseBack}
          </Button>
          <LiveStepActivity
            step={picked}
            dispatch={ignore}
            certificate={isCertificateStep(picked, certificates)}
            embedded
          />
        </div>
      ) : (
        <BagList
          items={steps.map((step) => ({
            key: step.key,
            title: step.title,
            Icon: ICONS[kindOf(step, isCertificateStep(step, certificates))],
          }))}
          opens={(key) => steps.some((s) => s.key === key && s.type === 'moodle_activity')}
          onPick={setPickedKey}
        />
      )}
    </Dialog>
  )
}

export default BagDialog
