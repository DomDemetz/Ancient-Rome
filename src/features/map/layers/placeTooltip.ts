import type { PlaceNode } from '@/data/places'
import { NATURE_DARE_TYPES } from './settlementStyles'

/** 14,525 -> "15,000": an estimate should not look like a census. */
export function roundPeople(n: number): string {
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

/** "Philadelphia (Syria)": the province tells namesakes apart in a list; on the
 *  map the place itself does. */
export const PROVINCE_SUFFIX =
  / \((?:Achaea|Aegyptus|Africa Proconsularis|Alpes|Arabia|Asia|Baetica|Bithynia|Britannia|Cappadocia|Cilicia|Corsica|Creta|Cyrenaica|Dacia|Dalmatia|Gallia|Germania|Hispania|Italia|Latium|Lusitania|Lycia|Macedonia|Mauretania|Moesia|Noricum|Numidia|Pannonia|Pontus|Raetia|Sicilia|Silicia|Syria|Thracia|X Venetia)\b.*\)$/

/** "Karambis? Pr." -> "Karambis": an atlas abbreviates what kind of thing it is
 *  and marks its doubts; on the map the shore and the hills say the first. */
export function natureName(name: string): string {
  return name
    .replace(/[?*[\]‘’]/g, '')
    .replace(/ (Inss?\.|Insula|Nesoi|Pr\.)$/, '')
    .replace(/ M\.$/, ' Mons')
    .trim()
}

/** The Barrington Atlas puts a star before a name nobody wrote down: *Camboglanna is
 *  put together by scholars. Others stand in brackets, and of some an inscription
 *  leaves only the beginning: "Dard(...)". The place's page says so in words. */
export const plainName = (name: string): string =>
  name
    .replace(/[*[\]]/g, '')
    .replace(/\(\.+\)/g, '…')
    .trim()

/** What those marks say about the name, in words. */
export function nameNote(name: string): string | undefined {
  if (name.includes('*')) return 'Reconstructed, written nowhere'
  if (name.includes('(..')) return 'Only a part of it is known'
  if (name.endsWith('?')) return 'Not certain that it belongs here'
}

/** What the place is called on a map of that year. */
export function displayName(p: PlaceNode, year: number): string {
  if (p.name === 'Constantinople' && year < 330) return 'Byzantium'
  if (p.ancient && year < p.ancient[1]) return p.ancient[0]
  if (p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type)) return natureName(p.name)
  return plainName(p.name.replace(PROVINCE_SUFFIX, ''))
}
