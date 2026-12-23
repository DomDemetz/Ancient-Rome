import type { Battle } from '@/data/battles'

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

const ROMAN = /\bRom(e\b|an (Republic|Empire)|an-)|\bByzantine Empire/

/** Who won, in words. The data's outcome is Rome's; where Romans fought each
 *  other it is that of the side named first ("Caesar vs Pompey": a defeat is
 *  Pompey's victory). Nothing where nobody knows. */
export function winnerOf(outcome: string, combatants: string): string | null {
  if (outcome === 'draw') return 'Undecided'
  if (outcome !== 'victory' && outcome !== 'defeat') return null
  if (ROMAN.test(combatants)) return outcome === 'victory' ? 'Roman victory' : 'Roman defeat'
  const [first, second] = combatants.split(' vs ')
  const side = outcome === 'victory' ? first : second
  return side ? `Victory of ${side.replace(/^The /, 'the ').replace(/^forces of /, '')}` : null
}

/** Only bare place names ("Artaxata") earn a "Battle of": every longer name in
 *  the list says itself what happened ("Fall of Constantinople"). */
export const battleTitle = (name: string) => (/\s/.test(name) ? name : `Battle of ${name}`)

const known = (s?: string) => (s && !/^(unknown|none|-)$/i.test(s) ? s : undefined)

/** Who fought whom under whom, and who won. The lists name one commander, that
 *  of the side named first: "Hannibal (Carthage)", or he would seem a Roman. */
export function battleFacts(b: Pick<Battle, 'outcome' | 'combatants' | 'commander'>) {
  const sides = known(b.combatants)
  const commander = known(b.commander)
  const [first = ''] = b.combatants.split(/ vs |\//)
  const foreign = sides && ROMAN.test(b.combatants) && !ROMAN.test(first)
  return {
    sides,
    winner: winnerOf(b.outcome, b.combatants) ?? undefined,
    commander: commander && foreign ? `${commander} (${first})` : commander,
  }
}

/** What the description says beyond the name, year and place that the lists
 *  print for every battle: "Battle of Zela (47 BC) near Zile" says nothing. */
export function battleText(description: string): string | null {
  const text = description.replace(/^.{0,80}?\([^)]*\b(BC|AD)\)(\. | near .*|\.?$)/, '')
  return text.trim() || null
}
