import { lazy, Suspense, type ComponentProps } from 'react'

const BagDialog = lazy(() => import('./BagDialog.tsx'))

// Nothing is fetched until the student opens the bag.
export const LazyBagDialog = (props: ComponentProps<typeof BagDialog>) =>
  props.open ? (
    <Suspense fallback={null}>
      <BagDialog {...props} />
    </Suspense>
  ) : null
