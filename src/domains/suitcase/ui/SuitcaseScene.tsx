import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { confettiRain } from '../../../fx/confetti.ts'
import type { Keepsake } from '../domain/keepsake.ts'
import { BadgeArt } from './BadgeArt.tsx'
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
// They come out one after another, but a long road does not make anyone wait for its last ones.
const LAST_DELAYED = 14

const Art = ({ item }: { item: Keepsake }) =>
  item.badge ? (
    <BadgeArt
      badge={item.badge}
      won={item.kept}
      className={item.kept ? 'case-art' : 'case-art case-slot'}
    />
  ) : (
    <KeepsakeArt kind={item.kind} />
  )

interface SuitcaseSceneProps {
  title: string
  subtitle?: string
  // What is said while nothing has been kept.
  empty: string
  items: readonly Keepsake[]
  // Something other than a badge was touched; absent: those are only looked at.
  onPick?: (key: string) => void
  onClose: () => void
  // The way on, under the suitcase.
  actions?: ReactNode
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
  heading: Heading = 'h2',
}: SuitcaseSceneProps) => {
  const [shut, setShut] = useState(false)
  // The badge being looked at, in place of all the rest.
  const [shown, setShown] = useState<string | null>(null)
  const lastShown = useRef<string | null>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const total = items.length
  const count = items.filter((item) => item.kept).length
  const full = total > 0 && count === total
  const share = total > 0 ? (count / total) * 100 : 0
  const large = shut ? undefined : items.find((item) => item.key === shown && item.kept)
  const touch = (item: Keepsake) => (item.badge ? setShown(item.key) : onPick?.(item.key))
  // The focus goes with the badge, and comes back to it.
  useEffect(() => {
    if (shown !== null) backRef.current?.focus({ preventScroll: true })
    else if (lastShown.current !== null)
      listRef.current
        ?.querySelector<HTMLElement>(`[data-key="${lastShown.current}"]`)
        ?.focus({ preventScroll: true })
    lastShown.current = shown
  }, [shown])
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
      {large?.badge && (
        <div className="case-large">
          <BadgeArt badge={large.badge} className="case-badge" />
          <h3>{large.title}</h3>
          {large.badge.lesson && (
            <p className="case-know">
              <b>{es.suitcase.know}:</b> {large.badge.lesson}
            </p>
          )}
          <p className="text-sm opacity-85">
            {es.suitcase.stop(large.badge.order, large.badge.stop)}
          </p>
          <Button ref={backRef} variant="secondary" onClick={() => setShown(null)}>
            {es.suitcase.all}
          </Button>
        </div>
      )}
      <ul
        ref={listRef}
        hidden={large !== undefined}
        className={`case-sky ${shut ? 'is-packed' : ''}`}
        inert={shut}
      >
        {items.map((item, i) => (
          <li
            key={item.key}
            className={`case-item ${item.kept ? '' : 'is-missing'}`}
            style={{
              marginTop: LIFTS[i % LIFTS.length],
              animationDelay: `${0.15 + Math.min(i, LAST_DELAYED) * 0.12}s`,
            }}
          >
            {!item.kept ? (
              <div className="case-thing">
                <Art item={item} />
                <span>{es.suitcase.missing}</span>
              </div>
            ) : item.badge || onPick ? (
              <button
                type="button"
                className="case-thing"
                data-key={item.key}
                onClick={() => touch(item)}
              >
                <Art item={item} />
                <span>{item.title}</span>
              </button>
            ) : (
              <div className="case-thing">
                <Art item={item} />
                <span>{item.title}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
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
    </div>
  )
}

export default SuitcaseScene
