import {
  CoordFormat,
  CoordKind,
  GEO_LAT_DEG_MAX,
  GEO_LAT_DEG_MIN,
  GEO_LON_DEG_MAX,
  GEO_LON_DEG_MIN,
  GeoModel,
  type BoundingBox,
  type GeoPolygon,
  type Point,
} from '../core/types.js'
import {
  convertCoordinate,
  convertCoordComponent,
  createBoundingBoxFromDegrees,
} from '../core/libs.js'
import type { Distance, DistanceInUnit } from './types.js'
import { DistanceUnit } from './types.js'

/** Degrees in a half turn (for radian conversion: deg * Math.PI / DEGREES_PER_HALF_TURN). */
const DEGREES_PER_HALF_TURN = 180
/** Minimum polygon vertices for a valid polygon (triangle). */
const MIN_POLYGON_VERTS = 3

const EARTH_RADIUS_M = 6_371_000
const METERS_PER_DEGREE_LAT = (Math.PI / DEGREES_PER_HALF_TURN) * EARTH_RADIUS_M

const METERS_PER: Readonly<Record<DistanceUnit, number>> = {
  [DistanceUnit.Meters]: 1,
  [DistanceUnit.Kilometers]: 1_000,
  [DistanceUnit.Miles]: 1_609.344,
  [DistanceUnit.Feet]: 0.304_8,
}

const _assertValidDistance = (value: number): void => {
  if (Number.isNaN(value) || value < 0 || !Number.isFinite(value)) {
    throw new Error(`Invalid distance: ${value}`)
  }
}

/**
 * Creates a typed distance in the given unit (validates non-negative, finite).
 * Single entry point for distance values; use convertDistance to change units.
 */
export const distance = <U extends DistanceUnit>(
  value: number,
  unit: U
): DistanceInUnit<U> => {
  _assertValidDistance(value)
  return { value: value as DistanceInUnit<U>['value'], unit }
}

/**
 * Converts a distance to another unit. Return type is the bounded type for that unit.
 */
export const convertDistance = <T extends DistanceUnit>(
  d: Distance,
  toUnit: T
): DistanceInUnit<T> => {
  const meters = d.value * METERS_PER[d.unit]
  const converted = meters / METERS_PER[toUnit]
  _assertValidDistance(converted)
  return { value: converted as DistanceInUnit<T>['value'], unit: toUnit }
}

/**
 * Creates a bounding box centered at the given point that contains all points
 * within the given distance. Returns BoundingBox with Lat/Lon (CoordComponents), not numbers.
 */
export const createBoundingBox = (center: Point, d: Distance): BoundingBox => {
  const { lat: latNum, lon: lonNum } = convertCoordinate(
    center,
    CoordFormat.Float
  )
  const distMeters = convertDistance(d, DistanceUnit.Meters).value

  const deltaLat = distMeters / METERS_PER_DEGREE_LAT
  const latRad = (latNum * Math.PI) / DEGREES_PER_HALF_TURN
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos(latRad)
  const atPole = Math.abs(latNum) >= GEO_LAT_DEG_MAX || metersPerDegreeLon <= 0
  const deltaLon = atPole ? 0 : distMeters / metersPerDegreeLon
  const minLonDeg = atPole
    ? GEO_LON_DEG_MIN
    : Math.max(GEO_LON_DEG_MIN, lonNum - deltaLon)
  const maxLonDeg = atPole
    ? GEO_LON_DEG_MAX
    : Math.min(GEO_LON_DEG_MAX, lonNum + deltaLon)

  const minLatDeg = Math.max(GEO_LAT_DEG_MIN, latNum - deltaLat)
  const maxLatDeg = Math.min(GEO_LAT_DEG_MAX, latNum + deltaLat)

  return createBoundingBoxFromDegrees(
    minLatDeg,
    maxLatDeg,
    minLonDeg,
    maxLonDeg
  )
}

/**
 * Returns the great-circle distance between two points (Haversine) as a typed distance.
 * Native computation is in meters; pass unit to get result in that unit.
 *
 * @param point1 - First point (Coordinate pair)
 * @param point2 - Second point (Coordinate pair)
 * @param unit - Unit for the returned distance (default: meters)
 * @returns Typed distance in the requested unit
 */
