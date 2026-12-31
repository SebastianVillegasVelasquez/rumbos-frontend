import { prefersReducedMotion } from '../../../fx/motion.ts'
import type { Point } from './types.ts'

export const isCalm = prefersReducedMotion

export const middleOf = (element: Element): Point & { width: number } => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width }
}

// Stars out of a point of the screen.
export const starBurst = (at: Point, count: number) => {
  if (isCalm()) return
  for (let i = 0; i < count; i++) {
    const star = document.createElement('i')
    const angle = Math.random() * Math.PI * 2
    const reach = 60 + Math.random() * count * 4
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach
    star.className = 'stop-star'
    star.setAttribute('aria-hidden', 'true')
    star.style.left = `${at.x}px`
    star.style.top = `${at.y}px`
    star.style.background = ['#ffc425', '#fff', '#ff8a6b', '#6fd6a8'][i % 4]
    document.body.append(star)
    star.animate(
      [
        { transform: 'scale(0.2)' },
        { transform: `translate(${x}px, ${y}px) rotate(220deg) scale(1.2)`, offset: 0.6 },
        { transform: `translate(${x}px, ${y + 80}px) rotate(400deg)`, opacity: 0 },
      ],
      { duration: 1300, easing: 'cubic-bezier(0.15, 0.75, 0.35, 1)' }
    ).onfinish = () => star.remove()
  }
}

// Takes the badge from one point to another, spinning on the way. `element` is the badge, drawn
// at the size it has on the card and centred on 0,0.
export const flyBadge = (
  element: HTMLElement,
  from: Point & { scale: number },
  to: Point & { scale: number },
  { arc, spin, ms }: { arc: number; spin: number; ms: number }
): Animation => {
  const at = (point: Point, scale: number, turn: number) =>
    `translate(${point.x}px, ${point.y}px) perspective(900px) scale(${scale}) rotateY(${turn}deg)`
  const halfway = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - arc }
  return element.animate(
    [
      { transform: at(from, from.scale, 0) },
      { transform: at(halfway, (from.scale + to.scale) / 2 + 0.15, spin / 2), offset: 0.55 },
      { transform: at(to, to.scale, spin) },
    ],
    { duration: ms, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }
  )
}
