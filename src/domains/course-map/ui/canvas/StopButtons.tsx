import '../../../../styles/map-stops.css'
import { es } from '../../../../i18n/es.ts'

export interface StopSpot {
  id: string
  label: string
  // The centre and the radius on screen.
  x: number
  y: number
  r: number
  // It can be opened: the rule of the mouse.
  opens: boolean
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0))

// The stops are drawn on a canvas, which the keyboard and screen readers cannot reach: here is a
// real button over each one. They are not seen until the keyboard is on them, and the pointer
// goes through them to the canvas.
export const StopButtons = ({
  stops,
  size,
  onOpen,
  onFocus,
  onBlur,
}: {
  stops: readonly StopSpot[]
  size: { width: number; height: number }
  onOpen: (id: string) => void
  onFocus: (id: string) => void
  onBlur: () => void
}) => (
  <ul aria-label={es.canvas.stops} className="map-stops">
    {stops.map(({ id, label, x, y, r, opens }) => (
      <li key={id}>
        <button
          type="button"
          className="map-stop"
          aria-disabled={!opens}
          aria-label={label}
          // Never outside the map: the browser would scroll its box to show the button.
          style={{
            left: clamp(x - r, size.width - 2 * r),
            top: clamp(y - r, size.height - 2 * r),
            width: 2 * r,
            height: 2 * r,
          }}
          onClick={() => opens && onOpen(id)}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) onFocus(id)
          }}
          onBlur={onBlur}
        />
      </li>
    ))}
  </ul>
)
