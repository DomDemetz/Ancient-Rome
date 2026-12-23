/** Wikimedia keeps its pictures ready in a few widths: the one for a sharp
 *  header. */
export const wide = (url: string) =>
  url
    .replace(/\/(\d+)px-(?=[^/]+$)/, '/960px-')
    .replace(/(\/Special:FilePath\/[^?]+\?width=)\d+$/, '$1960')

/** The page of a picture on Wikimedia Commons, which names who took it and
 *  under which license; null for a picture from elsewhere. */
export function filePage(url: string): string | null {
  const name =
    /upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/?]+)/.exec(url)?.[1] ??
    /commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?]+)/.exec(url)?.[1]
  return name ? `https://commons.wikimedia.org/wiki/File:${name}` : null
}
