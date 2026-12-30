import {
  CoordFormat,
  CoordKind,
  GEO_LAT_DEG_MAX,
  GEO_LAT_DEG_MIN,
  GEO_LON_DEG_MAX,
  GEO_LON_DEG_MIN,
  type BoundingBox,
  type GeoPolygon,
  type Coordinate,
} from '../core/types.js'
import {
  convertCoordinate,
  createBoundingBox,
  parseCoordComponent,
} from '../core/libs.js'
import { normalizeLon } from '../core/libs-internal.js'
import type { Distance, DistanceInUnit, DistanceValueForUnit } from './types.js'
import { DistanceUnit } from './types.js'

/** Degrees in a half turn (for radian conversion: deg * Math.PI / DEGREES_PER_HALF_TURN). */
const DEGREES_PER_HALF_TURN = GEO_LON_DEG_MAX
/** Degrees in one full longitude turn (0–360). */
const DEGREES_PER_TURN = 360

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
export const createBoundingBoxSquare = (
  center: Coordinate,
  d: Distance
): BoundingBox => {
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

  return createBoundingBox({
    topLeft: {
      lat: parseCoordComponent(maxLatDeg, CoordKind.Lat),
      lon: parseCoordComponent(minLonDeg, CoordKind.Lon),
    },
    topRight: {
      lat: parseCoordComponent(maxLatDeg, CoordKind.Lat),
      lon: parseCoordComponent(maxLonDeg, CoordKind.Lon),
    },
    bottomLeft: {
      lat: parseCoordComponent(minLatDeg, CoordKind.Lat),
      lon: parseCoordComponent(minLonDeg, CoordKind.Lon),
    },
    bottomRight: {
      lat: parseCoordComponent(minLatDeg, CoordKind.Lat),
      lon: parseCoordComponent(maxLonDeg, CoordKind.Lon),
    },
  })
}

/**
 * Pushes a point that went over the pole back into valid lat and flipped lon.
 * Pure: returns [lat', lon'] in valid ranges (lat in [-90,90], lon in [-180,180]).
 */
const _wrapOverPole = (lat: number, lon: number): readonly [number, number] => {
  if (lat > GEO_LAT_DEG_MAX) {
    return [GEO_LON_DEG_MAX - lat, normalizeLon(lon + DEGREES_PER_HALF_TURN)]
  }
  if (lat < GEO_LAT_DEG_MIN) {
    return [GEO_LON_DEG_MIN - lat, normalizeLon(lon + DEGREES_PER_HALF_TURN)]
  }
  return [lat, lon]
}

/**
 * Creates a polygon that approximates a circle around the given center and radius.
 * Radius is converted from distance to degrees. Supports crossing anti-meridian and poles:
 * we work in a continuous coordinate plane (center-relative), then push back to valid
 * [-180,180] lon (normalize) and wrap over the pole when lat would exceed ±90, so the
 * polygon vertex list actually describes the crossing.
 */
export const createCirclePolygon = (
  center: Coordinate,
  distance: Distance
): GeoPolygon => {
  const radiusMeters = convertDistance(distance, DistanceUnit.Meters).value
  const centerFloat = convertCoordinate(center, CoordFormat.Float)
  const latRad = (centerFloat.lat * Math.PI) / DEGREES_PER_HALF_TURN
  const deltaLatDeg = radiusMeters / METERS_PER_DEGREE_LAT
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos(latRad)
  const atPole =
    Math.abs(centerFloat.lat) >= GEO_LAT_DEG_MAX || metersPerDegreeLon <= 0

  if (atPole) {
    const capLat = centerFloat.lat - Math.sign(centerFloat.lat) * deltaLatDeg
    return Array.from({ length: DEGREES_PER_TURN }, (_, i) => {
      const lonRaw = centerFloat.lon + (i * DEGREES_PER_TURN) / DEGREES_PER_TURN
      const lon = normalizeLon(lonRaw)
      return {
        lat: parseCoordComponent(capLat, CoordKind.Lat),
        lon: parseCoordComponent(lon, CoordKind.Lon),
      }
    })
  }

  const deltaLonDeg = radiusMeters / metersPerDegreeLon
  return Array.from({ length: DEGREES_PER_TURN }, (_, i) => {
    const angle = (i * Math.PI) / DEGREES_PER_HALF_TURN
    const latRaw = centerFloat.lat + deltaLatDeg * Math.sin(angle)
    const lonRaw = centerFloat.lon + deltaLonDeg * Math.cos(angle)
    const [lat, lon] = _wrapOverPole(latRaw, lonRaw)
    return {
      lat: parseCoordComponent(lat, CoordKind.Lat),
      lon: parseCoordComponent(normalizeLon(lon), CoordKind.Lon),
    }
  })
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
  point1: Coordinate,
  point2: Coordinate,
  unit: U
): DistanceValueForUnit<U> => {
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
  return convertDistance(distance(metersValue, DistanceUnit.Meters), unit).value
}

/**
 * True if the point is within the given distance of the center (Haversine).
 *
 * @param center - Center point
 * @param point - Coordinate to test
 * @param d - Radius (typed distance in any unit)
 */
export const isPointWithinDistance = (
  center: Coordinate,
  point: Coordinate,
  d: Distance
): boolean => {
  const meters = convertDistance(d, DistanceUnit.Meters).value
  return (
    getDistanceBetweenHaversine(center, point, DistanceUnit.Meters) <= meters
  )
}
