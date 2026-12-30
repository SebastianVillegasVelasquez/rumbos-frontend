// ColorBrewer "Blues", 6 classes: one hue, monotonic lightness, distinguishable
// with the common color-vision deficiencies. Lighter means fewer completed.
export const HEAT_STOPS = [
  '#eff3ff',
  '#c6dbef',
  '#9ecae1',
  '#6baed6',
  '#2171b5',
  '#08306b',
] as const

export const heatBin = (rate: number): number => {
  const clamped = Math.min(1, Math.max(0, rate))
  return Math.min(HEAT_STOPS.length - 1, Math.floor(clamped * HEAT_STOPS.length))
}

export const heatColor = (rate: number): string => HEAT_STOPS[heatBin(rate)]

// Text on top of a stop: dark ink on the four light stops, white on the rest.
export const heatTextColor = (rate: number): string => (heatBin(rate) <= 3 ? '#1f2937' : '#ffffff')
