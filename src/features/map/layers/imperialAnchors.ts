/** Fixed anchors where the territory layer prints ROME / the eastern
 *  empire's name. ONE source of truth — TerritoryLayer renders at these,
 *  EmpiresLayer suppresses colliding polity names around them, and
 *  PlacesLayer keeps minor settlement names out from under them.
 *
 *  Each anchor exists only while its territory name actually renders
 *  (status 'controlled' in territories.json) — a claim with no name
 *  behind it silently erased OTTOMAN EMPIRE from the 1453 plate.
 *
 *  Rome's is the middle of what Rome holds, as near as its cities allow: that
 *  is 40 N 15 E from Augustus to 395, in Campania, so the name stands on the
 *  Tyrrhenian Sea beside it (on the mainland it ran straight through Capua,
 *  further south it took Carthage's name off the phone). Close by the city
 *  while that is all there is; in Gaul for the Western Empire of 395 to 455.
 *
 *  Eastern anchor by era: Anatolia while the empire's heart is there; its
 *  Aegean side from the exile at Nicaea on (1204), the rest is the Sultan's;
 *  Thrace west of the city for the late Palaiologan rump, and the sea off the
 *  Morea once Thrace is Ottoman (Adrianople fell around 1369).
 */
export function imperialNameAnchors(year: number): {
  rome?: [number, number]
  'eastern-empire'?: [number, number]
} {
  const rome: [number, number] =
    year < -337 ? [41.2, 11.3] : year >= 395 && year < 455 ? [46.95, 2.9] : [39.8, 13.4]
  return {
    ...(year < 476 && { rome }),
    ...(year >= 395 &&
      year < 1453 && {
        'eastern-empire': (year < 1204
          ? [39.2, 31.5]
          : year < 1330
            ? [38.8, 28.9]
            : year < 1370
              ? [41.9, 25.4]
              : [36.1, 20.6]) as [number, number],
      }),
  }
}

/** The active anchors as a plain list (for obstacle/suppression seeding). */
export function imperialAnchors(year: number): Array<[number, number]> {
  return Object.values(imperialNameAnchors(year))
}
