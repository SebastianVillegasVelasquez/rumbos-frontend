import { useSyncExternalStore } from 'react'
import type { HostBridge } from '../infrastructure/hostBridge.ts'
import type { HostDisplayPrefsMessage } from '../domain/protocol.ts'

export type DisplayPrefs = Pick<HostDisplayPrefsMessage, 'fontScale' | 'contrast' | 'hostBar'>

// Null until the host says it has an accessibility menu.
let current: DisplayPrefs | null = null
const listeners = new Set<() => void>()

const apply = ({ fontScale, contrast }: DisplayPrefs, root: HTMLElement) => {
  root.style.fontSize = fontScale === 1 ? '' : `${Math.round(fontScale * 100)}%`
  root.classList.toggle('high-contrast', contrast)
}

export const followHostDisplayPrefs = (bridge: Pick<HostBridge, 'subscribe'>) =>
  bridge.subscribe((message) => {
    if (message.type !== 'rumbos:host-display-prefs') return
    const { fontScale, contrast, hostBar } = message
    current = { fontScale, contrast, hostBar }
    apply(current, document.documentElement)
    listeners.forEach((listener) => listener())
  })

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useDisplayPrefs = () => useSyncExternalStore(subscribe, () => current)
