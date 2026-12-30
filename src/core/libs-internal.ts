/**
 * Internal libs: not re-exported from the package. For implementation details
 * (e.g. coordinate parsing, degree-space longitude normalization, combined geo key, bbox query building,
 * deterministic UUID5 keys for bulk insert/upsert). Keeps the public API in libs.ts as re-exports only.
 */
import { v5 } from 'uuid'
import {
  EqualitySymbol,
  DatastoreValueType,
  queryBuilder,
  type OrmSearch,
} from 'functional-models'
import {
  GEO_DECIMAL_PLACES,
  GEO_KEY_SENTINEL,
  GEO_LAT_DEG_MAX,
  GEO_LAT_DEG_MIN,
  GEO_LAT_INT_MAX,
  GEO_LAT_INT_MIN,
  GEO_LON_DEG_MAX,
  GEO_LON_DEG_MIN,
  GEO_LON_INT_MAX,
  GEO_LON_INT_MIN,
  CoordKind,
  CoordFormat,
  type GeoJsonPosition,
  type GeoJsonGeometry,
  type BoundingBox,
  type CoordComponent,
  type CoordComponentFor,
  type Coordinate,
  type CoordinateString,
  type CoordinateProtocol,
  type CoordinateFloat,
  type GeoJsonCoordinates,
  type GeoPolygon,
  type Lat,
  type Lon,
  Shape,
  GeoModel,
} from './types.js'

const MAX_RESULTS = 100000

/** Degrees in a half turn (for radian conversion: deg * Math.PI / DEGREES_PER_HALF_TURN). */
const DEGREES_PER_HALF_TURN = GEO_LON_DEG_MAX

const _SCALE_BASE = 10
const DECIMAL_SCALE = _SCALE_BASE ** GEO_DECIMAL_PLACES

const MIN_POLYGON_VERTS = 3

export const createShapeFromGeoJsonCoordinates = (
  geoJson: GeoJsonCoordinates
): Omit<Shape, 'id'> => {
  const polygon = geoJsonRingToPolygon(geoJson)
  const boundingBox = boundingBoxFromPolygon(polygon)
  const crossesAntimeridian = isBoundingBoxCrossingAntiMeridian(boundingBox)
  const latTopInt = convertCoordComponent(
    boundingBox.topLeft.lat,
    CoordKind.Lat,
    CoordFormat.Protocol
  )
  const latBottomInt = convertCoordComponent(
    boundingBox.bottomRight.lat,
    CoordKind.Lat,
    CoordFormat.Protocol
  )
  const lonLeftInt = convertCoordComponent(
    boundingBox.bottomLeft.lon,
    CoordKind.Lon,
    CoordFormat.Protocol
  )
  const lonRightInt = convertCoordComponent(
    boundingBox.topRight.lon,
    CoordKind.Lon,
    CoordFormat.Protocol
  )
  return {
    geoJson: geoJson,
    crossesAntimeridian,
    latTopInt,
    latBottomInt,
    lonLeftInt,
    lonRightInt,
  }
}

/** Convert GeoJSON position array [lon, lat] to our Coordinate. */
export const geoJsonPositionToCoordinate = (
  pos: GeoJsonPosition
): Coordinate => ({
  lat: parseCoordComponent(pos[1], CoordKind.Lat),
  lon: parseCoordComponent(pos[0], CoordKind.Lon),
})

/** Convert a GeoJSON ring (array of [lon, lat]) to GeoPolygon. Drops duplicate closing point. */
export const geoJsonRingToPolygon = (
  ring: ReadonlyArray<GeoJsonPosition>
): GeoPolygon => {
  if (ring.length < MIN_POLYGON_VERTS) {
    return []
  }
  const first = ring[0]
  const last = ring[ring.length - 1]
  const isClosed =
    first !== undefined &&
    last !== undefined &&
    first[0] === last[0] &&
    first[1] === last[1]
  const coords = isClosed ? ring.slice(0, -1) : ring
  return coords.map(geoJsonPositionToCoordinate)
}

