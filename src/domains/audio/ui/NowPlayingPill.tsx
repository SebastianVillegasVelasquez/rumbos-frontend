import type { CSSProperties } from 'react'
import type { pillLines } from '../domain/nowPlaying.ts'

// The card of the track, for the editor's live preview.
export const PillSurface = ({
  lines,
  className = '',
  style,
  watch,
}: {
  lines: ReturnType<typeof pillLines>
  className?: string
  style?: CSSProperties
  // Marks the card for the ?debug=layout overlap detector.
  watch?: string
}) => (
  <span
    aria-hidden
    data-layout-watch={watch}
    className={`hud-chip rounded-md px-3 py-1.5 text-left text-white ${className}`}
    style={{ background: 'var(--hud-scrim)', ...style }}
  >
    {lines.map((line) => (
      <span
        key={line.key}
        className={`block truncate ${
          line.key === 'title'
            ? 'text-sm font-extrabold'
            : line.key === 'license'
              ? 'text-xs font-semibold'
              : 'text-xs font-bold'
        }`}
      >
        {line.text}
      </span>
    ))}
  </span>
)
