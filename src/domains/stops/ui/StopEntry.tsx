import { useRef, useState } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { Clock, Flag, Lightbulb, X } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { BadgeArt } from '../../suitcase/ui/index.ts'
import { GuideArt } from './GuideArt.tsx'
import { HowToPlay, PlayDemo } from './HowToPlay.tsx'
import type { StopView } from './types.ts'
import { useDemoStep } from './useDemoStep.ts'

const startLabel = (stop: StopView) =>
  ({ new: es.stops.start, started: es.stops.resume, done: es.stops.review })[stop.state]

const missionOf = (stop: StopView) => {
  if (stop.state === 'done') return es.stops.done
  if (stop.state === 'started') return es.stops.started
  return stop.mission ?? (stop.tracked ? es.stops.noMission : es.stops.noMissionUntracked)
}

// The piece of the level's own picture where the stop is, with the badge it leaves.
const Picture = ({ stop }: { stop: StopView }) => (
  <div
    className="stop-picture"
    style={{
      backgroundImage: `url("${stop.picture.url}")`,
      backgroundPosition: `${stop.picture.x * 100}% ${stop.picture.y * 100}%`,
    }}
  >
    {stop.tracked && <BadgeArt badge={stop.badge} />}
  </div>
)

const Close = ({ left }: { left: boolean }) => (
  <RadixDialog.Close
    className="stop-close"
    data-left={left || undefined}
    aria-label={es.stops.back}
  >
    <X size={22} strokeWidth={2.6} aria-hidden />
  </RadixDialog.Close>
)

const Postcard = ({
  stop,
  cornerTaken,
  onStart,
}: {
  stop: StopView
  cornerTaken: boolean
  onStart: () => void
}) => (
  <div className="stop-card">
    <Close left={cornerTaken} />
    <Picture stop={stop} />
    {stop.minutes !== null && (
      <div className="stop-mark" aria-hidden>
        {stop.minutes}
        <small>{es.stops.minutesShort}</small>
      </div>
    )}
    <div className="stop-card-body">
      <div className={stop.minutes !== null ? 'pr-24' : ''}>
        <p className="stop-kicker">{es.stops.stop(stop.badge.order)}</p>
        <RadixDialog.Title className="stop-title">{stop.name}</RadixDialog.Title>
      </div>
      <p>{missionOf(stop)}</p>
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
      <details
        className="stop-how"
        onToggle={(event) => {
          if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
        }}
      >
        <summary>{es.stops.how}</summary>
        <HowToPlay hasClose={stop.hasClose} />
      </details>
    </div>
    <div className="stop-card-action">
      <button type="button" className="stop-button" data-start onClick={onStart}>
        {startLabel(stop)}
      </button>
    </div>
  </div>
)

const GuideDemo = ({ hasClose }: { hasClose: boolean }) => {
  const { step } = useDemoStep(1)
  return <PlayDemo step={step} hasClose={hasClose} />
}

// The first stop of the road: someone says, in a few steps, how this goes.
const Guide = ({
  stop,
  cornerTaken,
  onStart,
}: {
  stop: StopView
  cornerTaken: boolean
  onStart: () => void
}) => {
  const [index, setIndex] = useState(0)
  const before = [stop.minutes !== null && `${es.stops.minutes(stop.minutes)}.`, stop.tip]
    .filter(Boolean)
    .join(' ')
  const says = [
    {
      title: es.stops.guide.arrived(stop.name),
      text: missionOf(stop),
      picture: <Picture stop={stop} />,
    },
    // Nothing written about the time or how to get ready: nothing to say.
    ...(before
      ? [{ title: es.stops.guide.before, text: before, picture: <Picture stop={stop} /> }]
      : []),
    {
      title: es.stops.guide.how,
      text: stop.hasClose ? es.stops.guide.howText : es.stops.guide.howTextNoClose,
      picture: <GuideDemo hasClose={stop.hasClose} />,
    },
  ]
  const last = index === says.length - 1
  const said = says[index]
  return (
    <div className="stop-guide">
      <GuideArt />
      <div className="stop-say">
        <Close left={cornerTaken} />
        <RadixDialog.Title className="sr-only">{stop.name}</RadixDialog.Title>
        <div className="stop-said" aria-live="polite">
          <div key={index}>
            <p className="stop-kicker">{es.stops.stop(stop.badge.order)}</p>
            <h3 className="stop-title">{said.title}</h3>
            <p>{said.text}</p>
          </div>
          {said.picture}
        </div>
        <div className="stop-guide-row">
          <p className="stop-dots">
            <span className="sr-only">{es.stops.guide.step(index + 1, says.length)}</span>
            {says.map((item, i) => (
              <i key={item.title} data-on={i === index || undefined} aria-hidden />
            ))}
          </p>
          {!last && (
            <button type="button" className="stop-button is-quiet" onClick={onStart}>
              {es.stops.guide.skip}
            </button>
          )}
          <button
            type="button"
            className="stop-button"
            data-start
            onClick={() => (last ? onStart() : setIndex(index + 1))}
          >
            {last ? startLabel(stop) : es.stops.guide.next}
          </button>
        </div>
      </div>
    </div>
  )
}

// What is read before an activity opens: a postcard, or a guide at the first stop of the road.
export const StopEntry = ({
  stop,
  guided,
  left,
  cornerTaken,
  onStart,
  onClose,
}: {
  stop: StopView
  guided: boolean
  // The side of the postcard.
  left: boolean
  // The host keeps the top right corner for its own button.
  cornerTaken: boolean
  onStart: () => void
  onClose: () => void
}) => {
  const contentRef = useRef<HTMLDivElement>(null)
  const Screen = guided ? Guide : Postcard
  // Only a card on the right side is under the host's button.
  const closeLeft = cornerTaken && (guided || !left)
  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className="stop-shade"
          data-look={guided ? 'guide' : 'card'}
          data-side={left ? 'left' : 'right'}
        />
        <RadixDialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          className="stop-entry"
          data-look={guided ? 'guide' : 'card'}
          data-side={left ? 'left' : 'right'}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            contentRef.current
              ?.querySelector<HTMLElement>('[data-start]')
              ?.focus({ preventScroll: true })
          }}
        >
          <Screen stop={stop} cornerTaken={closeLeft} onStart={onStart} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
