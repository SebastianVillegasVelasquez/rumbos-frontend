import { useEffect, useRef, useState } from 'react'
import { calm } from '../../../../fx/confetti.ts'

export const WALK_MS = 900

// The traveller walks first, and what is at the stop changes when they arrive.
// One walk at a time; it is dropped if the flow moves by another way (`from`).
export const useWalkTo = (from: number) => {
  const [walk, setWalk] = useState<{ to: number; from: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const stop = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }

  useEffect(() => stop, [from])

  const going = walk?.from === from ? walk.to : null

  const go = (to: number, arrive: () => void) => {
    if (timer.current !== undefined) return
    if (calm()) return arrive()
    setWalk({ to, from })
    timer.current = window.setTimeout(() => {
      stop()
      setWalk(null)
      arrive()
    }, WALK_MS)
  }

  return { going, go }
}
