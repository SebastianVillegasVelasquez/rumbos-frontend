import { Suspense, lazy, type ComponentProps } from 'react'
import type { PublicationBar } from './PublicationBar.tsx'

// Only an editor sees it: a student never downloads it.
const DeferredPublicationBar = lazy(() =>
  import('./PublicationBar.tsx').then((m) => ({ default: m.PublicationBar }))
)

export const LazyPublicationBar = (props: ComponentProps<typeof PublicationBar>) => (
  <Suspense fallback={null}>
    <DeferredPublicationBar {...props} />
  </Suspense>
)
