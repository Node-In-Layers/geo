import { IntegerProperty, TextProperty } from 'functional-models'
import {
  GEO_LAT_INT_MAX,
  GEO_LAT_INT_MIN,
  GEO_LON_INT_MAX,
  GEO_LON_INT_MIN,
  CoordKind,
} from './core/types.js'
import { parseCoordComponent } from './core/libs.js'

/** Validator: returns error message or undefined. Used by LatProperty. Kept in libs to avoid internal importing from libs. */
/* eslint-disable functional/no-try-statements -- validator API returns string | undefined; parseCoord throws */
const _validateLat = (value: unknown): string | undefined => {
  try {
    parseCoordComponent(value as string | number, CoordKind.Lat)
    return undefined
  } catch {
    return 'Invalid lat format'
  }
}
/* eslint-enable functional/no-try-statements */

/** Validator: returns error message or undefined. Used by LonProperty. Kept in libs to avoid internal importing from libs. */
/* eslint-disable functional/no-try-statements -- validator API returns string | undefined; parseCoord throws */
const _validateLon = (value: unknown): string | undefined => {
  try {
    parseCoordComponent(value as string | number, CoordKind.Lon)
    return undefined
  } catch {
    return 'Invalid lon format'
  }
}
/* eslint-enable functional/no-try-statements */

/**
 * Upscaled lat property for GeoModel. Validates string as valid latitude (parseCoord) so format coheres with latInt.
 * Storage is normalized 6-decimal string; type is Lat.
 */
export const LatProperty = () =>
  TextProperty({
    required: true,
    validators: [_validateLat],
  })

/**
 * Upscaled lon property for GeoModel. Validates string as valid longitude (parseCoord) so format coheres with lonInt.
 * Storage is normalized 6-decimal string; type is Lon.
 */
export const LonProperty = () =>
  TextProperty({
    required: true,
    validators: [_validateLon],
  })

/**
 * latInt on GeoModel. Sentinel-prefixed fixed-width: 1_000_000_000..1_180_000_000.
 * Use convertCoordComponent(..., CoordKind.Lat, CoordFormat.Protocol) to produce the value.
 */
export const LatIntProperty = () =>
  IntegerProperty({
    required: true,
    minValue: GEO_LAT_INT_MIN,
    maxValue: GEO_LAT_INT_MAX,
  })

/**
 * lonInt on GeoModel. Sentinel-prefixed fixed-width: 1_000_000_000..1_360_000_000.
 * Use convertCoordComponent(..., CoordKind.Lon, CoordFormat.Protocol) to produce the value.
 */
export const LonIntProperty = () =>
  IntegerProperty({
    required: true,
    minValue: GEO_LON_INT_MIN,
    maxValue: GEO_LON_INT_MAX,
  })

export { multipleOrQuery, multipleAndQuery } from 'functional-models'
