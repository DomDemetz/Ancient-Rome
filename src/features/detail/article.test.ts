import { describe, expect, it } from 'vitest'
import type { WikiEnrichment } from '@/data/wiki'
import { wordsOf } from './article'

const wiki = (title: string) => ({ wikiTitle: title }) as WikiEnrichment
const FORUM =
  'The Roman Forum, also known by its Latin name Forum Romanum, is a rectangular forum surrounded by the ruins of several important ancient government buildings.'
const FORT =
  "Vindolanda was a Roman auxiliary fort just south of Hadrian's Wall in northern England, which it pre-dated. Excavations show that it was under occupation from roughly 85 AD."
const CADIZ =
  'Cádiz is a city in Spain and the capital of the Province of Cádiz in the autonomous community of Andalusia, on the shore of the Atlantic Ocean.'

describe('the words of a page', () => {
  it('are the article where it is about the very thing', () => {
    expect(wordsOf('Roman Forum', 'The ancient Roman forum.', FORUM, wiki('Roman Forum'))).toEqual({
      article: FORUM,
    })
    expect(
      wordsOf('Theater of Marcellus', 'A theater.', FORUM, wiki('Theatre of Marcellus')).line,
    ).toBeUndefined()
  })

  it('begin with the line of Pleiades where the article is about something near', () => {
    const line = 'One of two Roman Bath Houses known at Vindolanda.'
    expect(wordsOf('Roman baths', line, FORT, wiki('Vindolanda'))).toEqual({ line, article: FORT })
  })

  it('leave out the town of today, and labels', () => {
    const line = 'The theater of Gades.'
    expect(wordsOf('Theater', line, CADIZ, wiki('Cádiz'))).toEqual({ line })
    expect(wordsOf('Villa', line, 'bridge in Dewlish, England, UK', wiki(''))).toEqual({ line })
  })
})
