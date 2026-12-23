import { describe, expect, it } from 'vitest'
import { loadNotablePeople } from '.'
import { roleOf } from './role'

describe('roleOf', () => {
  it('names what a person was, as a word of ours', () => {
    expect(roleOf({ role: 'politician' })).toBe('Politician')
    expect(roleOf({ role: 'militar' })).toBe('Soldier')
  })
  it('leaves out what is not an occupation', () => {
    for (const role of ['wife_of', 'killed', 'verheiratet_mit', 'unknown', ''])
      expect(roleOf({ role })).toBeNull()
  })
  it('still has a word for most of them', async () => {
    const people = await loadNotablePeople()
    expect(people.filter(roleOf).length / people.length).toBeGreaterThan(0.85)
  })
})
