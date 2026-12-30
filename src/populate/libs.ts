/**
 * Populate libs: stateless parsers for GeoJSON country boundaries.
 */
import type { GeoPolygon, GeoJsonFeature } from '../core/types.js'
import { geoJsonGeometryToShape } from '../core/libs.js'

const MIN_POLYGON_VERTS = 3

const _getIso2 = (feature: GeoJsonFeature): string => {
  const p = feature.properties
  return (p?.['ISO3166-1-Alpha-2'] ??
    p?.ISO_A2 ??
    p?.iso_a2 ??
    p?.ADM0_A3 ??
    '') as string
}

const _getIso3 = (feature: GeoJsonFeature): string => {
  const p = feature.properties
  return (p?.['ISO3166-1-Alpha-3'] ??
    p?.ISO_A3 ??
    p?.iso_a3 ??
    p?.ADM0_A3 ??
    '') as string
}

/** Extract country record from a boundary GeoJSON feature. Returns null if no valid iso2. */
export const countryFromBoundaryFeature = (
  feature: GeoJsonFeature
): Readonly<{
  iso2: string
  name: string
  iso3: string
  shape: GeoPolygon
}> | null => {
  const p = feature.properties
  const iso2 = _getIso2(feature)
  if (!iso2 || iso2.length !== 2) {
    return null
  }
  const name = (p?.name ?? p?.NAME ?? p?.ADMIN ?? iso2) as string
  const iso3 = _getIso3(feature)
  const shape = geoJsonGeometryToShape(feature.geometry)
  if (shape.length < MIN_POLYGON_VERTS) {
    return null
  }
  return { iso2: iso2.toUpperCase(), name, iso3: iso3.toUpperCase(), shape }
}
