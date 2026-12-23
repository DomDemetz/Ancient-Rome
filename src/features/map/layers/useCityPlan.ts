import { useEffect, useState } from 'react'
import { CITY_PLANS, loadCityPlan, type CityPlan } from '@/data/city-plans'
import { useMapViewport } from '@/hooks/useMapViewport'
import { useTimelineStore } from '@/stores/useTimelineStore'

/** From here in a city is a plan, not a dot. */
export const CITY_PLAN_MIN_ZOOM = 12

/** The plan of the city in view: null until it is here, close enough and of its time. */
export function useCityPlan(): CityPlan | null {
  const { zoom, bounds } = useMapViewport()
  const [plan, setPlan] = useState<CityPlan | null>(null)
  const id =
    zoom < CITY_PLAN_MIN_ZOOM
      ? undefined
      : CITY_PLANS.find(
          ({ box: [s, w, n, e] }) =>
            bounds.getSouth() < n &&
            bounds.getNorth() > s &&
            bounds.getWest() < e &&
            bounds.getEast() > w,
        )?.id
  useEffect(() => {
    if (!id) return
    let gone = false
    loadCityPlan(id).then(
      (p) => !gone && setPlan(p),
      () => {}, // offline: the map stays as it was, the next move tries again
    )
    return () => {
      gone = true
    }
  }, [id, bounds])
  const inTime = useTimelineStore(
    (s) => !!plan && s.currentYear >= plan.years[0] && s.currentYear <= plan.years[1],
  )
  return plan && plan.id === id && inTime ? plan : null
}
