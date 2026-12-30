// Clear of the screen's edge and of a phone's notch.
export const inset = (side: 'top' | 'right' | 'bottom' | 'left') =>
  `max(0.5rem, env(safe-area-inset-${side}, 0px))`
