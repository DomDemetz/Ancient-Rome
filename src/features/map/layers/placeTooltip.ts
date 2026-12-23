import type { PlaceNode } from '@/data/places'
import { esc } from '@/lib/wiki-popup'
import { formatYear } from '@/lib/geo'
import { approximateNote } from './approximate'
import {
  DARE_TYPE_LABELS,
  DARE_TYPE_TO_CATEGORY,
  CATEGORY_STYLES,
  NATURE_DARE_TYPES,
} from './settlementStyles'

/** 14,525 -> "15,000": an estimate should not look like a census. */
function roundPeople(n: number): string {
  const step = n >= 10_000 ? 1_000 : n >= 1_000 ? 500 : 100
  return (Math.max(1, Math.round(n / step)) * step).toLocaleString('en')
}

/** ORBIS siteType → popup wording (a place's role in the trade network). */
export const TRADE_ROLE_LABELS: Record<string, string> = {
  major_port: 'Major trade port',
  port: 'Trade port',
  city: 'Trade hub',
  junction: 'Route junction',
}

export function fmtPop(pop: number): string {
  if (pop >= 1000000) return `${(pop / 1000000).toFixed(1)}M`
  if (pop >= 1000) return `${Math.round(pop / 1000)}K`
  return String(pop)
}

/** "Philadelphia (Syria)": the province tells namesakes apart in a list; on the
 *  map the place itself does. */
const PROVINCE_SUFFIX =
  / \((?:Achaea|Aegyptus|Africa Proconsularis|Alpes|Arabia|Asia|Baetica|Bithynia|Britannia|Cappadocia|Cilicia|Corsica|Creta|Dacia|Dalmatia|Gallia|Germania|Hispania|Italia|Lusitania|Lycia|Macedonia|Mauretania|Moesia|Noricum|Numidia|Pannonia|Raetia|Sicilia|Silicia|Syria|Thracia)\b.*\)$/

/** "Karambis? Pr." -> "Karambis": an atlas abbreviates what kind of thing it is
 *  and marks its doubts; on the map the shore and the hills say the first. */
export function natureName(name: string): string {
  return name
    .replace(/[?*[\]‘’]/g, '')
    .replace(/ (Inss?\.|Insula|Nesoi|Pr\.)$/, '')
    .replace(/ M\.$/, ' Mons')
    .trim()
}

/** What the place is called on a map of that year. */
export function displayName(p: PlaceNode, year: number): string {
  if (p.name === 'Constantinople' && year < 330) return 'Byzantium'
  if (p.ancient && year < p.ancient[1]) return p.ancient[0]
  if (p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type)) return natureName(p.name)
  return p.name.replace(PROVINCE_SUFFIX, '')
}

/** Base popup HTML for a canonical place node (before wiki enrichment). */
export function baseTooltipHtml(
  p: PlaceNode,
  name: string,
  pop: number | null,
  year: number,
): string {
  let html = `<div class="map-tooltip-title">${esc(name)}</div>`
  const sub: string[] = []
  const now = p.ancient && name === p.ancient[0] ? p.name : p.modern
  if (now && now !== name) sub.push(esc(now))
  if (sub.length) html += `<div class="map-tooltip-sub">${sub.join(' · ')}</div>`

  const t = p.dare?.type
  const typeLabel = t != null ? DARE_TYPE_LABELS[t] : null
  const category = t != null ? DARE_TYPE_TO_CATEGORY[t] : null
  const categoryLabel = category ? CATEGORY_STYLES[category].label : null
  const details: string[] = []
  // type label OR category, never both — "Major Settlement · Cities &
  // Settlements" said the same thing twice in every settlement popup
  const typeParts = typeLabel ?? categoryLabel
  if (typeParts) details.push(typeParts)
  if (pop != null && pop > 0) details.push(`Pop: ~${fmtPop(pop)}`)
  else if (p.est && year >= -100 && year <= 476) {
    // a city with later counts had its height another time: Byzantium was no Constantinople
    const when = p.populations ? 'under the early emperors' : 'at its Roman height'
    details.push(`Perhaps ${roundPeople(p.est)} people ${when}, judging by its area`)
  }
  // the years say when the name was in use; a mountain is older
  const nature = t != null && NATURE_DARE_TYPES.has(t)
  if (!nature && (p.startYear !== 0 || p.endYear !== 0)) {
    const start = p.startYear !== 0 ? formatYear(p.startYear) : '?'
    const end = p.endYear !== 0 ? formatYear(Math.min(p.endYear, 1453)) : '?'
    details.push(`${start} – ${end}`)
  }
  if (p.vici?.length)
    details.push(`${p.vici.length} archaeological site${p.vici.length > 1 ? 's' : ''}`)
  if (p.orbis) details.push(TRADE_ROLE_LABELS[p.orbis.type] ?? 'Trade site')
  if (p.within) details.push(approximateNote(p.within))
  if (p.near) details.push(`${p.near[1]} km ${p.near[2]} of ${esc(p.near[0])}`)
  if (details.length) html += `<div class="map-tooltip-detail">${details.join(' · ')}</div>`
  if (year >= 0 && pop != null && pop > 0) {
    // population is the one time-varying fact; date it
    html = html.replace(`Pop: ~${fmtPop(pop)}`, `Pop: ~${fmtPop(pop)} (${year} AD)`)
  }
  return html
}