/** Extract first exterior ring from GeoJSON geometry to our shape. */
export const geoJsonGeometryToShape = (geom: GeoJsonGeometry): GeoPolygon => {
  if (geom.type === 'Polygon' && geom.coordinates[0]) {
    return geoJsonRingToPolygon(geom.coordinates[0])
  }
  if (geom.type === 'MultiPolygon' && geom.coordinates[0]?.[0]) {
    return geoJsonRingToPolygon(geom.coordinates[0][0])
  }
  return []
}

export const isCoordComponentString = (
  coordinate: CoordComponent
): coordinate is CoordinateString => typeof coordinate === 'string'

export const isCoordComponentProtocol = (
  coordinate: CoordComponent
): coordinate is CoordinateProtocol =>
  typeof coordinate === 'number' && Number.isInteger(coordinate)

export const isCoordComponentFloat = (
  coordinate: CoordComponent
): coordinate is CoordinateFloat =>
  typeof coordinate === 'number' && !Number.isInteger(coordinate)

const _parseLatitudeDegrees = (lat: string): number => {
  const n = Number.parseFloat(lat.trim())
  if (Number.isNaN(n) || n < GEO_LAT_DEG_MIN || n > GEO_LAT_DEG_MAX) {
    throw new Error(`Invalid latitude: ${lat}`)
  }
  return n
}

const _parseLongitudeDegrees = (lon: string): number => {
  const n = Number.parseFloat(lon.trim())
  if (Number.isNaN(n) || n < GEO_LON_DEG_MIN || n > GEO_LON_DEG_MAX) {
    throw new Error(`Invalid longitude: ${lon}`)
  }
  return n
}

const _coordinateToNormalizedString = (
  value: number,
  maxAbs: number
): CoordinateString => {
  if (Number.isNaN(value)) {
    throw new Error(`Invalid coordinate: NaN`)
  }
  if (value < -maxAbs || value > maxAbs) {
    throw new Error(
      `Invalid coordinate: ${value} out of range -${maxAbs}..${maxAbs}`
    )
  }
  const sign = value >= 0 ? '' : '-'
  const abs = Math.abs(value)
  const intPart = Math.floor(abs)
  const decPart = abs - intPart
  const rawScaled = Math.round(decPart * DECIMAL_SCALE)
  const decScaled = rawScaled >= DECIMAL_SCALE ? DECIMAL_SCALE - 1 : rawScaled
  const decStr = String(decScaled).padStart(GEO_DECIMAL_PLACES, '0')
  return `${sign}${intPart}.${decStr}` as CoordinateString
}

const _normalizeLatitudeString = (lat: string): CoordinateString => {
  const n = Number.parseFloat(lat.trim())
  if (Number.isNaN(n)) {
    throw new Error(`Invalid latitude: ${lat}`)
  }
  if (n < GEO_LAT_DEG_MIN || n > GEO_LAT_DEG_MAX) {
    throw new Error(`Invalid latitude: ${lat} out of range -90..90`)
  }
  return _coordinateToNormalizedString(n, GEO_LAT_DEG_MAX)
}

const _normalizeLongitudeString = (lon: string): CoordinateString => {
  const n = Number.parseFloat(lon.trim())
  if (Number.isNaN(n)) {
    throw new Error(`Invalid longitude: ${lon}`)
  }
  if (n < GEO_LON_DEG_MIN || n > GEO_LON_DEG_MAX) {
    throw new Error(`Invalid longitude: ${lon} out of range -180..180`)
  }
  return _coordinateToNormalizedString(n, GEO_LON_DEG_MAX)
}

const _PROTOCOL_OFFSET = 1_000_000_000
const _protocolToDegrees = (c: number, kind: CoordKind): number =>
  kind === CoordKind.Lat
    ? (c - _PROTOCOL_OFFSET) / DECIMAL_SCALE - GEO_LAT_DEG_MAX
    : (c - _PROTOCOL_OFFSET) / DECIMAL_SCALE - GEO_LON_DEG_MAX

