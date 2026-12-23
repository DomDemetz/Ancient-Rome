import { useEffect, useState } from 'react'

export interface WikipediaSummary {
  title: string
  extract?: string
  image?: string
}

/** The opening of the English article on a Wikidata item, asked for live: null
 *  while it is on the way, false when there is none to be had. */
export function useWikipedia(qid: string | undefined): WikipediaSummary | null | false {
  const [found, setFound] = useState<{ qid: string; summary: WikipediaSummary | false } | null>(
    null,
  )
  useEffect(() => {
    if (!qid) return
    let gone = false
    const ask = async (): Promise<WikipediaSummary | false> => {
      const item = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=sitelinks&format=json&origin=*`,
      ).then((r) => r.json())
      const title: string | undefined = item?.entities?.[qid]?.sitelinks?.enwiki?.title
      if (!title) return false
      const page = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      )
      if (!page.ok) return { title }
      const data = await page.json()
      return { title, extract: data.extract, image: data.thumbnail?.source }
    }
    ask()
      .catch(() => false as const) // offline: the record stands without it
      .then((summary) => !gone && setFound({ qid, summary }))
    return () => {
      gone = true
    }
  }, [qid])
  if (!qid) return false
  return found?.qid === qid ? found.summary : null
}
