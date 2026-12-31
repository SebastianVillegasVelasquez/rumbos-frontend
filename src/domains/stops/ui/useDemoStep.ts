import { useEffect, useState } from 'react'
import { es } from '../../../i18n/es.ts'
import { isCalm } from './motion.ts'

const EACH_MS = 2_800

// The steps of the demo go by on their own until someone picks one.
export const useDemoStep = (first = 0) => {
  const [step, setStep] = useState(first)
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (held || isCalm()) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep((current) => (current + 1) % es.stops.howSteps.length)
    }, EACH_MS)
    return () => window.clearInterval(timer)
  }, [held])
  return {
    step,
    pick: (index: number) => {
      setHeld(true)
      setStep(index)
    },
  }
}
