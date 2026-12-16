import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { es } from '../../../i18n/es.ts'
import type { WelcomeVideoStep } from '../../course-map/data/types.ts'
import { useFlowGame } from './game.ts'
import { GameHud } from './GameHud.tsx'

const text = es.flow.words

// Wraps the player with what the step configured: timed words to catch over the
// video, their timeline, and the side question. None of it gates the step.
export const VideoGame = ({
  step,
  reached,
  duration,
  children,
}: {
  step: WelcomeVideoStep
  // The furthest second played, -1 before playing; the length once known.
  reached: number
  duration: number | null
  children: ReactNode
}) => {
  const { reward } = useFlowGame()
  const words = step.words ?? []
  const [taken, setTaken] = useState<number[]>([])
  const [chosen, setChosen] = useState<number[]>([])
  const [paid, setPaid] = useState(false)
  const waiting = words.findIndex((word, i) => word.atSeconds <= reached && !taken.includes(i))

  if (words.length === 0 && !step.question) return children

  const share = (seconds: number) =>
    duration ? `${Math.min(100, (Math.max(0, seconds) / duration) * 100)}%` : '0%'

  return (
    <div className="flow-pad flex flex-col gap-3">
      <GameHud>{words.length > 0 && <span>{text.hint(taken.length, words.length)}</span>}</GameHud>
      <div className={step.question ? 'grid gap-4 lg:grid-cols-[1.7fr_1fr]' : ''}>
        <div className="min-w-0">
          <div className="relative">
            {children}
            {waiting >= 0 && (
              <button
                key={waiting}
                type="button"
                className="game-catch"
                onClick={(event) => {
                  reward(10, event.currentTarget)
                  setTaken((list) => [...list, waiting])
                }}
              >
                {text.catch(words[waiting].text)}
              </button>
            )}
          </div>
          {words.length > 0 && (
            <>
              <div className="relative mx-3 mt-3 h-3 rounded-full bg-ink/15" aria-hidden>
                <div className="h-full rounded-full bg-accent" style={{ width: share(reached) }} />
                {duration !== null &&
                  words.map((word, i) => (
                    <span
                      key={i}
                      className={`absolute -top-1 -ml-2.5 size-5 rounded-full border-[3px] border-ink ${taken.includes(i) ? 'bg-leaf-dark' : 'bg-surface'}`}
                      style={{ left: share(word.atSeconds) }}
                    />
                  ))}
              </div>
              <ul className="mt-3 flex flex-wrap justify-center gap-2" aria-live="polite">
                {taken.map((i) => (
                  <li
                    key={i}
                    className="game-pop rounded-full bg-leaf-dark px-3 py-1 text-sm font-bold text-white"
                  >
                    ✓ {words[i]?.text}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {step.question && (
          <fieldset className="space-y-3">
            <legend className="mb-3 font-heading text-xl font-extrabold">
              {step.question.prompt}
            </legend>
            {step.question.choices.map((choice, i) => (
              <Button
                key={i}
                variant="surface"
                className={`w-full justify-start ${chosen.includes(i) ? '!bg-sun-tint' : ''}`}
                aria-pressed={chosen.includes(i)}
                onClick={(event) => {
                  if (!paid) reward(5, event.currentTarget)
                  setPaid(true)
                  setChosen((list) =>
                    list.includes(i) ? list.filter((item) => item !== i) : [...list, i]
                  )
                }}
              >
                {choice}
              </Button>
            ))}
          </fieldset>
        )}
      </div>
    </div>
  )
}
