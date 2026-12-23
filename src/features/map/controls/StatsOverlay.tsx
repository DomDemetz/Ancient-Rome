import { useMemo } from 'react'
import { useTimelineStore } from '@/stores/useTimelineStore'
import { useMapLayerStore } from '@/stores/useMapLayerStore'
import { roundPeople } from '@/features/map/layers/placeTooltip'
import { battleVisibilityWindow } from '@/features/map/layers/battleWindow'
import { useMapNavStore } from '@/stores/useMapNavStore'
import { CITY_PLANS } from '@/data/city-plans'

function interpolateRomePopulation(
  populations: { year: number; population: number }[],
  currentYear: number,
): number | null {
  if (populations.length === 0) return null

  const sorted = [...populations].sort((a, b) => a.year - b.year)

  if (currentYear < sorted[0].year) return null
  if (currentYear >= sorted[sorted.length - 1].year) return sorted[sorted.length - 1].population

  // Find bracketing entries
  let lo = sorted[0]
  let hi = sorted[sorted.length - 1]
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i].year <= currentYear && sorted[i + 1].year >= currentYear) {
      lo = sorted[i]
      hi = sorted[i + 1]
      break
    }
  }

  if (lo.year === hi.year) return lo.population

  const t = (currentYear - lo.year) / (hi.year - lo.year)
  return Math.round(lo.population + t * (hi.population - lo.population))
}

function formatPopulation(pop: number): string {
  if (pop >= 1_000_000) {
    return `${Number((pop / 1_000_000).toFixed(1))} million`
  }
  return roundPeople(pop)
}

function formatCount(n: number): string {
  return n.toLocaleString()
}

export function StatsOverlay() {
  const currentYear = useTimelineStore((s) => s.currentYear)

  const showBattles = useMapLayerStore((s) => s.showBattles)
  const battlesData = useMapLayerStore((s) => s.battlesData)
  const showLegions = useMapLayerStore((s) => s.showLegions)
  const legionsData = useMapLayerStore((s) => s.legionsData)
  const shipwreckDs = useMapLayerStore((s) => s.datasetState.shipwreck)
  const showCities = useMapLayerStore((s) => s.showCities)
  const placesData = useMapLayerStore((s) => s.placesData)

  const playing = useTimelineStore((s) => s.playing)
  const speed = useTimelineStore((s) => s.speed)
  const battleCount = useMemo(() => {
    if (!showBattles || !battlesData) return null
    const window = battleVisibilityWindow(playing, speed)
    return battlesData.filter((b) => b.year <= currentYear && currentYear - b.year < window).length
  }, [showBattles, battlesData, currentYear, playing, speed])

  const legionCount = useMemo(() => {
    if (!showLegions || !legionsData) return null
    return legionsData.filter((l) => {
      if (l.founded > currentYear) return false
      if (l.dissolved != null && l.dissolved < currentYear) return false
      return l.bases.some((b) => b.fromYear <= currentYear && b.toYear >= currentYear)
    }).length
  }, [showLegions, legionsData, currentYear])

  const shipwreckCount = useMemo(() => {
    if (!shipwreckDs?.show || !shipwreckDs.data) return null
    return shipwreckDs.data.filter((w) => {
      const start = w.s ?? 0
      const end = w.e ?? 0
      return start <= currentYear && end >= currentYear
    }).length
  }, [shipwreckDs, currentYear])

  // in the streets of another city Rome's number would be taken for that city's
  const elsewhere = useMapNavStore(
    ({ mapView: v }) =>
      !!v &&
      v.zoom >= 12 &&
      CITY_PLANS.some(
        ({ id, box: [s, w, n, e] }) =>
          id !== 'rome' && v.lat > s && v.lat < n && v.lng > w && v.lng < e,
      ),
  )
  const romePopulation = useMemo(() => {
    if (!showCities || !placesData || elsewhere) return null
    // Canonical entity node: Rome is pl-423025 (see ENTITY-MODEL.md)
    const rome =
      placesData.find((p) => p.id === 'pl-423025') ?? placesData.find((p) => p.name === 'Rome')
    if (!rome?.populations) return null
    return interpolateRomePopulation(rome.populations, currentYear)
  }, [showCities, placesData, currentYear, elsewhere])

  // Rome's population leads: it is the atlas's anchor number. Counts of zero are
  // left out: "0 battles, 0 legions" over an early map reads as broken.
  const stats: [value: string, what: string][] = []
  if (romePopulation !== null) stats.push([formatPopulation(romePopulation), 'people in Rome'])
  if (battleCount) stats.push([formatCount(battleCount), 'battles'])
  if (legionCount) stats.push([formatCount(legionCount), 'legions'])
  if (shipwreckCount) stats.push([formatCount(shipwreckCount), 'shipwrecks'])
  if (stats.length === 0) return null

  return (
    <div className="flex flex-wrap gap-x-4 rounded-lg bg-porphyry/90 px-3 py-1.5 text-[13px] text-ivory-dim">
      {stats.map(([value, what]) => (
        <span key={what} className="whitespace-nowrap">
          <span className="text-ivory">{value}</span> {what}
        </span>
      ))}
    </div>
  )
}
