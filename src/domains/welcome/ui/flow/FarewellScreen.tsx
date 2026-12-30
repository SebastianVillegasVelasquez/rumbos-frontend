import { useEffect, useId, useRef } from 'react'
import { ArrowRight, Check, Map as MapIcon, Plane, Star } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { burst, confettiRain } from '../../../../fx/confetti.ts'
import { esFarewell } from '../../../../i18n/farewell.es.ts'
import type { TrainerLevel } from '../../../../shared/model/assessments.ts'
import type { NextLevel } from '../../application/useNextLevel.ts'
import {
  LEVELS,
  nextLevelOf,
  type FarewellMood,
  type FarewellTexts,
} from '../../domain/farewell.ts'
import { FarewellScenery } from './FarewellScenery.tsx'
import { trapFocus } from './trapFocus.ts'

const words = esFarewell

type Stop = keyof typeof words.stops

const stopOf = (level: TrainerLevel, at: TrainerLevel, mood: FarewellMood): Stop => {
  const distance = LEVELS.indexOf(level) - LEVELS.indexOf(at)
  if (distance < 0) return 'done'
  if (distance === 0) return mood === 'passed' ? 'done' : 'current'
  return distance === 1 && mood === 'passed' ? 'next' : 'ahead'
}

export interface FarewellScreenProps {
  level: TrainerLevel
  mood: FarewellMood
  texts: FarewellTexts
  // The course of the next level; null: there is no button to it.
  next: NextLevel | null
  onClose: () => void
}

// The end of the closing, over the whole stage: where the student stands among the four levels
// and the way to the next one.
const FarewellScreen = ({ level, mood, texts, next, onClose }: FarewellScreenProps) => {
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const here = useRef<HTMLLIElement>(null)
  const titleId = useId()
  const following = mood === 'passed' ? nextLevelOf(level) : null
  const allDone = mood === 'passed' && following === null

  useEffect(() => {
    heading.current?.focus()
    if (mood !== 'passed') return
    if (allDone) confettiRain()
    const timer = window.setTimeout(() => here.current && burst(here.current), 700)
    return () => window.clearTimeout(timer)
  }, [mood, allDone])

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="farewell"
      data-level={level}
      data-mood={mood}
      className="fw"
      onKeyDown={(event) => trapFocus(event, root.current)}
    >
      <div className="fw-body">
        <p className="fw-kicker">
          {mood === 'passed' ? words.passedKicker(level) : words.retryKicker(level)}
        </p>
        <h1 ref={heading} id={titleId} tabIndex={-1} className="fw-title font-heading">
          {texts.title}
        </h1>
        <ol className="fw-road" aria-label={words.road}>
          {LEVELS.map((item, i) => {
            const stop = stopOf(item, level, mood)
            return (
              <li
                key={item}
                ref={item === level ? here : undefined}
                className={`fw-stop is-${stop}`}
                style={{ animationDelay: `${0.15 + i * 0.14}s` }}
              >
                <span className="fw-disc">
                  {item}
                  <span className="sr-only">: {words.stops[stop]}</span>
                  {stop === 'done' && (
                    <i className="fw-mark" aria-hidden>
                      {allDone ? (
                        <Star size={16} strokeWidth={3} fill="currentColor" />
                      ) : (
                        <Check size={16} strokeWidth={4} />
                      )}
                    </i>
                  )}
                </span>
                {stop === 'next' && <Plane className="fw-plane" size={26} aria-hidden />}
              </li>
            )
          })}
        </ol>
        <p className="fw-message">{texts.message}</p>
        {following && (
          <p className="fw-ticket">
            <span>{words.destination}</span>
            <b>{following}</b>
            {next?.available && next.name && <span className="fw-course">{next.name}</span>}
          </p>
        )}
        {next?.failed && <p role="status">{words.unavailable}</p>}
        <div className="fw-actions">
          {following && next?.available && (
            <Button variant="secondary" aria-disabled={next.going} onClick={next.go}>
              {next.going ? words.going : words.go(following)}
              <ArrowRight size={20} strokeWidth={3} aria-hidden />
            </Button>
          )}
          <Button variant="surface" onClick={onClose}>
            <MapIcon size={18} strokeWidth={2.5} aria-hidden />
            {words.toMap}
          </Button>
        </div>
      </div>
      <FarewellScenery level={level} />
    </div>
  )
}

export default FarewellScreen