const _componentToDegrees = (c: CoordComponent, kind: CoordKind): number => {
  if (isCoordComponentString(c)) {
    return kind === CoordKind.Lat
      ? _parseLatitudeDegrees(c)
      : _parseLongitudeDegrees(c)
  }
  if (isCoordComponentProtocol(c)) {
    const degrees = _protocolToDegrees(c, kind)
    if (
      kind === CoordKind.Lat &&
      (degrees < GEO_LAT_DEG_MIN || degrees > GEO_LAT_DEG_MAX)
    ) {
      throw new Error(
        `Invalid protocol latitude (degrees ${degrees}): out of range -90..90`
      )
    }
    if (
      kind === CoordKind.Lon &&
      (degrees < GEO_LON_DEG_MIN || degrees > GEO_LON_DEG_MAX)
    ) {
      throw new Error(
        `Invalid protocol longitude (degrees ${degrees}): out of range -180..180`
      )
    }
    return degrees
  }
  if (isCoordComponentFloat(c)) {
    if (
      kind === CoordKind.Lat &&
      (c < GEO_LAT_DEG_MIN || c > GEO_LAT_DEG_MAX)
    ) {
      throw new Error(`Invalid latitude (float): ${c} out of range -90..90`)
    }
    if (
      kind === CoordKind.Lon &&
      (c < GEO_LON_DEG_MIN || c > GEO_LON_DEG_MAX)
    ) {
      throw new Error(`Invalid longitude (float): ${c} out of range -180..180`)
    }
    return c
  }
  throw new Error(
    'Unreachable: CoordComponent must be string, protocol, or float'
  )
}

export const convertCoordComponent = <F extends CoordFormat>(
  component: CoordComponent,
  componentKind: CoordKind,
  toFormat: F
): CoordComponentFor<F> => {
  const degrees = _componentToDegrees(component, componentKind)
  const maxAbs =
    componentKind === CoordKind.Lat ? GEO_LAT_DEG_MAX : GEO_LON_DEG_MAX
  if (toFormat === CoordFormat.String) {
    return _coordinateToNormalizedString(
      degrees,
      maxAbs
    ) as CoordComponentFor<F>
  }
  if (toFormat === CoordFormat.Protocol) {
    const raw =
      componentKind === CoordKind.Lat
        ? Math.round((degrees + GEO_LAT_DEG_MAX) * DECIMAL_SCALE)
        : Math.round((degrees + GEO_LON_DEG_MAX) * DECIMAL_SCALE)
    const rawMax =
      componentKind === CoordKind.Lat
        ? GEO_LAT_INT_MAX - GEO_LAT_INT_MIN
        : GEO_LON_INT_MAX - GEO_LON_INT_MIN
    const rawClamped = Math.max(0, Math.min(rawMax, raw))
    return (_PROTOCOL_OFFSET + rawClamped) as CoordComponentFor<F>
  }
  return degrees as CoordComponentFor<F>
}

export const convertCoordinate = <F extends CoordFormat>(
  coord: Coordinate,
  toFormat: F
): F extends CoordFormat.Float
  ? Readonly<{ lat: number; lon: number }>
  : Readonly<{ lat: CoordComponentFor<F>; lon: CoordComponentFor<F> }> => {
  if (toFormat === CoordFormat.Float) {
    return {
      lat: _componentToDegrees(coord.lat, CoordKind.Lat),
      lon: _componentToDegrees(coord.lon, CoordKind.Lon),
    } as F extends CoordFormat.Float
      ? Readonly<{ lat: number; lon: number }>
      : Readonly<{ lat: CoordComponentFor<F>; lon: CoordComponentFor<F> }>
  }
  return {
    lat: convertCoordComponent(coord.lat, CoordKind.Lat, toFormat),
    lon: convertCoordComponent(coord.lon, CoordKind.Lon, toFormat),
  } as F extends CoordFormat.Float
    ? Readonly<{ lat: number; lon: number }>
    : Readonly<{ lat: CoordComponentFor<F>; lon: CoordComponentFor<F> }>
}

export const polygonToGeoJson = (polygon: GeoPolygon): GeoJsonCoordinates =>
  polygon.map(c => {
    const f = convertCoordinate(c, CoordFormat.Float)
    return [f.lon, f.lat] as const
  })

export const geoJsonToPolygon = (geoJson: GeoJsonCoordinates): GeoPolygon =>
  geoJson.map(([lon, lat]) => ({
    lat: parseCoordComponent(lat, CoordKind.Lat),
    lon: parseCoordComponent(lon, CoordKind.Lon),
  }))

const _isString = (value: string | number): value is string =>
  typeof value === 'string'

