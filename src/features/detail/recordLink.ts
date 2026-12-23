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
  // our own lists of wrecks, mines and quarries are in no database
  if (/^(sw|mine|quarry)-/.test(id)) return null
  if (prefix === 'shipwreck' || prefix === 'mine')
    return { label: 'OxREP', url: 'https://oxrep.classics.ox.ac.uk/databases/' }
  if (prefix === 'amphitheater')
    return { label: 'Amphitheatre DB', url: 'https://romanamphitheaters.com/' }
  return null
}
