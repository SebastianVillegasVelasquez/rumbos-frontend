// The road of the closing journey, in a 1200×680 drawing: one stop per step plus
// the goal, evenly across, rising and falling like a country road. Pure.

export const ROAD_BOX = { width: 1200, height: 680 }

const HEIGHTS = [590, 510, 605, 505, 560]
const LEFT = 90
const RIGHT = 1085

export interface Road {
  points: [number, number][]
  path: string
}

export const closingRoad = (stops: number): Road => {
  const count = Math.max(2, stops)
  const points = Array.from({ length: count }, (_, i): [number, number] => [
    LEFT + ((RIGHT - LEFT) * i) / (count - 1),
    HEIGHTS[i % HEIGHTS.length],
  ])
  const path = points.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x} ${y}`
    const [px, py] = points[i - 1]
    const half = (x - px) / 2
    return `${d} C${px + half} ${py} ${x - half} ${y} ${x} ${y}`
  }, '')
  return { points, path }
}
