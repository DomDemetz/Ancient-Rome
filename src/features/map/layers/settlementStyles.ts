import taxonomyJson from '@/data/taxonomy.json'

const TAXONOMY = taxonomyJson as unknown as {
  categories: Record<string, { label: string; color: string; fill: string }>
  kinds: Record<string, { category: SettlementCategory | 'settlement' }>
  sources: { dare: Record<string, string | null> }
}

/** What DARE's type codes say, in words. Codes and kinds are matched in
 *  taxonomy.json; nothing here may disagree with it (settlementStyles.test.ts). */
export const DARE_TYPE_LABELS: Record<number, string> = {
  11: 'City',
  12: 'Town or village',
  13: 'Civitas capital',
  14: 'Villa',
  15: 'Camp',
  16: 'Road station',
  17: 'Legionary fortress',
  18: 'Fort',
  19: 'Oasis',
  21: 'Monastery',
  24: 'Church',
  31: 'Iron Age oppidum',
  32: 'Tumulus',
  34: 'Rural settlement',
  35: 'Fortified hilltop',
  43: 'Rapids',
  46: 'Mountain',
  47: 'Island',
  49: 'Pass',
  50: 'Cape',
  51: 'Bridge',
  52: 'Aqueduct',
  53: 'Fortlet or tower',
  55: 'Road or milestone',
  57: 'Mine or quarry',
  58: 'Workshop',
  61: 'Sanctuary',
  63: 'Cemetery',
  64: 'Monument',
  66: 'Bath',
  76: 'Lighthouse',
}

/** Rapids, mountains, islands, capes: not sites but the lay of the land.
 *  NatureNames letters them on the map. */
export const NATURE_DARE_TYPES = new Set([43, 46, 47, 50])

const dareKinds = Object.entries(TAXONOMY.sources.dare)

/** DARE types that ARE settlements — the only types PlacesLayer renders.
 *  Every other built thing renders through the entity atlas (Sites
 *  categories); build-entity-atlas.py reads the same table. */
export const SETTLEMENT_DARE_TYPES = new Set(
  dareKinds.filter(([, kind]) => kind === 'settlement').map(([t]) => Number(t)),
)

/** structural DARE type → kind for SITE_TYPE_TO_LAYER routing
 *  (search selects a node → the matching Sites category toggles on) */
export const DARE_TYPE_TO_SITE_TYPE: Record<number, string> = Object.fromEntries(
  dareKinds.filter((d): d is [string, string] => !!d[1] && d[1] !== 'settlement'),
)

export type SettlementCategory =
  | 'cities'
  | 'rural'
  | 'military'
  | 'infrastructure'
  | 'religious'
  | 'production'
  | 'funerary'

export const DARE_TYPE_TO_CATEGORY: Record<number, SettlementCategory> = Object.fromEntries(
  dareKinds
    .filter((d): d is [string, string] => !!d[1])
    .map(([t, kind]) => {
      const { category } = TAXONOMY.kinds[kind]!
      return [t, category === 'settlement' ? 'cities' : category]
    }),
)

// THE palette lives in taxonomy.json — this map derives from it so the
// legacy settlement categories can never drift from the atlas colors
export const CATEGORY_STYLES: Record<SettlementCategory, { color: string; label: string }> =
  Object.fromEntries(
    (
      [
        'cities',
        'rural',
        'military',
        'infrastructure',
        'religious',
        'production',
        'funerary',
      ] as const
    ).map((c) => [c, { color: TAXONOMY.categories[c].fill, label: TAXONOMY.categories[c].label }]),
  ) as Record<SettlementCategory, { color: string; label: string }>

export const ALL_CATEGORIES: SettlementCategory[] = [
  'cities',
  'rural',
  'military',
  'infrastructure',
  'religious',
  'production',
  'funerary',
]

export function getSettlementStyle(
  type: number,
  major: boolean,
  zoom: number,
): { color: string; radius: number } {
  const category = DARE_TYPE_TO_CATEGORY[type] ?? 'cities'
  const color = CATEGORY_STYLES[category].color

  const isMajor = major || type === 11 || type === 17
  const radius = isMajor ? (zoom >= 7 ? 4 : 3) : zoom >= 7 ? 3 : 2

  return { color, radius }
}
