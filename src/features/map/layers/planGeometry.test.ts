import { describe, expect, it } from 'vitest'
import { anchorOf, cutOut, distanceToPath, inArea, roomLines } from './planGeometry'

const square: Array<[number, number]> = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
]

describe('cutOut', () => {
  it('leaves only what lies outside the ring', () => {
    // [lat, lng] lines against a [lng, lat] ring
    expect(
      cutOut(
        [
          [5, -5],
          [5, 15],
        ],
        square,
      ),
    ).toEqual([
      [
        [5, -5],
        [5, 0],
      ],
      [
        [5, 10],
        [5, 15],
      ],
    ])
  })

  it('keeps a line that never enters whole', () => {
    const line: Array<[number, number]> = [
      [20, 0],
      [20, 5],
      [30, 9],
    ]
    expect(cutOut(line, square)).toEqual([line])
  })

  it('drops a line that never leaves', () => {
    expect(
      cutOut(
        [
          [1, 1],
          [2, 8],
        ],
        square,
      ),
    ).toEqual([])
  })
})

describe('hit testing', () => {
  it('counts a courtyard as part of the building', () => {
    const ring = {
      type: 'Polygon' as const,
      coordinates: [square, square.map(([x, y]) => [4 + x / 5, 4 + y / 5])],
    }
    expect(inArea([1, 1], ring)).toBe(true)
    expect(inArea([5, 5], ring)).toBe(true)
    expect(inArea([11, 5], ring)).toBe(false)
  })

  it('measures to the nearest leg of a path', () => {
    expect(
      distanceToPath(
        [5, 3],
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ),
    ).toBe(3)
    expect(
      distanceToPath(
        [13, 14],
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ),
    ).toBe(5)
  })
})

it('names a line at its middle, readable from the left', () => {
  const { at, angle } = anchorOf({
    type: 'LineString',
    coordinates: [
      [10, 0],
      [0, 0],
    ],
  })
  expect(at).toEqual([5, 0])
  expect(Math.abs(angle)).toBeLessThan(1)
})

it('reads the walls of rooms from their steps', () => {
  expect(roomLines([[14484612, 40749512, 10, -20, 0, 5]])).toEqual([
    [
      [40.749512, 14.484612],
      [40.749492, 14.484622],
      [40.749497, 14.484622],
    ],
  ])
})
