import { describe, expect, it } from 'vitest'
import type { PlaceNode } from '@/data/places'
import { displayName, nameNote } from './placeTooltip'

const named = (name: string) => displayName({ name } as PlaceNode, 100)

describe('the name on the map', () => {
  it('has no star: that is how the Barrington Atlas marks a reconstructed name', () => {
    expect(named('*Camboglanna')).toBe('Camboglanna')
    expect(named('Vicus *Scaptia')).toBe('Vicus Scaptia')
  })

  it('has no brackets, and an ellipsis for what is lost', () => {
    expect(named('[Alba Terra]')).toBe('Alba Terra')
    expect(named('Dard(...)')).toBe('Dard…')
    expect(named('Civitas (...)iana')).toBe('Civitas …iana')
    expect(nameNote('Dard(...)')).toBe('Only a part of it is known')
    expect(nameNote('Argos (Achaea)')).toBeUndefined()
  })
})
