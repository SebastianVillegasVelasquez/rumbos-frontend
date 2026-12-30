import { createElement } from 'react'
import { Check, Flag } from 'lucide-react'
import { esAssessment } from '../../../i18n/assessment.es.ts'
import { sectionIcon } from './sectionIcon.ts'

const text = esAssessment.runner

export interface RouteStop {
  key: string
  title: string
  kind: 'current' | 'visited' | 'pending'
  // Every question of the section has an answer.
  answered: boolean
}

// Where stop `index` of `count` is, in percent of the scene: up and down along the way.
const x = (index: number, count: number) => 7 + (86 * index) / Math.max(1, count - 1)
const y = (index: number) => (index % 2 === 0 ? 52 : 34)

const road = (last: number, count: number) => {
  let path = `M${x(0, count)} ${y(0)}`
  for (let i = 1; i <= last; i++) {
    const middle = (x(i, count) + x(i - 1, count)) / 2
    path += `C${middle} ${y(i - 1)} ${middle} ${y(i)} ${x(i, count)} ${y(i)}`
  }
  return path
}

const Walker = () => (
  <svg viewBox="0 0 50 66" width="100%" aria-hidden>
    <rect x="6" y="24" width="16" height="24" rx="6" fill="#b5432f" />
    <circle cx="27" cy="14" r="11" fill="#f2b98f" />
    <path d="M15 11q12-15 25 0l4 2H13z" fill="#ffc425" />
    <rect x="17" y="25" width="20" height="24" rx="8" fill="#3b4592" />
    <path d="M22 47l-4 16M32 47l5 16" stroke="#12284a" strokeWidth="6" strokeLinecap="round" />
    <circle cx="31" cy="14" r="1.6" fill="#12284a" />
  </svg>
)

// The sections of the exam as a walk: one stop each and the goal at the end. The same buttons as
// the segments of the header, which stand in for it where the window has no room (see
// assessment.css: only one of the two is ever shown).
export const ExamRoute = ({
  stops,
  atGoal,
  goto,
}: {
  stops: readonly RouteStop[]
  // Handed in: the walker is at the flag and there is nowhere to go back to.
  atGoal: boolean
  goto: (index: number) => void
}) => {
  const count = stops.length + 1
  const current = stops.findIndex((stop) => stop.kind === 'current')
  const at = atGoal ? stops.length : current === -1 ? stops.length - 1 : current
  return (
    <div className="exam-route" data-testid="exam-route">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="exam-road">
        <path d={road(count - 1, count)} stroke="#12284a" strokeWidth="14" />
        <path d={road(count - 1, count)} stroke="#f3dcae" strokeWidth="10" />
        {at > 0 && <path d={road(at, count)} stroke="#ffc425" strokeWidth="10" />}
      </svg>
      <ol aria-label={text.progress}>
        {stops.map((stop, index) => {
          const done = atGoal || (stop.answered && stop.kind !== 'current')
          return (
            <li key={stop.key} style={{ left: `${x(index, count)}%`, top: `${y(index)}%` }}>
              <button
                type="button"
                className="exam-stop"
                data-kind={done ? 'done' : stop.kind}
                aria-current={!atGoal && stop.kind === 'current' ? 'step' : undefined}
                aria-label={text.sectionDot(
                  index + 1,
                  stop.title,
                  atGoal ? 'visited' : stop.kind,
                  done
                )}
                disabled={atGoal}
                onClick={() => goto(index)}
              >
                {createElement(done ? Check : sectionIcon(stop.key), {
                  size: 22,
                  strokeWidth: 2.5,
                  'aria-hidden': true,
                })}
              </button>
              <span aria-hidden className="exam-stop-name">
                {stop.title}
              </span>
            </li>
          )
        })}
        <li
          aria-hidden
          style={{ left: `${x(count - 1, count)}%`, top: `${y(count - 1)}%` }}
          data-goal
        >
          <span className="exam-stop" data-kind={atGoal ? 'current' : 'pending'}>
            <Flag size={22} strokeWidth={2.5} />
          </span>
          <span className="exam-stop-name">{text.goal}</span>
        </li>
      </ol>
      <div className="exam-walker" style={{ left: `${x(at, count)}%`, top: `${y(at)}%` }}>
        <Walker />
      </div>
    </div>
  )
}
