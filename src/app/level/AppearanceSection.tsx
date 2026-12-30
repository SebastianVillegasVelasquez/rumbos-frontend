import { lazy, Suspense, type RefObject } from 'react'
import type { MapInitialView } from '../../shared/model/maps.ts'
import type { Level } from './useLevel.ts'

// Also Konva-heavy (skin previews render through the same BubbleVisual/Stage
// machinery as the canvas), so it's lazy for the same reason.
const AppearanceStudio = lazy(() =>
  import('../appearance/AppearanceStudio.tsx').then((m) => ({
    default: m.AppearanceStudio,
  }))
)

// The rail's "Apariencia": it needs the draft, so there is none until that has loaded.
export const AppearanceSection = ({
  draft,
  skins,
  activities,
  active,
  viewRef,
  onClose,
  onAppearanceDirty,
  onChangeBackground,
  onPreview3d,
}: {
  draft: NonNullable<Level['draft']>
  active: boolean
  // The camera the editor has right now, read when they choose to use it.
  viewRef: RefObject<MapInitialView | null>
  onClose: () => void
  onAppearanceDirty: (dirty: boolean) => void
  onChangeBackground: () => void
  onPreview3d: () => void
} & Pick<Level, 'skins' | 'activities'>) => (
  <Suspense fallback={null}>
    <AppearanceStudio
      courseMap={draft}
      skins={skins}
      activities={activities}
      active={active}
      getCurrentView={() => viewRef.current}
      onClose={onClose}
      onDirtyChange={onAppearanceDirty}
      onChangeBackground={onChangeBackground}
      onPreview3d={onPreview3d}
    />
  </Suspense>
)
