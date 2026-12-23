import { ROMAN_ROAD_DAWN } from '@/features/map/layers/temporal'
interface TemporalRoadProps {
  major?: boolean
  unknown?: boolean
  startYear?: number
  endYear?: number
  attestedYear?: number | null
  isNamed?: boolean
  territoryYear?: number | null
  declineYear?: number | null
  /** never lay on Roman ground; dated by the nearest */
  beyond?: boolean
}

/**
 * Zoom from which a DARE road segment draws. At empire zoom the territory is
 * the point, so only the named viae and DARE's certain major roads carry it;
 * uncertain majors and certain minors join at 6, uncertain minors at 7.
 */
export function roadMinZoom(props: TemporalRoadProps): number {
  if (props.beyond) return 7
  if (props.isNamed) return 0
  if (props.major && !props.unknown) return 0
  if (props.major || !props.unknown) return 6
  return 7
}

/** From here in, the detailed network (Itiner-e) stands in for DARE's. */
export const DETAIL_ROADS_MIN_ZOOM = 7

/** A road of unknown date is there 20 years after the land became Roman, and
 *  no road before the Via Appia: Latium's would else appear in 730 BC. */
function builtBy(territoryYear: number): number {
  return Math.max(territoryYear + 20, ROMAN_ROAD_DAWN)
}

/**
 * Determines whether a road segment should be visible at the given year.
 */
export function shouldShowRoad(props: TemporalRoadProps, currentYear: number): boolean {
  // Named DARE roads: use attested year, no territory logic
  if (props.attestedYear != null) {
    return currentYear >= props.attestedYear
  }

  // A date from the source itself
  if (props.startYear != null && props.startYear !== 0) {
    if (props.startYear > currentYear) return false
    if (props.endYear != null && props.endYear !== 0 && props.endYear < currentYear) return false
    return true
  }

  // Territory-correlated: visibility year = territoryYear + 20
  if (props.territoryYear != null) {
    if (currentYear < builtBy(props.territoryYear)) return false

    // Decline: hidden after 50 years past decline start
    if (props.declineYear != null && currentYear > props.declineYear + 50) return false

    return true
  }

  // No temporal data at all: visible from
  // the dawn of Roman road-building (Via Appia, 312 BC) — "always visible"
  // painted a road network over 700 BC Italy. Decline still respected.
  if (currentYear < ROMAN_ROAD_DAWN) return false
  if (props.declineYear != null && currentYear > props.declineYear + 50) return false
  return true
}

/** Via Appia, the first great Roman road — undated segments appear here. */

/**
 * Computes the opacity for a road segment at the given year.
 * Handles fade-in (30-year ramp) and decline (50-year decay).
 * Named roads have no fade-in (instant appearance).
 */
export function getRoadOpacity(
  props: TemporalRoadProps,
  currentYear: number,
  baseOpacity: number,
): number {
  // Named roads: instant appearance, no fade-in
  if (props.isNamed && props.attestedYear != null) {
    let opacity = baseOpacity
    if (props.declineYear != null && currentYear > props.declineYear) {
      const decay = Math.min(1, (currentYear - props.declineYear) / 50)
      opacity *= 1 - decay
    }
    return opacity
  }

  // Compute visibility year; roads with no temporal data at all are always
  // visible (shouldShowRoad lets them through), so they get no fade-in
  let opacity: number
  if (props.startYear != null && props.startYear !== 0) {
    const fadeIn = Math.min(1, Math.max(0, (currentYear - props.startYear) / 30))
    opacity = baseOpacity * fadeIn
  } else if (props.territoryYear != null) {
    const fadeIn = Math.min(1, Math.max(0, (currentYear - builtBy(props.territoryYear)) / 30))
    opacity = baseOpacity * fadeIn
  } else {
    opacity = baseOpacity
  }

  // Decline over 50 years
  if (props.declineYear != null && currentYear > props.declineYear) {
    const decay = Math.min(1, (currentYear - props.declineYear) / 50)
    opacity *= 1 - decay
  }

  return opacity
}

/**
 * Returns a dashArray string for decline styling, or undefined for normal.
 */
export function getDeclineDash(
  declineYear: number | null | undefined,
  currentYear: number,
  hypothetical: boolean,
): string | undefined {
  if (declineYear != null && currentYear > declineYear) {
    return currentYear > declineYear + 25 ? '4 6' : '6 4'
  }
  return hypothetical ? '4 3' : undefined
}

export { ROMAN_ROAD_DAWN }
