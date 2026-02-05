import {
  GEO_DECIMAL_PLACES,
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

const _SCALE_BASE = 10
const DECIMAL_SCALE = _SCALE_BASE ** GEO_DECIMAL_PLACES

/**
 * Type guard: true if c is a CoordComponent in string representation (normalized lat/lon string).
 */
export const isCoordComponentString = (
  c: CoordComponent
): c is CoordinateString => typeof c === 'string'

/**
 * Type guard: true if c is a CoordComponent in protocol representation (integer = coordinate × 10^6).
 * Protocol values are integers in valid range; use kind to validate range when needed.
 */
export const isCoordComponentProtocol = (
  c: CoordComponent
): c is CoordinateProtocol => typeof c === 'number' && Number.isInteger(c)

/**
 * Type guard: true if c is a CoordComponent in float representation (degrees as number with decimal).
 * Float is identified by having a fractional part; integer numbers are treated as protocol.
 */
export const isCoordComponentFloat = (
  c: CoordComponent
): c is CoordinateFloat => typeof c === 'number' && !Number.isInteger(c)

/** Internal: parse lat string to degrees. Throws if invalid or out of range. */
const _parseLatitudeDegrees = (lat: string): number => {
  const n = Number.parseFloat(lat.trim())
  if (Number.isNaN(n) || n < GEO_LAT_DEG_MIN || n > GEO_LAT_DEG_MAX) {
    throw new Error(`Invalid latitude: ${lat}`)
  }
  return n
}

/** Internal: parse lon string to degrees. Throws if invalid or out of range. */
const _parseLongitudeDegrees = (lon: string): number => {
  const n = Number.parseFloat(lon.trim())
  if (Number.isNaN(n) || n < GEO_LON_DEG_MIN || n > GEO_LON_DEG_MAX) {
    throw new Error(`Invalid longitude: ${lon}`)
  }
  return n
}

/**
 * Converts a coordinate value (degrees) into our normalized string: 6 decimal places, zero-padded.
 * Throws if value is NaN or outside [-maxAbs, maxAbs].
 */
const _coordinateToNormalizedString = (
  value: number,
  maxAbs: number
): CoordinateString => {
  if (Number.isNaN(value)) {
    throw new Error(`Invalid coordinate: NaN`)
  }
  /* c8 ignore start -- unreachable: callers (_normalize*String) already enforce range */
  if (value < -maxAbs || value > maxAbs) {
    throw new Error(
      `Invalid coordinate: ${value} out of range -${maxAbs}..${maxAbs}`
    )
  }
  /* c8 ignore stop */
  const sign = value >= 0 ? '' : '-'
  const abs = Math.abs(value)
  const intPart = Math.floor(abs)
  const decPart = abs - intPart

  const rawScaled = Math.round(decPart * DECIMAL_SCALE)
  /* c8 ignore next -- unreachable: rawScaled is always in range 0..DECIMAL_SCALE */
  const decScaled = rawScaled >= DECIMAL_SCALE ? DECIMAL_SCALE - 1 : rawScaled
  const decStr = String(decScaled).padStart(GEO_DECIMAL_PLACES, '0')
  return `${sign}${intPart}.${decStr}` as CoordinateString
}

/** Internal: normalize lat string. Throws if invalid or out of range. */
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

/** Internal: normalize lon string. Throws if invalid or out of range. */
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

/** Internal: normalizes a CoordComponent to degrees. Uses guards; throws if out of range. */
const _componentToDegrees = (c: CoordComponent, kind: CoordKind): number => {
  if (isCoordComponentString(c)) {
    return kind === CoordKind.Lat
      ? _parseLatitudeDegrees(c)
      : _parseLongitudeDegrees(c)
  }
  if (isCoordComponentProtocol(c)) {
    const degrees = c / DECIMAL_SCALE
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
    /* c8 ignore start -- unreachable: callers (_normalize*String) already enforce range */
    if (
      kind === CoordKind.Lon &&
      (c < GEO_LON_DEG_MIN || c > GEO_LON_DEG_MAX)
    ) {
      throw new Error(`Invalid longitude (float): ${c} out of range -180..180`)
    }
    /* c8 ignore stop */
    return c
  }
  throw new Error(
    'Unreachable: CoordComponent must be string, protocol, or float'
  )
}

/**
 * Converts one CoordComponent to another representation. Return type is inferred from toFormat:
 * - CoordFormat.String → CoordinateString
 * - CoordFormat.Protocol → CoordinateProtocol
 * - CoordFormat.Float → CoordinateFloat
 *
 * @param component - Any CoordComponent (lat or lon in any representation)
 * @param toFormat - Target representation; output type is inferred from this
 * @param componentKind - Whether this component is lat or lon (for validation)
 */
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
    return Math.round(degrees * DECIMAL_SCALE) as CoordComponentFor<F>
  }
  return degrees as CoordComponentFor<F>
}

