import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as RadixDialog from '@radix-ui/react-dialog'
import { es } from '../../../i18n/es.ts'
import { Backpack, MapPin } from 'lucide-react'
import { BadgeArt } from '../../suitcase/ui/index.ts'
import { flyBadge, isCalm, middleOf, starBurst } from './motion.ts'
import { Facts, Notebook, Picture } from './StopParts.tsx'
import type { Point, StopView } from './types.ts'

// The map comes near and the stop turns green before anything covers it.
const LOOK_MS = 900
// The size the badge is drawn at while it flies (see .stop-flying).
const FLYING_PX = 176

const Shell = ({
  label,
  onClose,
  className,
  children,
}: {
  label: string
  onClose: () => void
  className: string
  children: ReactNode
}) => {
  const contentRef = useRef<HTMLDivElement>(null)
  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="stop-shade" data-look="result" />
        <RadixDialog.Content
          ref={contentRef}
          aria-describedby={undefined}
          className={`stop-result ${className}`}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            contentRef.current
              ?.querySelector<HTMLElement>('[data-start]')
              ?.focus({ preventScroll: true })
          }}
          // A tap beside the card is not an answer to it.
          onInteractOutside={(event) => event.preventDefault()}
        >
          <RadixDialog.Title className="sr-only">{label}</RadixDialog.Title>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

// The badge comes out of the stop, is looked at, and goes into the suitcase.
export const StopWin = ({
  stop,
  originOf,
  suitcaseId,
  onPacking,
  onDone,
}: {
  stop: StopView
  // Where the stop is on the screen now.
  originOf: () => Point
  suitcaseId: string
  // The badge leaves the card: the map can go back to its place.
  onPacking: () => void
  onDone: () => void
}) => {
  const [stage, setStage] = useState<'looking' | 'arriving' | 'shown' | 'packing'>(() =>
    isCalm() ? 'shown' : 'looking'
  )
  // The badge's place on the card, once the dialog has put it on the page.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const flyingRef = useRef<HTMLDivElement>(null)
  const leftFrom = useRef<ReturnType<typeof middleOf> | null>(null)
  const doneRef = useRef(onDone)
  const originRef = useRef(originOf)
  useEffect(() => {
    doneRef.current = onDone
    originRef.current = originOf
  })

  useEffect(() => {
    if (stage !== 'looking') return
    const timer = window.setTimeout(() => setStage('arriving'), LOOK_MS)
    return () => window.clearTimeout(timer)
  }, [stage])

  useEffect(() => {
    const flying = flyingRef.current
    if (stage !== 'arriving' || !flying || !slot) return
    const to = middleOf(slot)
    const flight = flyBadge(
      flying,
      { ...originRef.current(), scale: 0.2 },
      { ...to, scale: to.width / FLYING_PX },
      { arc: 90, spin: 720, ms: 1150 }
    )
    flight.onfinish = () => {
      setStage('shown')
      starBurst(to, 40)
    }
    return () => flight.cancel()
  }, [stage, slot])

  useEffect(() => {
    if (stage !== 'packing') return
    const flying = flyingRef.current
    const from = leftFrom.current
    const suitcase = document.getElementById(suitcaseId)
    if (!flying || !from || !suitcase || isCalm()) return doneRef.current()
    const to = middleOf(suitcase)
    const flight = flyBadge(
      flying,
      { ...from, scale: from.width / FLYING_PX },
      { ...to, scale: 0.2 },
      { arc: 70, spin: 360, ms: 1050 }
    )
    flight.onfinish = () => {
      starBurst(to, 16)
      suitcase.animate([{ scale: 1 }, { scale: 1.3, offset: 0.4 }, { scale: 1 }], {
        duration: 500,
        easing: 'cubic-bezier(0.2, 1.9, 0.4, 1)',
      })
      doneRef.current()
    }
    return () => flight.cancel()
  }, [stage, suitcaseId])

  const pack = () => {
    leftFrom.current = slot && middleOf(slot)
    onPacking()
    setStage('packing')
  }

  return (
    <>
      {(stage === 'arriving' || stage === 'shown') && (
        <Shell label={es.stops.win.kicker} onClose={pack} className="is-win">
          <Notebook
            look="win"
            left={
              <>
                <Picture stop={stop} />
                <div>
                  <p className="stop-kicker">{es.stops.stop(stop.badge.order)}</p>
                  <p className="stop-page-title">{stop.name}</p>
                </div>
                <ul className="stop-facts">
                  <li>
                    <Backpack size={22} aria-hidden />
                    {es.stops.win.remaining(stop.remaining)}
                  </li>
                  {stop.next && (
                    <li>
                      <MapPin size={22} aria-hidden />
                      {es.stops.win.next(stop.next)}
                    </li>
                  )}
                </ul>
              </>
            }
            right={
              <>
                <div ref={setSlot} className="stop-medal">
                  <div className="stop-rays" aria-hidden />
                  {stage === 'shown' && <BadgeArt badge={stop.badge} />}
                </div>
                <div>
                  <p className="stop-kicker is-won">{es.stops.win.kicker}</p>
                  <h2 className="stop-title">{stop.badgeName}</h2>
                </div>
                {stop.lesson && (
                  <p className="stop-lesson">
                    <b>{es.suitcase.know}:</b> {stop.lesson}
                  </p>
                )}
                <button type="button" className="stop-button" data-start onClick={pack}>
                  {es.stops.win.keep}
                </button>
              </>
            }
          />
        </Shell>
      )}
      {(stage === 'arriving' || stage === 'packing') &&
        createPortal(
          <div ref={flyingRef} className="stop-flying" aria-hidden>
            <BadgeArt badge={stop.badge} />
          </div>,
          document.body
        )}
    </>
  )
}

// The visit ended without a badge to give: the postcard of the stop says why.
export const StopHalf = ({
  stop,
  onResume,
  onClose,
}: {
  stop: StopView
  onResume: () => void
  onClose: () => void
}) => (
  <Shell label={es.stops.half.title} onClose={onClose} className="is-card">
    <Picture stop={stop} badge="waiting" />
    <div className="stop-result-body">
      <p className="stop-kicker">{stop.name}</p>
      <h2 className="stop-title">{es.stops.half.title}</h2>
      <p>{es.stops.half.text}</p>
      <Facts stop={{ ...stop, minutes: null }} />
      <div className="stop-result-row">
        <button type="button" className="stop-button is-quiet" onClick={onClose}>
          {es.stops.back}
        </button>
        <button type="button" className="stop-button" data-start onClick={onResume}>
          {es.stops.half.resume}
        </button>
      </div>
    </div>
  </Shell>
)

export const StopAgain = ({ stop, onClose }: { stop: StopView; onClose: () => void }) => (
  <Shell label={es.stops.again.title} onClose={onClose} className="is-card">
    <Picture stop={stop} badge="won" />
    <div className="stop-result-body">
      <p className="stop-kicker">{stop.name}</p>
      <h2 className="stop-title">{es.stops.again.title}</h2>
      <p>{es.stops.again.text}</p>
      <div className="stop-result-row">
        <button type="button" className="stop-button" data-start onClick={onClose}>
          {es.stops.back}
        </button>
      </div>
    </div>
  </Shell>
)
