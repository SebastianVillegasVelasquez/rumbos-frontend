import { useSyncExternalStore } from 'react'
import type { HostNextLevelMessage } from '../domain/protocol.ts'

// What the host last said about the next level (contract v5.18), per course asked about. Memory
// only, like hostFlow.ts: the session end clears it.
export interface HostNextLevel {
  available: boolean
  name: string
}

let answers = new Map<number | null, HostNextLevel>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const getHostNextLevel = (courseId: number | null): HostNextLevel | null =>
  answers.get(courseId) ?? null

export const setHostNextLevel = ({ courseId, available, name }: HostNextLevelMessage) => {
  answers = new Map(answers).set(courseId, { available, name })
  emit()
}

export const clearHostNextLevel = () => {
  if (answers.size === 0) return
  answers = new Map()
  emit()
}

// Null until the host answers.
export const useHostNextLevel = (courseId: number | null): HostNextLevel | null =>
  useSyncExternalStore(
    subscribe,
    () => getHostNextLevel(courseId),
    () => null
  )
