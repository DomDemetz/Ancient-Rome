import { describe, expect, it } from 'vitest'
import { otherSources, linkFor } from './recordLink'

describe('linkFor', () => {
  it('sends numbered records to their Pleiades place', () => {
    for (const key of ['pleiades:805588', 'building:805588', 'mine:805588', 'religion:805588'])
      expect(linkFor(key)).toEqual({
        label: 'Pleiades',
        url: 'https://pleiades.stoa.org/places/805588',
      })
  })

  it('names no database for the lists written by hand', () => {
    for (const key of ['mine:mine-rio-tinto', 'mine:quarry-luna', 'religion:rel-020'])
      expect(linkFor(key)).toBeNull()
  })

  it('still names the ones that come from one', () => {
    expect(linkFor('shipwreck:darmc-wreck-465')?.label).toBe('OxREP')
    // placed by hand, dated by Oxford
    expect(linkFor('shipwreck:sw-004')?.label).toBe('OxREP')
    expect(linkFor('vici:vici-27418')?.url).toBe('https://vici.org/vici/27418/')
  })
})

describe('the sources without a link', () => {
  it('are named once, in words', () => {
    expect(otherSources(['pleiades', 'DARE', 'ORBIS'], ['place:pl-1', 'dare:2'])).toEqual(['ORBIS'])
    expect(otherSources(['byzantine-curated'], ['x'])).toEqual(['Our own list'])
    expect(otherSources(undefined, ['x'])).toEqual([])
  })
})
