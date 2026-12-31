import type { BadgeLook } from '../domain/keepsake.ts'

const INK = '#12284a'

// The scalloped edge every badge has.
const EDGE = Array.from({ length: 48 }, (_, i) => {
  const radius = i % 2 ? 78 : 86
  const angle = (i * Math.PI) / 24
  return `${(90 + radius * Math.cos(angle)).toFixed(1)},${(90 + radius * Math.sin(angle)).toFixed(1)}`
}).join(' ')

// The badge of a stop: one frame for all, with the stop's own icon and colour. Not won yet, it
// is the place it will take, with the number of the stop.
export const BadgeArt = ({
  badge: { icon, tone, order },
  won = true,
  className,
}: {
  badge: BadgeLook
  won?: boolean
  className?: string
}) => (
  <svg viewBox="0 0 180 180" className={className} strokeLinejoin="round" aria-hidden>
    {won ? (
      <>
        <polygon points={EDGE} fill="#ffc425" stroke={INK} strokeWidth="5" />
        <circle cx="90" cy="90" r="64" fill="#fff0b8" stroke={INK} strokeWidth="4" />
        <circle cx="90" cy="90" r="54" fill={tone} stroke={INK} strokeWidth="4" />
        <path
          d="M50 74a43 43 0 0 1 28-26"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.55"
        />
        {icon ? (
          <image href={icon} x="58" y="58" width="64" height="64" />
        ) : (
          <text x="90" y="113" textAnchor="middle" fontSize="66" fontWeight="900" fill="#fff">
            ?
          </text>
        )}
      </>
    ) : (
      <>
        <circle
          cx="90"
          cy="90"
          r="76"
          fill="#ffffff14"
          stroke="#ffffff8c"
          strokeWidth="4"
          strokeDasharray="9 10"
        />
        <text x="90" y="110" textAnchor="middle" fontSize="56" fontWeight="900" fill="#ffffffb3">
          {order}
        </text>
      </>
    )}
  </svg>
)
