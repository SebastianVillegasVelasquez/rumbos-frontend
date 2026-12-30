import { useCallback, useState, type ReactNode } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { es } from '../../../../i18n/es.ts'
import { burst } from '../../../../fx/confetti.ts'
import { chime, FlowGameContext, useFlowGame } from '../../application/game.ts'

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

// Points and sound, for the flow's header.
export const GameControls = () => {
  const { xp, sound, toggleSound } = useFlowGame()
  return (
    <>
      <span key={xp} className="game-pop text-lg font-extrabold text-accent">
        {xp} XP
      </span>
      <button
        type="button"
        aria-pressed={sound}
        aria-label={es.flow.game.sound(sound)}
        title={es.flow.game.sound(sound)}
        onClick={toggleSound}
        className="inline-flex size-11 items-center justify-center rounded-md bg-surface text-ink"
      >
        {sound ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
      </button>
    </>
  )
}

// The navy bar of a playful step: whatever the step counts.
export const GameHud = ({ children }: { children: ReactNode }) => (
  <div className="flex w-full flex-wrap items-center justify-center gap-3 rounded-lg bg-ink px-4 py-2 font-extrabold text-white">
    {children}
  </div>
)
