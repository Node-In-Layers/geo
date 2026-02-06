import { CommonContext } from '@node-in-layers/core'
import {
  IntegerProperty,
  MaybeFunction,
  PropertyType,
  ModelType,
  TextProperty,
  PropertyConfig,
  ForeignKeyProperty,
  PrimaryKeyUuidProperty,
} from 'functional-models'
import {
  GEO_LAT_INT_MAX,
  GEO_LAT_INT_MIN,
  GEO_LON_INT_MAX,
  GEO_LON_INT_MIN,
  CoordKind,
} from './core/types.js'
import { parseCoord } from './core/libs.js'
import { GeoConfig, GeoNamespace, ForeignKeyDataType } from './types.js'

export const getModelIdProperty = (context: CommonContext<GeoConfig>) => {
  const dataType =
    context.config[GeoNamespace.Core].modelIdPropertyType ||
    PropertyType.UniqueId
  switch (dataType) {
    case PropertyType.Integer:
      return IntegerProperty
    case PropertyType.Text:
      return TextProperty
    case PropertyType.UniqueId:
      return PrimaryKeyUuidProperty
    default: {
      const _exhaustive = dataType as never
      throw new Error(`Invalid model id property type: ${String(_exhaustive)}`)
    }
  }
}

const _getForeignKeyDataType = (
  context: CommonContext<GeoConfig>
): ForeignKeyDataType => {
  const dataType =
    context.config[GeoNamespace.Core].modelIdPropertyType ||
    PropertyType.UniqueId
  switch (dataType) {
    case PropertyType.Integer:
      return ForeignKeyDataType.Integer
    case PropertyType.Text:
      return ForeignKeyDataType.String
    case PropertyType.UniqueId:
      return ForeignKeyDataType.Uuid
    default: {
      const _exhaustive = dataType as never
      throw new Error(`Invalid model id property type: ${String(_exhaustive)}`)
    }
  }
}

export const getForeignKeyProperty = (
  context: CommonContext<GeoConfig>,
  model: MaybeFunction<ModelType<any>>,
  config?: PropertyConfig<any>
) => {
  const dataType = _getForeignKeyDataType(context)
  const theConfig = {
    ...(config || {}),
    dataType: dataType,
  }
  return ForeignKeyProperty(model, theConfig)
}

/**
 * Upscaled lat property for GeoModel. Validates string as valid latitude (parseCoord) so format coheres with latInt.
 * Storage is normalized 6-decimal string; type is Lat.
 */
/** Validator: returns error message or undefined. Uses try to adapt parseCoord (throws) to validator API. */
/* eslint-disable functional/no-try-statements -- validator API returns string | undefined; parseCoord throws */
const _validateLat = (value: unknown): string | undefined => {
  try {
    parseCoord(value as string | number, CoordKind.Lat)
    return undefined
  } catch {
    return 'Invalid lat format'
  }
}
/* eslint-enable functional/no-try-statements */

export const LatProperty = () =>
  TextProperty({
    required: true,
    validators: [_validateLat],
  })

/** Validator: returns error message or undefined. Uses try to adapt parseCoord (throws) to validator API. */
/* eslint-disable functional/no-try-statements -- validator API returns string | undefined; parseCoord throws */
const _validateLon = (value: unknown): string | undefined => {
  try {
    parseCoord(value as string | number, CoordKind.Lon)
    return undefined
  } catch {
    return 'Invalid lon format'
  }
}
/* eslint-enable functional/no-try-statements */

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
 * latInt on GeoModel. Signed integer = coordinate × 10^6; valid range for latitude.
 * Use convertCoordComponent(parseCoord(lat, CoordKind.Lat), CoordKind.Lat, CoordFormat.Protocol) to produce the value.
 */
export const LatIntProperty = () =>
  IntegerProperty({
    required: true,
    minValue: GEO_LAT_INT_MIN,
    maxValue: GEO_LAT_INT_MAX,
  })

/**
 * lonInt on GeoModel. Signed integer = coordinate × 10^6; valid range for longitude.
 * Use convertCoordComponent(parseCoord(lon, CoordKind.Lon), CoordKind.Lon, CoordFormat.Protocol) to produce the value.
 */
export const LonIntProperty = () =>
  IntegerProperty({
    required: true,
    minValue: GEO_LON_INT_MIN,
    maxValue: GEO_LON_INT_MAX,
  })
