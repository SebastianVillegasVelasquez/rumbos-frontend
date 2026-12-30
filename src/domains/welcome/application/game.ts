import { createContext, useContext } from 'react'

// The playful side of a flow: points (see flowPoints.ts) and optional sound. No progress
// depends on it.
export interface FlowGame {
  xp: number
  sound: boolean
  toggleSound: () => void
  // Celebrates from an element. A step done pays by itself.
  celebrate: (from: Element) => void
  // Adds a bonus to the current step and celebrates it.
  reward: (points: number, from: Element) => void
}

export const FlowGameContext = createContext<FlowGame>({
  xp: 0,
  sound: false,
  toggleSound: () => {},
  celebrate: () => {},
  reward: () => {},
})

export const useFlowGame = () => useContext(FlowGameContext)

let audio: AudioContext | null = null
export const chime = (notes: number[]) => {
  audio ??= new AudioContext()
  const context = audio
  notes.forEach((frequency, i) => {
    const oscillator = context.createOscillator()
    const volume = context.createGain()
    const at = context.currentTime + i * 0.08
    oscillator.frequency.value = frequency
    volume.gain.setValueAtTime(0.08, at)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18)
    oscillator.connect(volume).connect(context.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.2)
  })
}
