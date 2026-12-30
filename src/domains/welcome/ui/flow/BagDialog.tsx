import { useState, type ComponentProps } from 'react'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeStep } from '../../../../shared/model/welcome.ts'
import { isCertificateStep } from '../../../flow/index.ts'
import { SuitcaseDialog } from '../../../suitcase/ui/index.ts'
import { keepsakeKind, kindOf } from '../../domain/closingKinds.ts'
import { KeepsakePopup } from './KeepsakePopup.tsx'

// The suitcase a student opens from the map. Loaded on demand: most visits never open it.
const BagDialog = ({
  open,
  onOpenChange,
  steps,
  kept,
  ...keepsake
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Everything the closing gives, and the keys of what the student has.
  steps: readonly WelcomeStep[]
  kept: ReadonlySet<string>
} & Omit<ComponentProps<typeof KeepsakePopup>, 'step' | 'onClose' | 'live'>) => {
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  return (
    <>
      <SuitcaseDialog
        open={open}
        onOpenChange={onOpenChange}
        title={es.hud.suitcaseTitle}
        subtitle={es.hud.suitcaseHint}
        empty={es.suitcase.empty}
        items={steps.map((step) => ({
          key: step.key,
          title: step.title,
          kind: keepsakeKind(kindOf(step, isCertificateStep(step, keepsake.certificates))),
          kept: kept.has(step.key),
        }))}
        onPick={setPickedKey}
      />
      <KeepsakePopup
        {...keepsake}
        step={steps.find((step) => step.key === pickedKey) ?? null}
        onClose={() => setPickedKey(null)}
        live
      />
    </>
  )
}

export default BagDialog
