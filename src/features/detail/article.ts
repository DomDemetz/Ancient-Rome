import type { WikiEnrichment } from '@/data/wiki'

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)|,.*$|^the /g, '')
    .replace(/theatre/g, 'theater')
    .trim()

const titleOf = (url?: string) =>
  url ? decodeURIComponent(url.split('/wiki/').pop() ?? '').replace(/_/g, ' ') : ''

/** "Cádiz is a city in Spain": the town of today, not what the record is about. */
const A_TOWN =
  /^[^.]{0,160}? is (?:a|an|the|one of) (?![^.]{0,60}\b(?:ancient|former|ruined|archaeolog|roman))[^.]{0,70}\b(?:city|town|village|comune|commune|municipality|capital|port|district|suburb|parish)\b/i

/** Wikidata's "bridge in Dewlish, West Dorset" is a label and no text. */
const A_TEXT = 120

/**
 * What a page says where Pleiades has a line of its own and an article is
 * there too. An article on the very thing says it all: the Roman Forum's line
 * is "The ancient Roman forum." One on something near it (the fort around the
 * bath house) comes after the line, and one on today's town not at all.
 */
export function wordsOf(
  name: string,
  line: string | undefined,
  article: string | null | undefined,
  wiki: Pick<WikiEnrichment, 'wikiTitle' | 'crossRef'>,
): { line?: string; article?: string } {
  if (!article) return { line }
  if (!line) return { article }
  const titles = [wiki.wikiTitle, titleOf(wiki.crossRef?.wikiUrl), wiki.crossRef?.label]
  if (article.length >= A_TEXT && titles.some((t) => t && plain(t) === plain(name)))
    return { article }
  return article.length < A_TEXT || A_TOWN.test(article) ? { line } : { line, article }
}