export const getDistanceBetweenHaversine = <U extends DistanceUnit>(
  point1: Point,
  point2: Point,
  unit: U
): DistanceInUnit<U> => {
  const p1 = convertCoordinate(point1, CoordFormat.Float)
  const p2 = convertCoordinate(point2, CoordFormat.Float)
  const φ1 = (p1.lat * Math.PI) / DEGREES_PER_HALF_TURN
  const φ2 = (p2.lat * Math.PI) / DEGREES_PER_HALF_TURN
  const λ1 = (p1.lon * Math.PI) / DEGREES_PER_HALF_TURN
  const λ2 = (p2.lon * Math.PI) / DEGREES_PER_HALF_TURN
  const Δφ = φ2 - φ1
  const Δλ = λ2 - λ1

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  const metersValue = EARTH_RADIUS_M * c
  return convertDistance(distance(metersValue, DistanceUnit.Meters), unit)
}

/**
 * True if the point is inside the bounding box (inclusive). Converts box bounds to degrees for comparison.
 */
export const isPointInBoundingBox = (
  point: Point,
  box: BoundingBox
): boolean => {
  const { lat, lon } = convertCoordinate(point, CoordFormat.Float)
  const minLat = convertCoordComponent(
    box.minLat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const maxLat = convertCoordComponent(
    box.maxLat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const minLon = convertCoordComponent(
    box.minLon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  const maxLon = convertCoordComponent(
    box.maxLon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  return lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon
}

/**
 * True if the point is within the given distance of the center (Haversine).
 *
 * @param center - Center point
 * @param point - Point to test
 * @param d - Radius (typed distance in any unit)
 */
export const isPointWithinDistance = (
  center: Point,
  point: Point,
  d: Distance
): boolean => {
  const meters = convertDistance(d, DistanceUnit.Meters).value
  return (
    getDistanceBetweenHaversine(center, point, DistanceUnit.Meters).value <=
    meters
  )
}

/**
 * Bounding box that contains all points of the polygon. Returns BoundingBox with Lat/Lon.
 * Does not handle dateline wrapping.
 */
export const boundingBoxFromPolygon = (polygon: GeoPolygon): BoundingBox => {
  if (polygon.length === 0) {
    return createBoundingBoxFromDegrees(0, 0, 0, 0)
  }
  const first = convertCoordinate(polygon[0], CoordFormat.Float)
  const rest = polygon.slice(1)
  const bounds = rest.reduce(
    (acc, pt) => {
      const p = convertCoordinate(pt, CoordFormat.Float)
      return {
        minLat: Math.min(acc.minLat, p.lat),
        maxLat: Math.max(acc.maxLat, p.lat),
        minLon: Math.min(acc.minLon, p.lon),
        maxLon: Math.max(acc.maxLon, p.lon),
      }
    },
    {
      minLat: first.lat,
      maxLat: first.lat,
      minLon: first.lon,
      maxLon: first.lon,
    }
  )
  return createBoundingBoxFromDegrees(
    bounds.minLat,
    bounds.maxLat,
    bounds.minLon,
    bounds.maxLon
  )
}

/**
 * True if the point is inside the polygon (ray-casting). Polygon is closed implicitly.
 * Does not handle dateline wrapping.
 */
export const isPointInPolygon = (
  point: Point,
  polygon: GeoPolygon
): boolean => {
  if (polygon.length < MIN_POLYGON_VERTS) {
    return false
  }
  const { lat: py, lon: px } = convertCoordinate(point, CoordFormat.Float)
  const n = polygon.length
  const indices = Array.from({ length: n }, (_, i) => i)
  return indices.reduce((inside, i) => {
    const j = (i - 1 + n) % n
    const vi = convertCoordinate(polygon[i], CoordFormat.Float)
    const vj = convertCoordinate(polygon[j], CoordFormat.Float)
    const xi = vi.lon
    const yi = vi.lat
    const xj = vj.lon
    const yj = vj.lat
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    return intersect ? !inside : inside
  }, false)
}

export const filterModelsWithinPolygon = (
  models: ReadonlyArray<GeoModel>,
  polygon: GeoPolygon
): ReadonlyArray<GeoModel> => {
  return models.filter(model => isPointInPolygon(model, polygon))
}
