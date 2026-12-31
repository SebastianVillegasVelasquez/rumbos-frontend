import { useEffect, useState, type RefObject } from 'react'

// From pressing Tab until the browser says the focus went into the frame.
const TAB_MS = 500

// The keyboard is inside a frame: no browser says it with :focus-visible, only by leaving the
// window with the frame as the active element. A click in it leaves the same way, without a Tab.
export const useFrameRing = (frame: RefObject<HTMLIFrameElement | null>) => {
  const [ring, setRing] = useState(false)
  useEffect(() => {
    let tabbedAt = -Infinity
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab') tabbedAt = event.timeStamp
    }
    const onLeave = (event: FocusEvent) => {
      if (event.target !== window) return
      const inFrame = document.activeElement === frame.current
      setRing(inFrame && event.timeStamp - tabbedAt < TAB_MS)
    }
    const onReturn = () => setRing(false)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('blur', onLeave)
    window.addEventListener('focus', onReturn)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onLeave)
      window.removeEventListener('focus', onReturn)
    }
  }, [frame])
  return ring
}
