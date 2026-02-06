/**
 * Internal libs: not re-exported from the package. For implementation details
 * (e.g. coordinate parsing, degree-space longitude normalization, combined geo key, bbox query building)
 * used by anti-meridian and other logic. Keeps the public API in libs.ts as re-exports only.
 */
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
  type BoundingBox,
  type CoordComponent,
  type CoordComponentFor,
  type Coordinate,
  type CoordinateString,
  type CoordinateProtocol,
  type CoordinateFloat,
  type Lat,
  type Lon,
} from './types.js'

const MAX_RESULTS = 100000

const _SCALE_BASE = 10
const DECIMAL_SCALE = _SCALE_BASE ** GEO_DECIMAL_PLACES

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
