import { LazyMap3DPanel } from '../../domains/view3d/ui/index.ts'
import { Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { es } from '../../i18n/es.ts'
import type { ComponentProps } from 'react'
import type { Level } from './useLevel.ts'

// The level in 3D: for students and the editor's preview.
export const Map3DArea = ({
  renderable,
  view3d,
  moodle,
  ...panel
}: {
  renderable: NonNullable<Level['renderable']>
  view3d: NonNullable<NonNullable<Level['renderable']>['view3d']>
  moodle: Level['moodle']
} & Pick<
  ComponentProps<typeof LazyMap3DPanel>,
  'onOpenBubble' | 'getUnavailableReason' | 'focusBubbleId' | 'onFocusHandled' | 'onBackTo2d'
>) => (
  <Suspense
    fallback={
      <p className="flex items-center gap-2 text-sm text-ink-soft">
        <Loader2 size={16} className="animate-spin" />
        {es.view3d.loading}
      </p>
    }
  >
    <LazyMap3DPanel
      map={renderable}
      view3d={view3d}
      resolved={moodle.resolved}
      isLoading={moodle.resolvedPending}
      view="student"
      {...panel}
    />
  </Suspense>
)
