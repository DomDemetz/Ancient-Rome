import { useMemo } from 'react'
import { CircleMarker, Popup } from 'react-leaflet'
import { INSCRIPTION_COLOR, inscriptionsAround, type EpigraphyPlace } from '@/data/epigraphy'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { buildPopup } from '@/lib/wiki-popup'
import { formatYear } from '@/lib/geo'
import { useMapViewport } from '@/hooks/useMapViewport'

interface EpigraphyLayerProps {
  data: EpigraphyPlace[]
}

/** The fewest inscriptions of the time that earn a dot at this zoom: a map of
 *  every village with one gravestone shows nothing. */
function fewest(zoom: number): number {
  if (zoom <= 5) return 40
  if (zoom === 6) return 12
  if (zoom === 7) return 4
  if (zoom === 8) return 2
  return 1
}

/** Area carries the count. */
function radiusFor(n: number, zoom: number): number {
  return Math.min(16, (1.5 + 0.5 * Math.sqrt(n)) * (zoom >= 7 ? 1.15 : 0.9))
}

export function EpigraphyLayer({ data }: EpigraphyLayerProps) {
  const { zoom, bounds } = useMapViewport()
  const currentYear = useTimelineStore((s) => s.currentYear)

  const visible = useMemo(() => {
    if (zoom < 4) return []
    const min = fewest(zoom)
    const [s, n, w, e] = [bounds.getSouth(), bounds.getNorth(), bounds.getWest(), bounds.getEast()]
    return data
      .filter((p) => p.la >= s && p.la <= n && p.lo >= w && p.lo <= e)
      .map((p) => ({ p, around: inscriptionsAround(p, currentYear) }))
      .filter(({ around }) => around.n >= min)
  }, [data, zoom, bounds, currentYear])

  return (
    <>
      {visible.map(({ p, around }) => (
        <CircleMarker
          key={`${p.la},${p.lo},${p.n}`}
          center={[p.la, p.lo]}
          radius={radiusFor(around.n, zoom)}
          pathOptions={{
            color: INSCRIPTION_COLOR,
            weight: 1,
            opacity: 0.7,
            fillColor: INSCRIPTION_COLOR,
            fillOpacity: 0.3,
          }}
          bubblingMouseEvents={false}
        >
          <Popup offset={[0, -4]} closeButton={false}>
            <span
              dangerouslySetInnerHTML={{
                __html: buildPopup({
                  title: p.n || 'Unnamed find spot',
                  sub: ['Inscriptions', p.m].filter(Boolean).join(' · '),
                  details: [
                    `${around.n.toLocaleString('en')} dated around ${formatYear(around.from)} to ${formatYear(around.from + 50)}`,
                    `${p.c.toLocaleString('en')} recorded in all`,
                  ],
                  source: 'Epigraphic Database Heidelberg',
                }),
              }}
            />
          </Popup>
        </CircleMarker>
      ))}
    </>
  )
}
