export interface TradeNode {
  id: string
  name: string
  lat: number
  lng: number
  siteType: string
  province: string
  modern: string
  territoryYear?: number | null
  declineYear?: number | null
  /** Canonical place node this site is joined to (places.json id). */
  node?: string
}

export interface TradeRoute {
  id: string
  from: string
  to: string
  transportType: 'road' | 'sea' | 'river'
  distanceKm: number | null
  coordinates: [number, number][]
  territoryYear?: number | null
  declineYear?: number | null
}

export interface TradeNetwork {
  sites: TradeNode[]
  routes: TradeRoute[]
}

import { loadJson } from '@/data/loadJson'

export async function loadTradeNetwork(): Promise<TradeNetwork> {
  return loadJson<TradeNetwork>(() => import('./orbis-temporal.json'))
}