const _isDegreeRange = (value: number, kind: CoordKind): boolean =>
  kind === CoordKind.Lat
    ? value >= GEO_LAT_DEG_MIN && value <= GEO_LAT_DEG_MAX
    : value >= GEO_LON_DEG_MIN && value <= GEO_LON_DEG_MAX

const _isProtocolRange = (value: number, kind: CoordKind): boolean =>
  Number.isInteger(value) &&
  (kind === CoordKind.Lat
    ? value >= GEO_LAT_INT_MIN && value <= GEO_LAT_INT_MAX
    : value >= GEO_LON_INT_MIN && value <= GEO_LON_INT_MAX)

const _parseCoordString = (value: string, kind: CoordKind): Lat | Lon =>
  (kind === CoordKind.Lat
    ? _normalizeLatitudeString(value)
    : _normalizeLongitudeString(value)) as Lat | Lon

const _parseCoordDegrees = (value: number, kind: CoordKind): Lat | Lon => {
  const min = kind === CoordKind.Lat ? GEO_LAT_DEG_MIN : GEO_LON_DEG_MIN
  const max = kind === CoordKind.Lat ? GEO_LAT_DEG_MAX : GEO_LON_DEG_MAX
  if (Number.isNaN(value) || value < min || value > max) {
    throw new Error(
      `Invalid ${kind} (degrees): ${value} out of range ${min}..${max}`
    )
  }
  const maxAbs = kind === CoordKind.Lat ? GEO_LAT_DEG_MAX : GEO_LON_DEG_MAX
  return (
    Number.isInteger(value)
      ? _coordinateToNormalizedString(value, maxAbs)
      : value
  ) as Lat | Lon
}

const _parseCoordProtocol = (value: number, kind: CoordKind): Lat | Lon => {
  if (!Number.isInteger(value)) {
    throw new Error(`Invalid ${kind} (protocol): ${value} must be an integer`)
  }
  const min = kind === CoordKind.Lat ? GEO_LAT_INT_MIN : GEO_LON_INT_MIN
  const max = kind === CoordKind.Lat ? GEO_LAT_INT_MAX : GEO_LON_INT_MAX
  if (value < min || value > max) {
    throw new Error(
      `Invalid ${kind} (protocol): ${value} must be ${min}..${max}`
    )
  }
  return value as Lat | Lon
}

