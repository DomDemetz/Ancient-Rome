import { describe, expect, it } from 'vitest'
import emperors from './emperors.json'
import { neighborsOf, type Emperor } from './index'

const all = emperors as Emperor[]
const around = (id: string) => neighborsOf(all, all.find((e) => e.id === id)!).map((e) => e?.id)

describe('the rulers before and after', () => {
  it('follow one another', () => {
    expect(around('hadrian')).toEqual(['trajan', 'antoninus-pius'])
  })

  it('stay at the same court while there are two', () => {
    for (const e of all.filter((e) => e.half)) {
      for (const n of neighborsOf(all, e))
        if (n?.half) expect(n.half, `${e.id} beside ${n.id}`).toBe(e.half)
    }
  })

  it('end with the first and the last', () => {
    expect(neighborsOf(all, all[0]!)[0]).toBeUndefined()
    expect(neighborsOf(all, all.at(-1)!)[1]).toBeUndefined()
  })
})
