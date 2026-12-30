import { lazy } from 'react'

// Konva (and its React bindings) is only needed once a map is actually open, so it is kept
// out of the "Mis mapas" home bundle.
export const LazyMapCanvas = lazy(() =>
  import('./MapCanvas.tsx').then((m) => ({ default: m.MapCanvas }))
)
