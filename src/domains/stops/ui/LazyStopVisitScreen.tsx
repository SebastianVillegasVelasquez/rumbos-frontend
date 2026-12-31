import { lazy, Suspense, type ComponentProps } from 'react'

// Loaded with the first stop that is touched: the map does not wait for it.
const StopVisitScreen = lazy(() => import('./StopVisitScreen.tsx'))

export const LazyStopVisitScreen = (props: ComponentProps<typeof StopVisitScreen>) => (
  <Suspense fallback={null}>
    <StopVisitScreen {...props} />
  </Suspense>
)
