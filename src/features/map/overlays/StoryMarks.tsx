import L from 'leaflet'
import { CircleMarker, Marker } from 'react-leaflet'
import { esc } from '@/lib/wiki-popup'
import { useUIStore } from '@/stores/useUIStore'

/** The places a story step speaks of: a ring and a name, above everything. */
export function StoryMarks() {
  const marks = useUIStore((s) => s.storyMarks)
  const dots = useUIStore((s) => s.storyDots)
  return (
    <>
      {dots.map((at) => (
        <CircleMarker
          key={`${at}`}
          center={at}
          radius={4}
          interactive={false}
          pathOptions={{ weight: 1.5, color: '#fffbeb', fillColor: '#dc2626', fillOpacity: 1 }}
        />
      ))}
      {marks.map((m) => (
        <Marker
          key={`${m.name}-${m.at}`}
          position={m.at}
          interactive={false}
          zIndexOffset={1000}
          icon={L.divIcon({
            className: 'story-mark-wrap',
            html: `<div class="story-mark story-mark--${m.side ?? 'right'}"><i></i><b>${esc(m.name)}</b></div>`,
            iconSize: [0, 0],
          })}
        />
      ))}
    </>
  )
}
