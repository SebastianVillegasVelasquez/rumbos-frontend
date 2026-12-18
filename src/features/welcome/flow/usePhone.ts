import { useSyncExternalStore } from 'react'

// A phone-sized window: the journey draws its own layout there (see flow-phone.css,
// which uses the same width).
const QUERY = '(max-width: 639px)'

const subscribe = (change: () => void) => {
  const query = window.matchMedia(QUERY)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}

export const usePhone = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches)
