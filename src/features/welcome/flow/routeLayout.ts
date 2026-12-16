// Where the stops of a route sit on its 800x250 drawing, for any number of them.
export const routeLayout = (count: number) => {
  const points = Array.from({ length: count }, (_, i): [number, number] => [
    count === 1 ? 400 : 70 + (660 * i) / (count - 1),
    i % 2 === 0 ? 180 : 80,
  ])
  const path = points
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y}`
      const [px, py] = points[i - 1]
      const middle = (px + x) / 2
      return `C${middle} ${py} ${middle} ${y} ${x} ${y}`
    })
    .join('')
  // Share of the path walked on reaching a stop (the legs are alike).
  const progress = (at: number) => (count === 1 ? 1 : at / (count - 1))
  return { points, path, progress }
}
