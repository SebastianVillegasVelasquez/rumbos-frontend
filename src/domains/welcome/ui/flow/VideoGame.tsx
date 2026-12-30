import { useEffect, useId, useState, type ReactNode } from 'react'
import { Maximize2, X } from 'lucide-react'
import { Button } from '../../../../components/ui/Button.tsx'
import { es } from '../../../../i18n/es.ts'
import type { WelcomeVideoStep } from '../../../../shared/model/welcome.ts'
import { useFlowGame } from '../../application/game.ts'
import { GameHud } from './GameHud.tsx'

const text = es.flow.words

// Wraps the player with what the step configured: timed words to catch over the
// video, their timeline, and the side question. None of it gates the step.
export const VideoGame = ({
  step,
  reached,
  duration,
  note,
  children,
}: {
  step: WelcomeVideoStep
  // The furthest second played, -1 before playing; the length once known.
  reached: number
  duration: number | null
  // A line under the player, outside it so the question keeps its height.
  note?: string | null
  children: ReactNode
}) => {
  const { reward } = useFlowGame()
  const words = step.words ?? []
  const [taken, setTaken] = useState<number[]>([])
  const [chosen, setChosen] = useState<number[]>([])
  const [paid, setPaid] = useState(false)
  const [big, setBig] = useState(false)
  const promptId = useId()
  const waiting = words.findIndex((word, i) => word.atSeconds <= reached && !taken.includes(i))

  useEffect(() => {
    if (!big) return
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setBig(false)
    }
    window.addEventListener('keydown', close, true)
    return () => window.removeEventListener('keydown', close, true)
  }, [big])

  const score = words.length > 0 && (
    <GameHud>
      <span>{text.hint(taken.length, words.length)}</span>
    </GameHud>
  )

  const share = (seconds: number) =>
    duration ? `${Math.min(100, (Math.max(0, seconds) / duration) * 100)}%` : '0%'

  return (
    <div className={`video-grid flow-pad ${step.question ? 'has-side' : ''}`}>
      {!step.question && score && <div className="video-top">{score}</div>}
      {/* Enlarged by class only: the player is never remounted, so it keeps playing. */}
      <div
        className={`video-player ${big ? 'video-pop' : ''}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) setBig(false)
        }}
      >
        <div className="video-pop-frame relative">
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
          {big && (
            <Button variant="surface" className="video-pop-close" onClick={() => setBig(false)}>
              <X size={18} strokeWidth={3} aria-hidden />
              {es.flow.video.shrink}
            </Button>
          )}
        </div>
      </div>
      {step.question && (
        <div className="video-side">
          <div className="video-aside-box">
            {score && <div className="video-score">{score}</div>}
            <div role="group" aria-labelledby={promptId} className="video-question">
              <h3 id={promptId} className="font-heading text-xl font-extrabold">
                {step.question.prompt}
              </h3>
              {step.question.choices.map((choice, i) => (
                <Button
                  key={i}
                  variant="surface"
                  className={`video-choice w-full ${chosen.includes(i) ? '!bg-sun-tint' : ''}`}
                  aria-pressed={chosen.includes(i)}
                  onClick={(event) => {
                    if (!paid) reward(5, event.currentTarget)
                    setPaid(true)
                    setChosen((list) =>
                      list.includes(i) ? list.filter((item) => item !== i) : [...list, i]
                    )
                  }}
                >
                  <span className="video-badge" aria-hidden>
                    {chosen.includes(i) ? '✓' : String.fromCharCode(65 + i)}
                  </span>
                  {choice}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="video-under">
        {words.length > 0 && (
          <div className="relative mx-3 h-3 rounded-full bg-ink/15" aria-hidden>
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
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-soft">{note}</p>
          <Button variant="surface" size="sm" dense onClick={() => setBig(true)}>
            <Maximize2 size={16} strokeWidth={3} aria-hidden />
            {es.flow.video.enlarge}
          </Button>
        </div>
        {taken.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2" aria-live="polite">
            {taken.map((i) => (
              <li
                key={i}
                className="game-pop rounded-full bg-leaf-dark px-3 py-1 text-sm font-bold text-white"
              >
                ✓ {words[i]?.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
