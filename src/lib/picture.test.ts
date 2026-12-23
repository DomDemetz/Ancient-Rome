import { describe, expect, it } from 'vitest'
import { filePage, wide } from './picture'

const thumb =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/330px-Colosseo_2020.jpg'

describe('the pictures of the records', () => {
  it('lead to the page that names their author', () => {
    const page = 'https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg'
    expect(filePage(thumb)).toBe(page)
    expect(filePage('https://upload.wikimedia.org/wikipedia/commons/d/de/Colosseo_2020.jpg')).toBe(
      page,
    )
    expect(
      filePage('http://commons.wikimedia.org/wiki/Special:FilePath/Colosseo_2020.jpg?width=400'),
    ).toBe(page)
    expect(filePage('https://upload.wikimedia.org/wikipedia/en/a/ab/Own.jpg')).toBeNull()
  })

  it('come in the width of the header', () => {
    expect(wide(thumb)).toMatch(/\/960px-Colosseo_2020\.jpg$/)
    expect(
      wide('https://commons.wikimedia.org/wiki/Special:FilePath/Colosseo_2020.jpg?width=400'),
    ).toMatch(/Colosseo_2020\.jpg\?width=960$/)
  })
})
