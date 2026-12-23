import { describe, expect, it } from 'vitest'
import battles from '../../../data/battles/battles.json'
import { battleFacts, battleOffsets, battleText, winnerOf } from './battleWindow'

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

describe('winnerOf', () => {
  it('is Rome or its enemy in a foreign war, whoever is named first', () => {
    expect(winnerOf('defeat', 'Roman Republic vs Carthage')).toBe('Roman defeat')
    expect(winnerOf('victory', 'Carthage vs Roman Republic')).toBe('Roman victory')
    expect(winnerOf('victory', 'Byzantine Empire vs Normans')).toBe('Roman victory')
  })

  it('names the side that won when Romans fight each other', () => {
    expect(winnerOf('victory', 'Constantine vs Maxentius')).toBe('Victory of Constantine')
    expect(winnerOf('defeat', 'Otho vs Vitellius')).toBe('Victory of Vitellius')
    expect(winnerOf('victory', 'forces of Licinius vs forces of Maximinus')).toBe(
      'Victory of Licinius',
    )
  })

  it('says nothing where nobody knows', () => {
    expect(winnerOf('draw', 'Roman Republic vs Carthage')).toBe('Undecided')
    expect(winnerOf('unknown', 'Unknown')).toBeNull()
  })
})

describe('battleFacts', () => {
  const zama = { outcome: 'victory', combatants: 'Carthage vs Roman Republic' } as const

  it('says whose commander it names, if not Rome’s', () => {
    expect(battleFacts({ ...zama, commander: 'Hannibal' }).commander).toBe('Hannibal (Carthage)')
    expect(
      battleFacts({
        outcome: 'defeat',
        combatants: 'Roman Republic vs Carthage',
        commander: 'Gaius Terentius Varro',
      }).commander,
    ).toBe('Gaius Terentius Varro')
  })

  it('leaves out what the lists do not know', () => {
    expect(battleFacts({ outcome: 'unknown', combatants: 'Unknown', commander: '' })).toEqual({})
  })
})

describe('battleText', () => {
  it('leaves out the name and year, which are the title of the card', () => {
    expect(battleText('Battle of Telamon (225 BC). Romans trap a Gallic army.')).toBe(
      'Romans trap a Gallic army.',
    )
    expect(battleText('Boudica burns Londinium (61 AD) before her defeat.')).toBe(
      'Boudica burns Londinium (61 AD) before her defeat.',
    )
  })

  it('is empty where the lists give only a name and a place', () => {
    expect(battleText('Battle of Trifanum (340 BC) near unidentified, in Caserta')).toBeNull()
    expect(battleText('Battle of Antium (482 BC)')).toBeNull()
  })
})

describe('battles.json', () => {
  it('says who fought wherever it says how it ended', () => {
    const silent = battles.filter((b) => b.outcome !== 'unknown' && b.combatants === 'Unknown')
    expect(silent.map((b) => b.name)).toEqual([])
  })

  it('names commanders, not remarks', () => {
    const remarks = battles.filter((b) => /none|[()†/]|garrison|general /i.test(b.commander))
    expect(remarks.map((b) => b.commander)).toEqual([])
  })
})
