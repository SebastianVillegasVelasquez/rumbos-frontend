import { useState, type ElementType, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { confettiRain } from '../../../fx/confetti.ts'
import type { Keepsake } from '../domain/keepsake.ts'
import { KeepsakeArt } from './KeepsakeArt.tsx'
import { SuitcaseArt } from './SuitcaseArt.tsx'

const STARS = Array.from({ length: 30 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 23) % 60}%`,
  size: 5 + (i % 9),
  delay: `-${(i % 7) * 0.4}s`,
}))

// How far each object hangs from its row, so they read as afloat and not as a grid. The rows
// leave that room, so nothing overlaps.
const LIFTS = [0, 18, 6, 24, 10]

interface SuitcaseSceneProps {
  title: string
  subtitle?: string
  // What is said while nothing has been kept.
  empty: string
  items: readonly Keepsake[]
  // A keepsake without a note was touched; absent: those are only looked at.
  onPick?: (key: string) => void
  onClose: () => void
  // The way on, under the suitcase.
  actions?: ReactNode
  // Something opened from the suitcase: it takes the place of what floats.
  children?: ReactNode
  heading?: ElementType
}

// The one suitcase, wherever it is opened from: what the student gathered on the road floats out
// of it, and what is missing is a silhouette. Mounted with each opening, so it plays again.
const SuitcaseScene = ({
  title,
  subtitle,
  empty,
  items,
  onPick,
  onClose,
  actions,
  children,
  heading: Heading = 'h2',
}: SuitcaseSceneProps) => {
  const [shut, setShut] = useState(false)
  const [noted, setNoted] = useState<string | null>(null)
  const total = items.length
  const count = items.filter((item) => item.kept).length
  const full = total > 0 && count === total
  const share = total > 0 ? (count / total) * 100 : 0
  const note = items.find((item) => item.key === noted && item.kept)
  const touch = (item: Keepsake) =>
    item.note === undefined ? onPick?.(item.key) : setNoted(noted === item.key ? null : item.key)
  return (
    <div className="case-stage">
      {STARS.map((star, i) => (
        <i
          key={i}
          aria-hidden
          className="case-star"
          style={{
            left: star.left,
            top: star.top,
            width: star.size,
            height: star.size,
            animationDelay: star.delay,
          }}
        />
      ))}
      <header className="relative flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Heading className="font-heading text-2xl font-extrabold">{title}</Heading>
          {subtitle && <p className="text-sm opacity-85">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {total > 0 && (
            <div
              className="grid size-16 shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(#ffc425 ${share}%, #ffffff26 0)` }}
            >
              <b className="grid size-12 place-items-center rounded-full bg-ink">
                {count}/{total}
              </b>
            </div>
          )}
          <button
            type="button"
            aria-label={es.suitcase.close}
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-md bg-surface text-ink"
          >
            <X size={20} strokeWidth={3} aria-hidden />
          </button>
        </div>
      </header>
      {children ?? (
        <>
          <ul className={`case-sky ${shut ? 'is-packed' : ''}`} inert={shut}>
            {items.map((item, i) => (
              <li
                key={item.key}
                className={`case-item ${item.kept ? '' : 'is-missing'}`}
                style={{
                  marginTop: LIFTS[i % LIFTS.length],
                  animationDelay: `${0.15 + i * 0.12}s`,
                }}
              >
                {!item.kept ? (
                  <div className="case-thing">
                    <KeepsakeArt kind={item.kind} />
                    <span>{es.suitcase.missing}</span>
                  </div>
                ) : item.note !== undefined || onPick ? (
                  <button
                    type="button"
                    className="case-thing"
                    aria-expanded={item.note === undefined ? undefined : noted === item.key}
                    onClick={() => touch(item)}
                  >
                    <KeepsakeArt kind={item.kind} />
                    <span>{item.title}</span>
                  </button>
                ) : (
                  <div className="case-thing">
                    <KeepsakeArt kind={item.kind} />
                    <span>{item.title}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {note && !shut && (
            <div role="status" className="case-note">
              <b>{note.title}</b>
              <p>{note.note}</p>
            </div>
          )}
          {count === 0 && <p className="relative text-center text-sm font-bold">{empty}</p>}
          {full && (
            <p
              role="status"
              className="game-pop relative text-center text-2xl font-extrabold text-accent"
            >
              {es.suitcase.ready}
            </p>
          )}
          <button
            type="button"
            aria-pressed={shut}
            aria-label={es.suitcase.toggle}
            onClick={() => {
              if (!shut && full) confettiRain()
              setShut(!shut)
            }}
            className="case-trunk"
          >
            <SuitcaseArt packed={count} total={total} shut={shut} />
          </button>
          {actions && <div className="case-actions">{actions}</div>}
        </>
      )}
    </div>
  )
}

export default SuitcaseScene
