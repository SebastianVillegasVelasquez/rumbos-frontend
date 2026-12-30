import { lazy } from 'react'

// The 3D view (an iframe plus its bridge) is only mounted while 3D is active.
export const LazyMap3DPanel = lazy(() =>
  import('./Map3DPanel.tsx').then((m) => ({ default: m.Map3DPanel }))
)