export const parseCoordComponent = <T extends CoordKind>(
  value: string | number,
  kind: T
): T extends CoordKind.Lat ? Lat : Lon => {
  if (_isString(value)) {
    return _parseCoordString(value, kind) as T extends CoordKind.Lat ? Lat : Lon
  }
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Invalid coordinate: NaN`)
  }
  if (_isDegreeRange(value, kind)) {
    return _parseCoordDegrees(value, kind) as T extends CoordKind.Lat
      ? Lat
      : Lon
  }
  if (_isProtocolRange(value, kind)) {
    return _parseCoordProtocol(value, kind) as T extends CoordKind.Lat
      ? Lat
      : Lon
  }
  const degRange = kind === CoordKind.Lat ? '-90..90' : '-180..180'
  const protoRange =
    kind === CoordKind.Lat
      ? `${GEO_LAT_INT_MIN}..${GEO_LAT_INT_MAX}`
      : `${GEO_LON_INT_MIN}..${GEO_LON_INT_MAX}`
  throw new Error(
    `Invalid ${kind}: ${value} (degrees ${degRange} or protocol ${protoRange})`
  )
}

export const isBoundingBoxCrossingAntiMeridian = (
  box: BoundingBox
): boolean => {
  const leftLon = _componentToDegrees(box.topLeft.lon, CoordKind.Lon)
  const rightLon = _componentToDegrees(box.topRight.lon, CoordKind.Lon)
  return leftLon > rightLon
}

export const createBoundingBox = ({
  topLeft,
  topRight,
  bottomLeft,
  bottomRight,
}: {
  topLeft: Coordinate
  topRight: Coordinate
  bottomLeft: Coordinate
  bottomRight: Coordinate
}): BoundingBox => ({
  topLeft,
  topRight,
  bottomLeft,
  bottomRight,
})

/** Longitude normalization and bbox query building below. */

/** Degrees in one full longitude turn (0–360). */
const DEGREES_PER_TURN = 360
/** Degrees in half turn; lon range [-180, 180] width. */
const DEGREES_HALF_TURN = 180
/** Number of half-turns to add so (x + shift) % 360 is in [0, 360). */
const _HALF_TURNS_FOR_MOD_SHIFT = 3
const _MOD_SHIFT = DEGREES_HALF_TURN * _HALF_TURNS_FOR_MOD_SHIFT

/**
 * Normalizes longitude (degrees) into [-180, 180], or into [referenceLon - 180, referenceLon + 180)
 * when referenceLon is provided (centered coordinate plane). Pure: modulo only, no mutation.
 * Used internally for polygon/bbox algorithms that cross the anti-meridian.
 */
export const normalizeLon = (lon: number, referenceLon?: number): number => {
  if (referenceLon !== undefined) {
    const shifted =
      ((lon - referenceLon + _MOD_SHIFT) % DEGREES_PER_TURN) - DEGREES_HALF_TURN
    return shifted + referenceLon
  }
  const in360 = ((lon % DEGREES_PER_TURN) + DEGREES_PER_TURN) % DEGREES_PER_TURN
  return in360 > DEGREES_HALF_TURN ? in360 - DEGREES_PER_TURN : in360
}

const _RADIX = 10
const _GEO_KEY_LON_DIGITS = 9
const _GEO_KEY_SENTINEL_DIGITS = 18
const _GEO_KEY_LON_SCALE = _RADIX ** _GEO_KEY_LON_DIGITS
const _GEO_KEY_SENTINEL_SCALE = _RADIX ** _GEO_KEY_SENTINEL_DIGITS

/**
 * Fixed-width combined geo key: sentinel + 9-digit lat + 9-digit lon (19 digits).
 * For internal use (e.g. PK or comparison). Takes stored protocol integers (sentinel-prefixed).
 */
export const geoKeyFromLatLon = (latInt: number, lonInt: number): number =>
  GEO_KEY_SENTINEL * _GEO_KEY_SENTINEL_SCALE +
  (latInt - GEO_LAT_INT_MIN) * _GEO_KEY_LON_SCALE +
  (lonInt - GEO_LON_INT_MIN)

/** Protocol int range for one lat/lon query. */
export type BoundingBoxQueryRange = Readonly<{
  minLatInt: number
  maxLatInt: number
  minLonInt: number
  maxLonInt: number
}>

const _compileLatLonQuery = (
  r: BoundingBoxQueryRange,
  maxResults: number = MAX_RESULTS
): OrmSearch =>
  queryBuilder()
    .property('latInt', r.minLatInt, {
      equalitySymbol: EqualitySymbol.gte,
      type: DatastoreValueType.number,
    })
    .and()
    .property('latInt', r.maxLatInt, {
      equalitySymbol: EqualitySymbol.lte,
      type: DatastoreValueType.number,
    })
    .and()
    .property('lonInt', r.minLonInt, {
      equalitySymbol: EqualitySymbol.gte,
      type: DatastoreValueType.number,
    })
    .and()
    .property('lonInt', r.maxLonInt, {
      equalitySymbol: EqualitySymbol.lte,
      type: DatastoreValueType.number,
    })
    .take(maxResults ?? MAX_RESULTS)
    .compile()

/**
 * Returns one or two compiled bbox queries. When leftLonInt > rightLonInt (box crosses
 * anti-meridian), returns [west query, east query]; otherwise returns [single query].
 * Used by core services for queryBoundingBoxOfGeoModels.
 */
export const getBoundingBoxQueries = (
  minLatInt: number,
  maxLatInt: number,
  leftLonInt: number,
  rightLonInt: number,
  maxResults?: number
): ReadonlyArray<OrmSearch> =>
  leftLonInt <= rightLonInt
    ? [
        _compileLatLonQuery(
          {
            minLatInt,
            maxLatInt,
            minLonInt: leftLonInt,
            maxLonInt: rightLonInt,
          },
          maxResults
        ),
      ]
    : [
        _compileLatLonQuery(
          {
            minLatInt,
            maxLatInt,
            minLonInt: leftLonInt,
            maxLonInt: GEO_LON_INT_MAX,
          },
          maxResults
        ),
        _compileLatLonQuery(
          {
            minLatInt,
            maxLatInt,
            minLonInt: GEO_LON_INT_MIN,
            maxLonInt: rightLonInt,
          },
          maxResults
        ),
      ]

/** Namespace for deterministic geo entity UUIDs (v5). Same key always yields same id. */
const _GEO_UUID_NAMESPACE = v5('node-in-layers/geo', v5.DNS)

/** Canonical key for a country (same as used by uuid5). */
export const keyForCountry = (iso2: string): string =>
  `country:${iso2.trim().toUpperCase()}`

/** Canonical key for a state/province. */
export const keyForState = (iso2: string, stateCode: string): string =>
  `state:${iso2.trim().toUpperCase()}:${stateCode.trim()}`

/** Canonical key for a county (e.g. US FIPS state + county code). */
export const keyForCounty = (
  iso2: string,
  stateCode: string,
  countyCode: string
): string =>
  `county:${iso2.trim().toUpperCase()}:${stateCode.trim()}:${countyCode.trim()}`

/** Canonical key for a city. */
export const keyForCity = (
  iso2: string,
  stateCode: string,
  cityName: string
): string =>
  `city:${iso2.trim().toUpperCase()}:${stateCode.trim()}:${cityName.trim().toLowerCase()}`

/** Canonical key for a postal code. */
export const keyForPostalCode = (iso2: string, code: string): string =>
  `postal:${iso2.trim().toUpperCase()}:${code.trim()}`

/**
 * Deterministic UUID v5 from a canonical key. Same key always yields same id (write-over / upsert).
 */
export const uuid5FromKey = (key: string): string =>
  v5(key, _GEO_UUID_NAMESPACE)

const DJB2_INITIAL_HASH = 5381
const DJB2_SHIFT = 5

/**
 * Deterministic integer from a key (djb2 hash, unsigned 32-bit). Same key always yields same number.
 * Use when modelIdPropertyType is Integer so the same entity gets the same id.
 */
export const integerIdFromKey = (key: string): number =>
  Array.from({ length: key.length }, (_, i) => key.charCodeAt(i)).reduce(
    (hash, code) => (hash << DJB2_SHIFT) + hash + code,
    DJB2_INITIAL_HASH
  ) >>> 0

/**
 * Deterministic string id from a key (base36 of hash). Same key always yields same string.
 * Use when modelIdPropertyType is Text so the same entity gets the same id.
 */
export const textIdFromKey = (key: string): string =>
  String(integerIdFromKey(key))

/**
 * Bounding box that contains all points of the polygon. Returns corner-based BoundingBox.
 * When polygon crosses the anti-meridian (±180°), returns a box with topLeft.lon > topRight.lon.
 */
export const boundingBoxFromPolygon = (polygon: GeoPolygon): BoundingBox => {
  if (polygon.length === 0) {
    throw new Error('Polygon is empty')
  }
  const first = convertCoordinate(polygon[0], CoordFormat.Float)
  const { minLat, maxLat, minLon, maxLon } = polygon.reduce(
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
  const lonSpan = maxLon - minLon
  const crossing = lonSpan > DEGREES_PER_HALF_TURN
  const westLon = crossing ? maxLon : minLon
  const eastLon = crossing ? minLon : maxLon
  const topLeft: Coordinate = {
    lat: parseCoordComponent(maxLat, CoordKind.Lat),
    lon: parseCoordComponent(westLon, CoordKind.Lon),
  }
  const topRight: Coordinate = {
    lat: parseCoordComponent(maxLat, CoordKind.Lat),
    lon: parseCoordComponent(eastLon, CoordKind.Lon),
  }
  const bottomLeft: Coordinate = {
    lat: parseCoordComponent(minLat, CoordKind.Lat),
    lon: parseCoordComponent(westLon, CoordKind.Lon),
  }
  const bottomRight: Coordinate = {
    lat: parseCoordComponent(minLat, CoordKind.Lat),
    lon: parseCoordComponent(eastLon, CoordKind.Lon),
  }
  return createBoundingBox({ topLeft, topRight, bottomLeft, bottomRight })
}

/**
 * Center of a polygon: centroid of its bounding box. Handles anti-meridian:
 * when the polygon crosses ±180°, longitude center is the midpoint in wrapped
 * longitude (e.g. box 170° to -170° → center 180°).
 *
 * @param polygon - Closed polygon (vertices; first need not repeat at end).
 * @returns Center as Coordinate (lat/lon in normalized form).
 * @throws If polygon is empty.
 */
export const centerOfPolygon = (polygon: GeoPolygon): Coordinate => {
  if (polygon.length === 0) {
    throw new Error('Polygon is empty')
  }
  const box = boundingBoxFromPolygon(polygon)
  const minLat = convertCoordComponent(
    box.bottomLeft.lat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const maxLat = convertCoordComponent(
    box.topLeft.lat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const leftLon = convertCoordComponent(
    box.topLeft.lon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  const rightLon = convertCoordComponent(
    box.topRight.lon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  const centerLat = (minLat + maxLat) / 2
  const crossing = leftLon > rightLon
  const centerLonRaw = crossing
    ? (leftLon + rightLon + DEGREES_PER_TURN) / 2
    : (leftLon + rightLon) / 2
  const centerLon = normalizeLon(centerLonRaw)
  return {
    lat: parseCoordComponent(centerLat, CoordKind.Lat),
    lon: parseCoordComponent(centerLon, CoordKind.Lon),
  }
}

/**
 * True if the point is inside the polygon (ray-casting). Polygon is closed implicitly.
 * Normalizes longitudes to the first vertex so polygons crossing the anti-meridian work.
 */
export const isCoordinateInPolygon = (
  point: Coordinate,
  polygon: GeoPolygon
): boolean => {
  if (polygon.length < MIN_POLYGON_VERTS) {
    return false
  }
  const ref = convertCoordinate(polygon[0], CoordFormat.Float)
  const { lat: py, lon: px } = convertCoordinate(point, CoordFormat.Float)
  const pxNorm = normalizeLon(px, ref.lon)
  const n = polygon.length
  const indices = Array.from({ length: n }, (_, i) => i)
  return indices.reduce((inside, i) => {
    const j = (i - 1 + n) % n
    const vi = convertCoordinate(polygon[i], CoordFormat.Float)
    const vj = convertCoordinate(polygon[j], CoordFormat.Float)
    const xi = normalizeLon(vi.lon, ref.lon)
    const yi = vi.lat
    const xj = normalizeLon(vj.lon, ref.lon)
    const yj = vj.lat
    const intersect =
      yi > py !== yj > py && pxNorm < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    return intersect ? !inside : inside
  }, false)
}

/**
 * True if the point is inside the bounding box (inclusive). Handles anti-meridian:
 * when box crosses ±180°, inside means lon >= leftLon || lon <= rightLon.
 */
export const isCoordinateInBoundingBox = (
  point: Coordinate,
  box: BoundingBox
): boolean => {
  const { lat, lon } = convertCoordinate(point, CoordFormat.Float)
  const minLat = convertCoordComponent(
    box.bottomLeft.lat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const maxLat = convertCoordComponent(
    box.topLeft.lat,
    CoordKind.Lat,
    CoordFormat.Float
  ) as number
  const leftLon = convertCoordComponent(
    box.topLeft.lon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  const rightLon = convertCoordComponent(
    box.topRight.lon,
    CoordKind.Lon,
    CoordFormat.Float
  ) as number
  const inLat = lat >= minLat && lat <= maxLat
  const crossing = leftLon > rightLon
  const inLon = crossing
    ? lon >= leftLon || lon <= rightLon
    : lon >= leftLon && lon <= rightLon
  return inLat && inLon
}

export const parseLat = (lat: string | number): Lat => {
  return parseCoordComponent(lat, CoordKind.Lat) as Lat
}

export const parseLon = (lon: string | number): Lon => {
  return parseCoordComponent(lon, CoordKind.Lon) as Lon
}

export const filterModelsWithinPolygon = (
  models: ReadonlyArray<GeoModel>,
  polygon: GeoPolygon
): ReadonlyArray<GeoModel> => {
  return models.filter(model =>
    isCoordinateInPolygon(
      { lat: parseLat(model.lat), lon: parseLon(model.lon) },
      polygon
    )
  )
}
