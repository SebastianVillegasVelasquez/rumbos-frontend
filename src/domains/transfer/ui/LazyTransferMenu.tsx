import { Suspense, lazy, type ComponentProps } from 'react'
import type { TransferMenu } from './TransferMenu.tsx'

// Only an editor sees it: a student never downloads it.
const DeferredTransferMenu = lazy(() =>
  import('./TransferMenu.tsx').then((m) => ({ default: m.TransferMenu }))
)

export const LazyTransferMenu = (props: ComponentProps<typeof TransferMenu>) => (
  <Suspense fallback={null}>
    <DeferredTransferMenu {...props} />
  </Suspense>
)
