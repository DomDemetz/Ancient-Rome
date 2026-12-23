import { describe, expect, it } from 'vitest'
import { loadEmperors, rulersOf } from '.'
import { commonName } from './names'

describe('the emperors', async () => {
  const emperors = await loadEmperors()
  const who = (year: number) => rulersOf(emperors, year).map((e) => e.id.replace(/-\d+$/, ''))

  it('leave no year without one, from Augustus to 1453', () => {
    const years = Array.from({ length: 1480 }, (_, i) => i - 27).filter((y) => y !== 0)
    expect(years.filter((y) => who(y).length === 0)).toEqual([])
  })

  it('are two while there are two courts, the senior one otherwise', () => {
    expect(who(440)).toEqual(['valentinian-iii', 'theodosius-ii'])
    expect(who(480)).toEqual(['julius-nepos', 'zeno'])
    expect(who(330)).toEqual(['constantine-i'])
    expect(who(165)).toEqual(['marcus-aurelius'])
    expect(who(200)).toEqual(['septimius-severus'])
    expect(who(930)).toEqual(['romanos-i'])
    expect(who(950)).toEqual(['constantine-vii'])
  })

  it('go by the names everybody knows', () => {
    const names = emperors.map(commonName)
    for (const n of ['Augustus', 'Caligula', 'Hadrian', 'Philip the Arab', 'Theodosius II'])
      expect(names).toContain(n)
    expect(names).toContain('Zoe and Theodora')
    expect(names.filter((n) => /Augustus .|. Augustus|\d|\(/.test(n))).toEqual([])
  })
})
