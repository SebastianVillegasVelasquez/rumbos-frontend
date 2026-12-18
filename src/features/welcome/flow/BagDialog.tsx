import { Dialog } from '../../../components/ui/Dialog.tsx'
import { es } from '../../../i18n/es.ts'
import type { WelcomeStep } from '../../course-map/data/types.ts'
import { BagList } from './BagList.tsx'
import { isCertificateStep } from './certificate.ts'
import { ICONS, kindOf } from './closingKinds.ts'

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
}) => (
  <Dialog
    open={open}
    onOpenChange={onOpenChange}
    title={es.hud.suitcaseTitle}
    description={es.hud.suitcaseHint}
  >
    <BagList
      items={steps.map((step) => ({
        key: step.key,
        title: step.title,
        Icon: ICONS[kindOf(step, isCertificateStep(step, certificates))],
      }))}
    />
  </Dialog>
)

export default BagDialog
