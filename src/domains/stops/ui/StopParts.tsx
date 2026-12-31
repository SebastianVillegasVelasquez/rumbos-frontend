import type { ReactNode } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Clock, Flag, Lightbulb, X } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { BadgeArt } from '../../suitcase/ui/index.ts'
import type { StopView } from './types.ts'

// The piece of the level's own picture where the stop is. `badge`: with the badge it leaves, or
// the place it will take.
export const Picture = ({ stop, badge }: { stop: StopView; badge?: 'won' | 'waiting' }) => (
  <div
    className="stop-picture"
    style={{
      backgroundImage: `url("${stop.picture.url}")`,
      backgroundPosition: `${stop.picture.x * 100}% ${stop.picture.y * 100}%`,
    }}
  >
    {badge && stop.tracked && (
      <BadgeArt
        badge={stop.badge}
        won={badge === 'won'}
        className={badge === 'waiting' ? 'is-waiting' : undefined}
      />
    )}
  </div>
)

export const Facts = ({ stop }: { stop: StopView }) => (
  <ul className="stop-facts">
    {stop.minutes !== null && (
      <li>
        <Clock size={22} aria-hidden />
        {es.stops.minutes(stop.minutes)}
      </li>
    )}
    {stop.tip && (
      <li>
        <Lightbulb size={22} aria-hidden />
        {stop.tip}
      </li>
    )}
    {stop.tracked && stop.state !== 'done' && (
      <li>
        <Flag size={22} aria-hidden />
        {es.stops.toTheEnd}
      </li>
    )}
  </ul>
)

export const Close = ({ left }: { left: boolean }) => (
  <RadixDialog.Close
    className="stop-close"
    data-left={left || undefined}
    aria-label={es.stops.back}
  >
    <X size={22} strokeWidth={2.6} aria-hidden />
  </RadixDialog.Close>
)

// The traveller's notebook, open at two pages. On a phone they are one, the first above.
export const Notebook = ({
  look,
  close,
  left,
  right,
}: {
  look: 'entry' | 'win'
  close?: ReactNode
  left: ReactNode
  right: ReactNode
}) => (
  <div className="stop-book" data-look={look}>
    {close}
    <div className="stop-page is-left">{left}</div>
    <div className="stop-page is-right">{right}</div>
    <div className="stop-rings" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  </div>
)
