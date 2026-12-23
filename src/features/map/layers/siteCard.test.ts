import { describe, expect, it } from 'vitest'
import { siteCard, siteKind } from './siteCard'

describe('siteKind', () => {
  it('says the finer kind in plain words', () => {
    expect(siteKind({ k: 'road-station' })).toBe('Road station')
    expect(siteKind({ k: 'port', st: 'major_port' })).toBe('Major port')
    expect(siteKind({ k: 'road', st: 'milestone' })).toBe('Milestone')
    expect(siteKind({ k: 'mine', st: 'gold' })).toBe('Gold mine')
    expect(siteKind({ k: 'mine', st: 'marble' })).toBe('Marble quarry')
    expect(siteKind({ k: 'mine', st: 'unknown' })).toBe('Mine')
    expect(siteKind({ k: 'shipwreck', st: 'amphora' })).toBe('Shipwreck, amphora')
    expect(siteKind({ k: 'other' })).toBe('')
  })
})

describe('siteCard', () => {
  it('gives as much of the dates as a source knows', () => {
    expect(siteCard({ k: 'port', s: -493 }).dates).toBe('from 493 BC')
    expect(siteCard({ k: 'port', e: 300 }).dates).toBe('until 300 AD')
    expect(siteCard({ k: 'shipwreck', s: 79, e: 79 }).dates).toBe('79 AD')
    expect(siteCard({ k: 'villa' }).dates).toBeUndefined()
  })

  it('names what has no name after its kind', () => {
    expect(siteCard({ k: 'watchtower' }).title).toBe('Watchtower')
  })
})
