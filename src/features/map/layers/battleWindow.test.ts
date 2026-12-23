import { describe, expect, it } from 'vitest'
import { battleOffsets } from './battleWindow'

describe('battleOffsets', () => {
  it('sets battles on one point side by side in the order they were fought', () => {
    const nola = { lat: 40.926, lng: 14.527 }
    const offsets = battleOffsets(
      [
        { id: 'third', year: -214, ...nola },
        { id: 'first', year: -216, ...nola },
        { id: 'second', year: -215, ...nola },
        { id: 'cannae', year: -216, lat: 41.306, lng: 16.132 },
      ],
      18,
    )
    expect(Object.fromEntries(offsets)).toEqual({ first: -18, second: 0, third: 18 })
  })
})
