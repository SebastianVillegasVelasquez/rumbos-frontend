import { useBrandName } from '../../domains/theme/index.ts'
import { Wordmark } from '../../domains/theme/ui/index.ts'
import { RESERVED_CORNER_PX } from '../../domains/embed/index.ts'
import type { ReactNode } from 'react'
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx'
import { es } from '../../i18n/es.ts'
import type { ViewMode } from './viewMode.ts'

// The header of the screens outside a level: the maps' home and a course's levels.
export const AppHeader = ({
  onHome,
  viewMode,
  onViewModeChange,
  transferMenu,
  fullscreenControl,
  reserveCorner,
}: {
  onHome: () => void
  viewMode?: ViewMode
  onViewModeChange?: (mode: ViewMode) => void
  // Export and import of levels (editor only).
  transferMenu?: ReactNode
  fullscreenControl?: ReactNode
  // Fullscreen: the host's exit control sits in the top-right corner, above
  // the app, so nothing of ours may be placed there.
  reserveCorner?: boolean
}) => {
  const brand = useBrandName()
  return (
    <header
      className="flex flex-wrap items-center gap-x-3 gap-y-1 app-header border-b-strong bg-header px-2 py-1 sm:px-3"
      style={
        reserveCorner
          ? { paddingRight: RESERVED_CORNER_PX, minHeight: RESERVED_CORNER_PX }
          : undefined
      }
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onHome}
          aria-label={brand}
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-md"
        >
          <Wordmark collapsible={false} />
        </button>
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
        {transferMenu}
        {fullscreenControl}
        {viewMode && onViewModeChange && (
          // TEMPORARY: a view toggle stands in for real editor/student
          // roles until authentication exists.
          <SegmentedControl
            aria-label={es.viewMode.label}
            value={viewMode}
            onChange={onViewModeChange}
            options={[
              { value: 'edit', label: es.viewMode.edit },
              { value: 'preview', label: es.viewMode.preview },
              { value: 'published', label: es.viewMode.published },
            ]}
          />
        )}
      </div>
    </header>
  )
}
