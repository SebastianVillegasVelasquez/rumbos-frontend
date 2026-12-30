import { lazy, Suspense, type ComponentProps } from 'react'

// Loaded when a suitcase is first opened: neither the map nor the closing waits for it.
const SuitcaseScene = lazy(() => import('./SuitcaseScene.tsx'))

export const LazySuitcaseScene = (props: ComponentProps<typeof SuitcaseScene>) => (
  <Suspense fallback={null}>
    <SuitcaseScene {...props} />
  </Suspense>
)
