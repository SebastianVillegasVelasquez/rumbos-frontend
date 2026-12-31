import { es } from '../../../i18n/es.ts'
import { useDemoStep } from './useDemoStep.ts'

const STEPS = es.stops.howSteps.length

// A small screen that plays what to do inside an activity. It is a drawing of any activity, not
// of this one: they come from different tools, so it promises no arrow and no button.
export const PlayDemo = ({ step, hasClose }: { step: number; hasClose: boolean }) => (
  <div className="stop-demo" data-step={step} aria-hidden>
    <div className="stop-demo-bar">{hasClose && <span>✕</span>}</div>
    <div className="stop-demo-page">
      <i />
      <i />
      <i />
      <i />
      <i />
      <b>{es.stops.finished}</b>
    </div>
    <div className="stop-demo-progress">
      <i />
    </div>
  </div>
)

export const HowToPlay = ({ hasClose }: { hasClose: boolean }) => {
  const { step, pick } = useDemoStep()
  return (
    <div className="grid gap-2.5 pt-1.5">
      <PlayDemo step={step} hasClose={hasClose} />
      <ol className="grid gap-1">
        {es.stops.howSteps.map(([title, text], i) => (
          <li key={title}>
            <button
              type="button"
              className="stop-step"
              aria-current={step === i ? 'step' : undefined}
              onClick={() => pick(i)}
            >
              <b aria-hidden>{i + 1}</b>
              <span>
                {title}: {i === STEPS - 1 && !hasClose ? es.stops.howStepEndNoClose : text}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
