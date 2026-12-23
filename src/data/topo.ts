/**
 * Territories and empires ship as TopoJSON: a border that two states or two
 * years share is stored once, which makes the files a quarter of their size
 * and spares the browser the parsing. Packed by scripts/pack-shapes.ts.
 */
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { MultiPolygon, Polygon } from 'geojson'

export type ShapeTopology<P extends object> = Topology<{ shapes: GeometryCollection<P> }>

/** Every shape with the properties it was packed with. */
export function unpackShapes<P extends object>(
  topo: ShapeTopology<P>,
): Array<{ properties: P; geometry: Polygon | MultiPolygon }> {
  return feature(topo, topo.objects.shapes).features.map((f) => ({
    properties: f.properties,
    geometry: f.geometry as Polygon | MultiPolygon,
  }))
}
