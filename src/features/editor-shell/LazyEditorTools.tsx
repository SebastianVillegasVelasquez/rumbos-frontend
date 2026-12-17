import { Suspense, lazy, type ComponentProps } from 'react'
import type { ActivitySidebar as Sidebar } from '../course-map/components/ActivitySidebar.tsx'
import type { PublicationBar as Bar } from '../course-map/components/publication/PublicationBar.tsx'
import type { TransferMenu as Menu } from '../transfer/TransferMenu.tsx'

// Only an editor sees these: a student downloads none of them.
const LazySidebar = lazy(() =>
  import('../course-map/components/ActivitySidebar.tsx').then((m) => ({
    default: m.ActivitySidebar,
  }))
)
const LazyBar = lazy(() =>
  import('../course-map/components/publication/PublicationBar.tsx').then((m) => ({
    default: m.PublicationBar,
  }))
)
const LazyMenu = lazy(() =>
  import('../transfer/TransferMenu.tsx').then((m) => ({ default: m.TransferMenu }))
)

export const ActivitySidebar = (props: ComponentProps<typeof Sidebar>) => (
  <Suspense fallback={null}>
    <LazySidebar {...props} />
  </Suspense>
)

export const PublicationBar = (props: ComponentProps<typeof Bar>) => (
  <Suspense fallback={null}>
    <LazyBar {...props} />
  </Suspense>
)

export const TransferMenu = (props: ComponentProps<typeof Menu>) => (
  <Suspense fallback={null}>
    <LazyMenu {...props} />
  </Suspense>
)
