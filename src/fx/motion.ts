import { useSyncExternalStore } from 'react'

// Whether things on the screen may move by themselves. Two ways to say no: the system's reduced
// motion, and the switch in the settings, for who cannot change the system's. Off by default.

const STORAGE_KEY = 'rumbos.motionPaused'
// Read by styles/motion.css, which stops what the stylesheets animate.
const ATTRIBUTE = 'data-motion'

const listeners = new Set<() => void>()

const readStored = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

const mark = (paused: boolean) => {
  if (typeof document === 'undefined') return
  if (paused) document.documentElement.setAttribute(ATTRIBUTE, 'paused')
  else document.documentElement.removeAttribute(ATTRIBUTE)
}

let paused = typeof window !== 'undefined' && readStored()
mark(paused)

export const isMotionPaused = () => paused

export const setMotionPaused = (next: boolean) => {
  if (next === paused) return
  paused = next
  mark(next)
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
  } catch {
    // Not remembered; it still stops now.
  }
  listeners.forEach((listener) => listener())
}

export const subscribeMotion = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const prefersReducedMotion = () =>
  paused ||
  (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

export const useMotionPaused = () => useSyncExternalStore(subscribeMotion, isMotionPaused)
