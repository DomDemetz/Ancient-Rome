import { useMemo } from 'react'
import { Marker } from 'react-leaflet'
import L from 'leaflet'
import type { PlaceNode } from '@/data/places'
import { useMapViewport } from '@/hooks/useMapViewport'
import { esc } from '@/lib/wiki-popup'
import { NATURE_DARE_TYPES } from './settlementStyles'
import { natureName } from './placeTooltip'
import { labelProjector } from './labelCollision'

/** Ranges and mountains everybody has heard of, lettered from the region view
 *  on. Their records only load closer in, so they are written out here (Alps
 *  and Apennines have none). */
const GREAT: Array<[id: string, name: string, lat: number, lng: number]> = [
  ['alpes', 'Alpes', 46.45, 9.6],
  ['appenninus', 'Appenninus Mons', 43.95, 11.55],
  ['dare-41584', 'Pyrenaei Mons', 42.67, 1],
  ['dare-45402', 'Caucasus Mons', 43.35, 42.44],
  ['dare-44459', 'Atlas Mons', 31.06, -7.91],
  ['pl-216830', 'Haemus Mons', 42.72, 24.92],
  ['dare-43309', 'Taurus Mons', 37.84, 35.15],
  ['pl-1063', 'Karpates Oros', 49.16, 20.13],
  ['dare-43802', 'Vosegus Mons', 47.9, 7.1],
  ['dare-43343', 'Cebenna Mons', 44.43, 3.74],
  ['dare-43801', 'Arduenna silva', 50.5, 6.09],
  ['dare-23686', 'Aetna Mons', 37.75, 15.0],
  ['dare-41179', 'Olympus Mons', 40.09, 22.36],
  ['pl-541062', 'Pindus Mons', 40.04, 20.84],
  ['dare-41232', 'Libanus Mons', 34.3, 36.12],
  ['dare-41338', 'Zagrus Mons', 34.01, 48.4],
  ['dare-43724', 'Rhodope Mons', 41.6, 24.57],
  ['dare-22293', 'Vesuvius Mons', 40.82, 14.43],
  ['pl-108724', 'Abnoba Mons', 47.87, 8.0],
  ['dare-43988', 'Soudeta Ore', 50.4, 12.97],
  ['pl-118687', 'Gabreta Hyle', 49.11, 13.14],
  ['dare-41388', 'Garganus Mons', 41.83, 16],
  ['dare-41934', 'Marianus Mons', 38.42, -4.24],
  ['dare-41585', 'Idoubeda Montes', 42.01, -2.88],
  ['dare-45880', 'Skydises Mons', 40.84, 41.16],
  ['dare-41477', 'Idaion Mons', 35.23, 24.77],
  ['pl-501366', 'Athos Mons', 40.16, 24.33],
]
const GREAT_IDS = new Set(GREAT.map(([id]) => id))

const MOUNTAIN = 46
const CAPE = 50

function fromZoom(p: PlaceNode): number {
  const known = !!p.qid
  return p.dare!.type === CAPE ? (known ? 9 : 10) : known ? 8 : 9
}

interface Lettering {
  id: string
  name: string
  lat: number
  lng: number
  kind: 'mountain' | 'water'
  place?: PlaceNode
}

interface Props {
  places: PlaceNode[]
  /** [x, y, half width] in label space of the names already set */
  taken: Array<[x: number, y: number, half: number]>
  onOpen: (p: PlaceNode) => void
}

/** Mountains, islands, capes and rapids by their ancient names, as an old atlas
 *  letters them: no dot, and never over the name of a city. */
export function NatureNames({ places, taken, onOpen }: Props) {
  const { zoom, bounds } = useMapViewport()
  const nature = useMemo(
    () =>
      places
        .filter(
          (p) => p.dare?.type != null && NATURE_DARE_TYPES.has(p.dare.type) && !GREAT_IDS.has(p.id),
        )
        .sort((a, b) => fromZoom(a) - fromZoom(b) || a.id.localeCompare(b.id)),
    [places],
  )
  const great = useMemo(
    () => new Map(places.filter((p) => GREAT_IDS.has(p.id)).map((p) => [p.id, p])),
    [places],
  )
  const set = useMemo(() => {
    if (zoom < 6) return []
    const { x, y } = labelProjector(zoom)
    const claimed = [...taken]
    const out: Lettering[] = []
    const put = (l: Lettering) => {
      if (!bounds.contains([l.lat, l.lng])) return
      const at: [number, number, number] = [x(l.lng), y(l.lat), l.name.length * 3.9 + 8]
      if (
        claimed.some(([cx, cy, w]) => Math.abs(cx - at[0]) < w + at[2] && Math.abs(cy - at[1]) < 16)
      )
        return
      claimed.push(at)
      out.push(l)
    }
    for (const [id, name, lat, lng] of GREAT)
      put({ id, name, lat, lng, kind: 'mountain', place: great.get(id) })
    for (const p of nature)
      if (fromZoom(p) <= zoom)
        put({
          id: p.id,
          name: natureName(p.name),
          lat: p.lat,
          lng: p.lng,
          kind: p.dare!.type === MOUNTAIN ? 'mountain' : 'water',
          place: p,
        })
    return out
  }, [nature, great, taken, zoom, bounds])

  return (
    <>
      {set.map((l) => (
        <Marker
          key={`${l.id}${l.place ? '' : '-'}`}
          position={[l.lat, l.lng]}
          interactive={!!l.place}
          keyboard={false}
          eventHandlers={l.place ? { click: () => onOpen(l.place!) } : undefined}
          icon={L.divIcon({
            className: 'nature-name-wrap',
            html: `<div class="nature-name nature-name--${l.kind}">${esc(l.name)}</div>`,
            iconSize: [0, 0],
          })}
        />
      ))}
    </>
  )
}
