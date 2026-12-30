import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { closingRoad, ROAD_BOX } from './closingRoad.ts'

describe('the closing road', () => {
  it('has one point per stop, left to right and inside the drawing, for any number', () => {
    for (const stops of [2, 5, 13]) {
      const { points, path } = closingRoad(stops)
      assert.equal(points.length, stops)
      for (const [i, [x, y]] of points.entries()) {
        assert.ok(x > 0 && x < ROAD_BOX.width && y > 0 && y < ROAD_BOX.height)
        if (i > 0) assert.ok(x > points[i - 1][0])
      }
      assert.equal(path.split('C').length, stops)
    }
  })

  it('never draws fewer than a start and a goal', () => {
    assert.equal(closingRoad(1).points.length, 2)
  })
})
