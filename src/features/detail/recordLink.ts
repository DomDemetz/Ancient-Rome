/** The page of a source record, from its key in atlas/sources.json. */
export function linkFor(key: string): { label: string; url: string } | null {
  const [prefix, ...rest] = key.split(':')
  const id = rest.join(':')
  if (prefix === 'vici') {
    return { label: 'vici.org', url: `https://vici.org/vici/${id.replace(/^vici-/, '')}/` }
  }
  // a plain number is a Pleiades place, whatever we file it under
  if (prefix === 'pleiades' || (/^(building|mine|religion)$/.test(prefix) && /^\d+$/.test(id))) {
    return { label: 'Pleiades', url: `https://pleiades.stoa.org/places/${id}` }
  }
  if (prefix === 'dare') {
    return { label: 'DARE', url: `https://dare.ht.lu.se/places/${id}` }
  }
  if (prefix === 'place') {
    if (id.startsWith('dare-'))
      return { label: 'DARE', url: `https://dare.ht.lu.se/places/${id.slice(5)}` }
    if (id.startsWith('pl-'))
      return { label: 'Pleiades', url: `https://pleiades.stoa.org/places/${id.slice(3)}` }
    if (id.startsWith('wd-'))
      return { label: 'Wikidata', url: `https://www.wikidata.org/wiki/${id.slice(3)}` }
    return null
  }
  if (id.startsWith('wd-')) {
    const q = id.match(/Q\d+/)?.[0]
    if (q) return { label: 'Wikidata', url: `https://www.wikidata.org/wiki/${q}` }
  }
  if (prefix === 'port')
    return { label: 'Ancient Ports', url: 'https://www.ancientportsantiques.com/' }
  // the wrecks of our own list have their names and years from there as well
  if (isByHand(key) && prefix !== 'shipwreck') return null
  if (prefix === 'shipwreck' || prefix === 'mine')
    return { label: 'OxREP', url: 'https://oxrep.classics.ox.ac.uk/databases/' }
  if (prefix === 'amphitheater')
    return { label: 'Amphitheatre DB', url: 'https://romanamphitheaters.com/' }
  return null
}

/** From the lists written for this atlas by hand, which are in no database. */
export function isByHand(key: string): boolean {
  return /^(shipwreck:sw|mine:mine|mine:quarry|religion:rel)-/.test(key)
}

const IN_WORDS: Record<string, string> = {
  pleiades: 'Pleiades',
  'Roman-Battles': 'Wikipedia list of battles',
  'roman-amphitheaters': 'Amphitheatre DB',
  'byzantine-curated': 'Our own list',
  Research: 'Our own reading',
}

/** The sources that have no link of their own below the line: DARE stood there twice. */
export function otherSources(names: string[] = [], keys: string[]): string[] {
  const linked = new Set(keys.map((key) => linkFor(key)?.label))
  return [...new Set(names.map((n) => IN_WORDS[n] ?? n))].filter((n) => !linked.has(n))
}
