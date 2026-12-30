import { useEffect, useRef, type CSSProperties, type Dispatch } from 'react'
import { Flag } from 'lucide-react'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeStep } from '../../../../shared/model/welcome.ts'
import type { FlowEvent, FlowState } from '../../../flow/index.ts'
import { useFlowGame } from '../../application/game.ts'
import { routeLayout } from '../../domain/routeLayout.ts'
import { stepperSegments } from '../../domain/stepperModel.ts'
import { Hiker } from './RouteScenery.tsx'
import { useWalkTo } from './useWalkTo.ts'

const text = es.flow

// The flow as a travel route, and its only way forward: the circle after the
// current one glows and takes the traveller on; the flag ends the trip. A
// reached stop can be revisited.
export const FlowRoute = ({
  state,
  steps,
  dispatch,
  onNext,
  canNext,
  nextLabel,
  noteId,
  label = text.progress,
}: {
  state: FlowState
  steps: WelcomeStep[]
  dispatch: Dispatch<FlowEvent>
  onNext: () => void
  canNext: boolean
  nextLabel: string
  noteId?: string
  label?: string
}) => {
  const segments = stepperSegments(state)
  const total = segments.length
  const { points, path, progress } = routeLayout(total + 1)
  const { celebrate } = useFlowGame()
  const done = segments.filter((segment) => segment.done).length
  const counted = useRef(done)
  const list = useRef<HTMLOListElement>(null)
  // A step finished just now is celebrated.
  useEffect(() => {
    if (done > counted.current && list.current) celebrate(list.current)
    counted.current = done
  }, [done, celebrate])
  const place = ([x, y]: [number, number]) => ({ left: `${x / 8}%`, top: `${y / 2.5}%` })
  const target = state.index + 1
  const { going, go } = useWalkTo(state.index)
  const walking = going !== null
  const at = going ?? state.index

  const nextProps = {
    'aria-label': nextLabel,
    'aria-disabled': !canNext || walking,
    'aria-describedby': canNext ? undefined : noteId,
    onClick: () => (canNext ? go(target, onNext) : onNext()),
  }
  const tag = <span className="route-tag">{nextLabel}</span>

  return (
    <div className={`route-strip ${walking ? 'is-walking' : ''}`}>
      <ol
        ref={list}
        aria-label={label}
        className="route-strip-map"
        style={{ '--nodes': total + 1 } as CSSProperties}
      >
        <li aria-hidden className="absolute inset-0">
          <svg className="size-full" viewBox="0 0 800 250" preserveAspectRatio="none">
            <path d={path} className="route-ground" />
            <path
              d={path}
              className="route-walked"
              pathLength={1}
              style={{ strokeDashoffset: 1 - progress(at) }}
            />
          </svg>
        </li>
        {segments.map((segment) => (
          <li key={segment.key}>
            <button
              type="button"
              data-kind={segment.kind}
              className={`route-node ${segment.done ? 'is-won' : ''} ${segment.kind === 'current' ? 'is-current' : ''} ${segment.index === target ? (canNext ? 'is-next' : 'is-waiting') : ''}`}
              style={place(points[segment.index])}
              aria-current={segment.kind === 'current' ? 'step' : undefined}
              {...(segment.index === target
                ? nextProps
                : {
                    disabled: !segment.reachable,
                    'aria-label': text.dot(
                      segment.index + 1,
                      steps[segment.index].title,
                      segment.kind,
                      segment.done
                    ),
                    'aria-disabled': walking,
                    onClick: () => {
                      if (segment.index !== state.index)
                        go(segment.index, () => dispatch({ type: 'goto', index: segment.index }))
                    },
                  })}
            >
              {segment.done && segment.kind !== 'current' ? '✓' : segment.index + 1}
              {segment.index === target && tag}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={`route-node is-end ${target === total ? (canNext ? 'is-next' : 'is-waiting') : ''}`}
            style={place(points[total])}
            {...(target === total ? nextProps : { disabled: true, 'aria-label': text.goal })}
          >
            <Flag size={18} strokeWidth={3} aria-hidden className="mx-auto" />
            {target === total && tag}
          </button>
        </li>
        <li aria-hidden className="route-me" style={place(points[at] ?? points[0])}>
          <Hiker />
        </li>
      </ol>
    </div>
  )
}
