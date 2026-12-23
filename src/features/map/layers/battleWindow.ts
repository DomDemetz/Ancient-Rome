/** How far back a battle stays on the map. Paused: a generation of recent
 *  history (jumping to 200 BC should SHOW the Punic Wars, not a 5-year
 *  sliver). Playing: scaled to speed so battles flare and fade in step.
 *  StatsOverlay counts with the SAME window — the chip must never claim
 *  battles the map isn't drawing. */
export function battleVisibilityWindow(playing: boolean, speed: number): number {
  return playing ? Math.min(50, Math.max(10, Math.round(speed * 12))) : 25
}

/** Pixels to move each battle off its point. Nola was fought over four times,
 *  Bedriacum twice in one year: on one point only the last can be clicked, so
 *  battles that share it stand side by side, in the order they were fought. */
export function battleOffsets(
  battles: readonly { id: string; lat: number; lng: number; year: number }[],
  step: number,
): Map<string, number> {
  const spots = new Map<string, { id: string; year: number }[]>()
  for (const b of battles) {
    const spot = `${b.lat.toFixed(2)},${b.lng.toFixed(2)}`
    spots.set(spot, [...(spots.get(spot) ?? []), b])
  }
  const offsets = new Map<string, number>()
  for (const spot of spots.values()) {
    if (spot.length < 2) continue
    spot.sort((a, b) => a.year - b.year)
    spot.forEach((b, i) => offsets.set(b.id, (i - (spot.length - 1) / 2) * step))
  }
  return offsets
}
