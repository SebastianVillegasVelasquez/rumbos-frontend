import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { routeLayout } from './routeLayout.ts'

describe('routeLayout', () => {
  it('keeps every stop on the drawing, from one to six', () => {
    for (let count = 1; count <= 6; count++) {
      const { points, progress } = routeLayout(count)
      assert.equal(points.length, count)
      assert.ok(points.every(([x, y]) => x > 0 && x < 800 && y > 0 && y < 250))
      assert.equal(progress(count - 1), 1)
    }
  })
})
