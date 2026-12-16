import { createContext, useContext } from 'react'

// The playful side of a flow: points and optional sound for this visit only.
// Nothing here is saved, and no progress depends on it.
export interface FlowGame {
  xp: number
  sound: boolean
  toggleSound: () => void
  // Adds points and celebrates from the element that earned them.
  reward: (points: number, from: Element) => void
}

export const FlowGameContext = createContext<FlowGame>({
  xp: 0,
  sound: false,
  toggleSound: () => {},
  reward: () => {},
})

export const useFlowGame = () => useContext(FlowGameContext)

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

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

const COLORS = ['#ffc425', '#b5432f', '#1f6b4f', '#3b4592', '#ffffff']
const STAR = 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)'

const piece = (x: number, y: number, size: number, star: boolean) => {
  const node = document.createElement('i')
  node.setAttribute('aria-hidden', 'true')
  node.className = 'game-fx'
  Object.assign(node.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${size}px`,
    height: `${star ? size : size * 0.6}px`,
    background: COLORS[Math.floor(Math.random() * COLORS.length)],
    ...(star ? { clipPath: STAR } : { borderRadius: '2px' }),
  })
  document.body.appendChild(node)
  return node
}

// A burst of stars from the middle of an element.
export const burst = (from: Element, count = 26) => {
  if (calm()) return
  const box = from.getBoundingClientRect()
  for (let i = 0; i < count; i++) {
    const node = piece(
      box.x + box.width / 2,
      box.y + box.height / 2,
      8 + Math.random() * 10,
      i % 2 === 0
    )
    const angle = Math.random() * Math.PI * 2
    const far = 50 + Math.random() * 130
    const [dx, dy] = [Math.cos(angle) * far, Math.sin(angle) * far]
    node.animate(
      [
        { transform: 'scale(.2)' },
        { transform: `translate(${dx}px,${dy}px) rotate(220deg)`, offset: 0.6 },
        { transform: `translate(${dx}px,${dy + 100}px) rotate(420deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.15,.75,.35,1)' }
    ).onfinish = () => node.remove()
  }
}

export const confettiRain = () => {
  if (calm()) return
  for (let i = 0; i < 110; i++) {
    const node = piece(Math.random() * window.innerWidth, -20, 7 + Math.random() * 9, i % 3 === 0)
    const drift = (Math.random() - 0.5) * 140
    node.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${drift}px,${window.innerHeight + 40}px) rotate(${Math.random() * 900}deg)`,
        },
      ],
      { duration: 2000 + Math.random() * 1800, delay: Math.random() * 900, fill: 'backwards' }
    ).onfinish = () => node.remove()
  }
}
