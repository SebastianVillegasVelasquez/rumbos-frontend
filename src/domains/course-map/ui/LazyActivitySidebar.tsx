import { Suspense, lazy, type ComponentProps } from 'react'
import type { ActivitySidebar } from './ActivitySidebar.tsx'

// Only an editor sees it: a student never downloads it.
const DeferredActivitySidebar = lazy(() =>
  import('./ActivitySidebar.tsx').then((m) => ({ default: m.ActivitySidebar }))
)

export const LazyActivitySidebar = (props: ComponentProps<typeof ActivitySidebar>) => (
  <Suspense fallback={null}>
    <DeferredActivitySidebar {...props} />
  </Suspense>
)
