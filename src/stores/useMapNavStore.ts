import { create } from 'zustand'

interface FlyTarget {
  lat: number
  lng: number
  zoom?: number
  /** ring the spot on arrival: for a place that was asked for, not for a view */
  mark?: boolean
}

interface MapNavState {
  pendingFlyTo: FlyTarget | null
  flyTo: (lat: number, lng: number, zoom?: number, mark?: boolean) => void
  clearFlyTo: () => void
  mapView: { lat: number; lng: number; zoom: number } | null
  setMapView: (lat: number, lng: number, zoom: number) => void
}

export const useMapNavStore = create<MapNavState>((set) => ({
  pendingFlyTo: null,
  flyTo: (lat, lng, zoom, mark) => set({ pendingFlyTo: { lat, lng, zoom, mark } }),
  clearFlyTo: () => set({ pendingFlyTo: null }),
  mapView: null,
  setMapView: (lat, lng, zoom) => set({ mapView: { lat, lng, zoom } }),
}))

/** The view a shared link asks for (?lat&lng&z), if it is a possible one. */
export function viewFromParams(
  params: URLSearchParams,
): { lat: number; lng: number; zoom: number } | null {
  const read = (key: string) => (params.get(key) ? Number(params.get(key)) : NaN)
  const [lat, lng] = [read('lat'), read('lng')]
  const zoom = params.get('z') ? read('z') : 5
  if (![lat, lng, zoom].every(Number.isFinite) || Math.abs(lat) > 85) return null
  return { lat, lng, zoom: Math.min(16, Math.max(2, Math.round(zoom))) }
}