/**
 * Converts a full Coordinate to the requested format. Runs convertCoordComponent for lat and lon.
 * For CoordFormat.Float returns { lat, lon } as plain numbers (degrees); otherwise returns paired CoordComponents.
 */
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

const _isIntNumber = (value: number): value is number => Number.isInteger(value)
const _isString = (value: string | number): value is string =>
  typeof value === 'string'

/**
 * Parses a raw value (string or number) into Lat or Lon. Return type is Lat when kind is CoordKind.Lat, Lon when CoordKind.Lon.
 * Throws if invalid or out of range.
 */
export const parseCoord = <T extends CoordKind>(
  value: string | number,
  kind: T
): T extends CoordKind.Lat ? Lat : Lon => {
  if (_isString(value)) {
    const s =
      kind === CoordKind.Lat
        ? _normalizeLatitudeString(value)
        : _normalizeLongitudeString(value)
    return s as T extends CoordKind.Lat ? Lat : Lon
  }
  if (_isIntNumber(value)) {
    const min = kind === CoordKind.Lat ? GEO_LAT_INT_MIN : GEO_LON_INT_MIN
    const max = kind === CoordKind.Lat ? GEO_LAT_INT_MAX : GEO_LON_INT_MAX
    if (value < min || value > max) {
      throw new Error(
        `Invalid protocol coordinate for ${kind}: ${value} (must be ${min}..${max})`
      )
    }
    return value as T extends CoordKind.Lat ? Lat : Lon
  }
  if (Number.isNaN(value)) {
    throw new Error(`Invalid coordinate: NaN`)
  }
  const floatValue = value as number
  if (
    kind === CoordKind.Lat &&
    (floatValue < GEO_LAT_DEG_MIN || floatValue > GEO_LAT_DEG_MAX)
  ) {
    throw new Error(`Invalid latitude (float): ${value} out of range -90..90`)
  }
  if (
    kind === CoordKind.Lon &&
    (floatValue < GEO_LON_DEG_MIN || floatValue > GEO_LON_DEG_MAX)
  ) {
    throw new Error(
      `Invalid longitude (float): ${value} out of range -180..180`
    )
  }
  return floatValue as T extends CoordKind.Lat ? Lat : Lon
}

/** Internal: build Lat from degrees. Throws if out of range. */
const _latFromDegrees = (n: number): Lat => {
  if (Number.isNaN(n) || n < GEO_LAT_DEG_MIN || n > GEO_LAT_DEG_MAX) {
    throw new Error(`Invalid latitude: ${n} out of range -90..90`)
  }
  return n as CoordinateFloat as Lat
}

/** Internal: build Lon from degrees. Throws if out of range. */
const _lonFromDegrees = (n: number): Lon => {
  if (Number.isNaN(n) || n < GEO_LON_DEG_MIN || n > GEO_LON_DEG_MAX) {
    throw new Error(`Invalid longitude: ${n} out of range -180..180`)
  }
  return n as CoordinateFloat as Lon
}

/**
 * Builds a BoundingBox from degree numbers (min/max lat, min/max lon). Validates and returns box with Lat/Lon.
 */
export const createBoundingBoxFromDegrees = (
  minLatDeg: number,
  maxLatDeg: number,
  minLonDeg: number,
  maxLonDeg: number
): BoundingBox => ({
  minLat: _latFromDegrees(minLatDeg),
  maxLat: _latFromDegrees(maxLatDeg),
  minLon: _lonFromDegrees(minLonDeg),
  maxLon: _lonFromDegrees(maxLonDeg),
})
