import { describe, expect, it } from 'vitest'
import { firstSentence } from './prose'

describe('the first sentence', () => {
  it('goes on after an abbreviation', () => {
    expect(
      firstSentence('Destroyed by the eruption of Mt. Vesuvius in 79 AD. It was found again.'),
    ).toBe('Destroyed by the eruption of Mt. Vesuvius in 79 AD.')
    expect(firstSentence('Built by C. Flaminius. It stood here.')).toBe('Built by C. Flaminius.')
  })

  it('ends after the number of an emperor', () => {
    expect(firstSentence('He fought Theodosius I. The Goths won.')).toBe('He fought Theodosius I.')
  })

  it('is the whole text when there is only one', () => {
    expect(firstSentence('A fort on the Danube')).toBe('A fort on the Danube')
  })
})
