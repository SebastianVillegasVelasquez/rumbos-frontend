import { useCallback, useState, type ReactNode } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { es } from '../../../i18n/es.ts'
import { burst, chime, FlowGameContext, useFlowGame } from './game.ts'

export const FlowGameProvider = ({ children }: { children: ReactNode }) => {
  const [xp, setXp] = useState(0)
  const [sound, setSound] = useState(false)
  const reward = useCallback(
    (points: number, from: Element) => {
      setXp((value) => value + points)
      burst(from)
      if (sound) chime([523, 659, 784])
    },
    [sound]
  )
  const toggleSound = () => {
    if (!sound) chime([660])
    setSound(!sound)
  }
  return <FlowGameContext value={{ xp, sound, toggleSound, reward }}>{children}</FlowGameContext>
}

// The navy bar of a playful step: points, whatever the step counts, and sound.
export const GameHud = ({ children }: { children?: ReactNode }) => {
  const { xp, sound, toggleSound } = useFlowGame()
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg bg-ink px-4 py-2 font-extrabold text-white">
      <span key={xp} className="game-pop text-xl text-accent">
        {xp} XP
      </span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <button
        type="button"
        aria-pressed={sound}
        onClick={toggleSound}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-surface px-3 text-sm font-bold text-ink"
      >
        {sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
        {es.flow.game.sound(sound)}
      </button>
    </div>
  )
}
