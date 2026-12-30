import { Suspense, lazy, type ComponentProps } from 'react'
import type * as Screens from './JourneyOverlay.tsx'

// The journey's screens and cards show only near the end of a course: they and
// their texts stay out of what a student downloads first.
const load = () => import('./JourneyOverlay.tsx')
const Overlay = lazy(() => load().then((m) => ({ default: m.JourneyOverlay })))
const Closing = lazy(() => load().then((m) => ({ default: m.ClosingCard })))
const Route = lazy(() => load().then((m) => ({ default: m.RouteCard })))

export const JourneyOverlay = (props: ComponentProps<typeof Screens.JourneyOverlay>) => (
  <Suspense fallback={<div className="absolute inset-0 z-50 bg-ink" />}>
    <Overlay {...props} />
  </Suspense>
)

export const ClosingCard = (props: ComponentProps<typeof Screens.ClosingCard>) => (
  <Suspense fallback={null}>
    <Closing {...props} />
  </Suspense>
)

export const RouteCard = (props: ComponentProps<typeof Screens.RouteCard>) => (
  <Suspense fallback={null}>
    <Route {...props} />
  </Suspense>
)
