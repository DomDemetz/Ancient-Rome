import L from 'leaflet'

const icons = new Map<string, L.DivIcon>()

/** A drawn or lettered mark. The same look gets the same icon every time: a new
 *  one makes Leaflet build the element again, and a mark rebuilt in the middle
 *  of a zoom jumps to its place instead of moving there. */
export function steadyIcon(options: L.DivIconOptions): L.DivIcon {
  const key = JSON.stringify(options)
  let icon = icons.get(key)
  if (!icon) {
    if (icons.size > 4000) icons.clear()
    icons.set(key, (icon = L.divIcon(options)))
  }
  return icon
}

export const nameIcon = (className: string, html: string) =>
  steadyIcon({ className, html, iconSize: [0, 0] })
