import { describe, expect, it } from 'vitest'
import type { PlaceNode } from '@/data/places'
import { displayName } from './placeTooltip'

const named = (name: string) => displayName({ name } as PlaceNode, 100)

describe('the name on the map', () => {
  it('has no star: that is how the Barrington Atlas marks a reconstructed name', () => {
    expect(named('*Camboglanna')).toBe('Camboglanna')
    expect(named('Vicus *Scaptia')).toBe('Vicus Scaptia')
  })
})
