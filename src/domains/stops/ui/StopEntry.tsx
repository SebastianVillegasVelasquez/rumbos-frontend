import { useRef, useState } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { es } from '../../../i18n/es.ts'
import { HowToPlay } from './HowToPlay.tsx'
import { Close, Facts, Notebook, Picture } from './StopParts.tsx'
import type { EntryLook, StopView } from './types.ts'
import { missionOf, startLabel } from './words.ts'

interface EntryProps {
  stop: StopView
  closeLeft: boolean
  onStart: () => void
}

const Postcard = ({ stop, closeLeft, onStart }: EntryProps) => (
  <div className="stop-card">
    <Close left={closeLeft} />
    <Picture stop={stop} badge="won" />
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
      <Facts stop={stop} />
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

// The first stop of the road also says how an activity is gone through.
const OpenNotebook = ({ stop, closeLeft, onStart }: EntryProps) => (
  <Notebook
    look="entry"
    close={<Close left={closeLeft} />}
    left={
      <>
        <Picture stop={stop} badge="won" />
        <div>
          <p className="stop-kicker">{es.stops.stop(stop.badge.order)}</p>
          <RadixDialog.Title className="stop-title">{stop.name}</RadixDialog.Title>
        </div>
        <p>{missionOf(stop)}</p>
        <Facts stop={stop} />
      </>
    }
    right={
      <>
        <h3 className="stop-page-title">{es.stops.howTitle}</h3>
        <HowToPlay hasClose={stop.hasClose} />
        <button type="button" className="stop-button" data-start onClick={onStart}>
          {startLabel(stop)}
        </button>
      </>
    }
  />
)

// What is read before an activity opens.
export const StopEntry = ({
  stop,
  look,
  left,
  cornerTaken,
  onStart,
  onClose,
}: {
  stop: StopView
  look: EntryLook
  // The side of the postcard.
  left: boolean
  // The host keeps the top right corner for its own button.
  cornerTaken: boolean
  onStart: () => void
  onClose: () => void
}) => {
  const contentRef = useRef<HTMLDivElement>(null)
  // Who opened it with the keyboard gets the focus back where it was: there is no dialog trigger
  // to give it to. After a click nothing is focused, so no ring shows up.
  const [opener] = useState(() => document.querySelector<HTMLElement>(':focus-visible'))
  const Screen = look === 'book' ? OpenNotebook : Postcard
  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className="stop-shade"
          data-look={look}
          data-side={left ? 'left' : 'right'}
        />
        <RadixDialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          className="stop-entry"
          data-look={look}
          data-side={left ? 'left' : 'right'}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            contentRef.current
              ?.querySelector<HTMLElement>('[data-start]')
              ?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            opener?.focus({ preventScroll: true })
          }}
        >
          {/* A postcard on the left is never under the host's button. */}
          <Screen
            stop={stop}
            closeLeft={cornerTaken && (look === 'book' || !left)}
            onStart={onStart}
          />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
