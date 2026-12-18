import { lazy, Suspense } from 'react'
import type { WelcomeStep } from '../../course-map/data/types.ts'

const BagDialog = lazy(() => import('./BagDialog.tsx'))

// Nothing is fetched until the student opens the bag.
export const LazyBagDialog = (props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  steps: readonly WelcomeStep[]
  certificates: ReadonlySet<number>
}) =>
  props.open ? (
    <Suspense fallback={null}>
      <BagDialog {...props} />
    </Suspense>
  ) : null
