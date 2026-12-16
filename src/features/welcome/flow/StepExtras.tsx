import { useState } from 'react'
import { Plane, Stamp } from 'lucide-react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import { useClosingStatus } from '../../assessment/useClosingStatus.ts'
import type { WelcomeRouteStep } from '../../course-map/data/types.ts'
import { stampFor } from './stamp.ts'

const text = es.flow

// ---- boarding pass: the way into the check-in ------------------------------------

export const BoardingPass = ({ title, onBoard }: { title: string; onBoard: () => void }) => (
  <div className="flow-pad mx-auto flex w-full max-w-2xl flex-col items-center gap-4">
    <div className="border-strong flex w-full flex-col overflow-hidden rounded-lg bg-surface text-ink sm:flex-row">
      <div className="flex-1">
        <p className="bg-coral-dark px-5 py-2 text-xs font-extrabold tracking-widest text-white uppercase">
          {text.pass.heading}
        </p>
        <div className="space-y-3 p-5">
          <p className="flex items-center gap-4 font-heading text-3xl font-extrabold">
            {text.pass.from}
            <Plane size={28} strokeWidth={2.5} aria-hidden />
            {text.pass.to}
          </p>
          <p className="text-sm font-bold">{title}</p>
        </div>
      </div>
      <div className="flex items-center justify-center border-t-2 border-dashed border-ink/40 bg-accent p-5 sm:border-t-0 sm:border-l-2">
        <Button variant="surface" onClick={onBoard}>
          {text.pass.board}
        </Button>
      </div>
    </div>
  </div>
)

// ---- route: one question per stop, retried until right ---------------------------

export const StepRoute = ({
  step,
  onComplete,
}: {
  step: WelcomeRouteStep
  onComplete: () => void
}) => {
  const [at, setAt] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const done = at >= step.stops.length
  const stop = step.stops[at]

  const answer = (option: number) => {
    if (option !== stop.correct) return setWrong(option)
    setWrong(null)
    setAt(at + 1)
    if (at + 1 === step.stops.length) onComplete()
  }

  return (
    <div className="flow-pad mx-auto flex w-full max-w-3xl flex-col gap-4">
      <ol className="flex flex-wrap justify-center gap-2" aria-label={text.route.stops}>
        {step.stops.map((item, i) => (
          <li
            key={i}
            aria-current={i === at ? 'step' : undefined}
            className={`border-soft rounded-md px-3 py-1.5 text-sm font-bold ${
              i < at
                ? 'bg-leaf-dark text-white'
                : i === at
                  ? 'bg-accent text-on-accent'
                  : 'text-ink-soft'
            }`}
          >
            {i < at ? '✓ ' : `${i + 1}. `}
            {item.title}
          </li>
        ))}
      </ol>
      {done ? (
        <p role="status" className="flow-prose text-center font-bold">
          {text.route.complete}
        </p>
      ) : (
        <fieldset className="space-y-3">
          <legend className="flow-prose mb-3 font-bold">{stop.question}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {stop.options.map((option, i) => (
              <Button key={`${at}-${i}`} variant="surface" onClick={() => answer(i)}>
                {option}
              </Button>
            ))}
          </div>
          <p role="status" className="text-sm font-bold text-danger">
            {wrong === null ? '' : text.route.retry}
          </p>
        </fieldset>
      )}
    </div>
  )
}

// ---- stamp: what really happened -------------------------------------------------

export const StepStamp = ({ live }: { live: boolean }) => {
  const [stamped, setStamped] = useState(false)
  // A preview reads nothing: it shows the plain visit stamp.
  const status = useClosingStatus(live)
  const passed = stampFor(status.data) === 'passed'
  return (
    <div className="flow-pad flex flex-col items-center gap-4">
      <div className="border-strong flex min-h-64 w-full max-w-lg flex-col items-center gap-4 rounded-lg bg-surface p-6 text-ink">
        <p className="font-heading text-2xl font-extrabold">{text.stamp.passport}</p>
        {stamped && (
          <p
            role="status"
            className={`flex h-40 w-40 -rotate-12 flex-col items-center justify-center rounded-full border-4 border-double text-xl font-extrabold motion-safe:animate-[stamp-in_.5s_ease-out] ${
              passed ? 'border-leaf-dark text-leaf-dark' : 'border-coral-dark text-coral-dark'
            }`}
          >
            A1
            <span>{passed ? text.stamp.passed : text.stamp.visited}</span>
          </p>
        )}
      </div>
      {!stamped && (
        <Button
          variant="secondary"
          disabled={live && status.isLoading}
          onClick={() => setStamped(true)}
        >
          <Stamp size={18} strokeWidth={2.5} aria-hidden />
          {text.stamp.action}
        </Button>
      )}
    </div>
  )
}
