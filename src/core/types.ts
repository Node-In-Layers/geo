import { JsonAble, OrmModel, OrmSearchResult, PrimaryKeyType } from 'functional-models'
import { GeoNamespace } from '../types.js'
import { ModelCrudsFunctions } from '@node-in-layers/core'

/** Base 10 for coordinate scaling (latInt/lonInt = degrees × 10^GEO_DECIMAL_PLACES). */
const _GEO_SCALE_BASE = 10

/**
 * Exactly 6 decimal places for normalized lat/lon (~0.11 m precision).
 * latInt / lonInt = coordinate × 10^GEO_DECIMAL_PLACES (signed integer).
 */
export const GEO_DECIMAL_PLACES = 6

/**
 * Valid range for latInt (signed integer: coordinate × 10^6) on GeoModel.
 * -90 → -90000000, +90 → 90000000.
 */
const _LAT_SCALE = _GEO_SCALE_BASE ** GEO_DECIMAL_PLACES

/** Latitude degree bounds (inclusive). */
export const GEO_LAT_DEG_MIN = -90
export const GEO_LAT_DEG_MAX = 90
/** Longitude degree bounds (inclusive). */
export const GEO_LON_DEG_MIN = -180
export const GEO_LON_DEG_MAX = 180

export const GEO_LAT_INT_MIN = GEO_LAT_DEG_MIN * _LAT_SCALE
export const GEO_LAT_INT_MAX = GEO_LAT_DEG_MAX * _LAT_SCALE

/**
 * Valid range for lonInt (signed integer: coordinate × 10^6) on GeoModel.
 * -180 → -180000000, +180 → 180000000.
 */
export const GEO_LON_INT_MIN = GEO_LON_DEG_MIN * _LAT_SCALE
export const GEO_LON_INT_MAX = GEO_LON_DEG_MAX * _LAT_SCALE

/**
 * A single coordinate (lat or lon) as a normalized string.
 * Not assignable from a plain string; use toCoordinateString() or assert.
 */
export type CoordinateString = string &
  Readonly<{ __brand: 'CoordinateString' }>

/**
 * A single coordinate in protocol form: signed integer = coordinate × 10^6.
 * Not assignable from a plain number; use toCoordinateProtocol() or assert.
 */
export type CoordinateProtocol = number &
  Readonly<{
    __brand: 'CoordinateProtocol'
  }>

/**
 * A single coordinate in degrees as a number.
 * Not assignable from a plain number; use toCoordinateFloat() or assert.
 */
export type CoordinateFloat = number & Readonly<{ __brand: 'CoordinateFloat' }>

export type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never }

export type XOR<A, B> = A | B extends object
  ? (Without<A, B> & B) | (Without<B, A> & A)
  : A | B

/**
 * A single lat or lon in exactly one representation (string, protocol int, or float).
 */
export type CoordComponent =
  | CoordinateString
  | CoordinateProtocol
  | CoordinateFloat

/** A latitude: a CoordComponent known to be lat (e.g. from parseCoord(..., CoordKind.Lat)). */
export type Lat = CoordComponent & Readonly<{ __brand: 'Lat' }>

/** A longitude: a CoordComponent known to be lon (e.g. from parseCoord(..., CoordKind.Lon)). */
export type Lon = CoordComponent & Readonly<{ __brand: 'Lon' }>

/** Bounds for latitude: min and max Lat. */
export type LatBound = Readonly<{ min: Lat; max: Lat }>

/** Bounds for longitude: min and max Lon. */
export type LonBound = Readonly<{ min: Lon; max: Lon }>

/** Which component (lat: -90..90, lon: -180..180). Used for validation. */
export enum CoordKind {
  Lat = 'lat',
  Lon = 'lon',
}

/** Target representation for convertCoordComponent. Return type is inferred from this. */
export enum CoordFormat {
  String = 'string',
  Protocol = 'protocol',
  Float = 'float',
}

/** CoordComponent type for a given CoordFormat. */
export type CoordComponentFor<F extends CoordFormat> =
  F extends CoordFormat.String
    ? CoordinateString
    : F extends CoordFormat.Protocol
      ? CoordinateProtocol
      : CoordinateFloat

/**
 * A coordinate: lat and lon. Uses Lat/Lon so axis is explicit.
 */
export type Coordinate = Readonly<{
  lat: Lat
  lon: Lon
}>

/** Reusable point (lat/lon); not a DB model. Alias for Coordinate. */
export type Point = Coordinate

/**
 * Base type for all geo models. Every model has id, upscaled lat/lon (Lat, Lon),
 * required latInt/lonInt for efficient range queries, and optional timestamps.
 * Formats cohere: lat/lon and latInt/lonInt represent the same coordinate.
 *
 * - **lat, lon (Lat, Lon):** Upscaled coord components; normalized 6-decimal string form in storage.
 * - **latInt, lonInt (CoordinateProtocol):** Signed integer = coordinate × 10^6 for
 *   efficient bounding-box queries: `WHERE latInt BETWEEN ? AND ? AND lonInt BETWEEN ? AND ?`.
 *   Use parseCoord + convertCoordComponent(..., CoordFormat.Protocol) to derive from lat/lon.
 */
export type GeoModel = Readonly<{
  id: PrimaryKeyType
  lat: Lat
  lon: Lon
  latInt: CoordinateProtocol
  lonInt: CoordinateProtocol
  createdAt?: string
  updatedAt?: string
}>

/** Country: top-level geo entity. id/lat/lon from GeoModel; name and ISO codes. */
export type Country = GeoModel &
  Readonly<{
    name: string
    iso2: string
    iso3: string
  }>

/** State/Province: subdivision of a country. Reference country by countryId. */
export type StateProvince = GeoModel &
  Readonly<{
    name: string
    code: string
    countryId: PrimaryKeyType
  }>

/** City: place within a state/province and country. Optional population. */
export type City = GeoModel &
  Readonly<{
    name: string
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
  }>

/** PostalCode: code (e.g. ZIP) for a locale; references city, state/province, country. */
export type PostalCode = GeoModel &
  Readonly<{
    code: string
    cityId: PrimaryKeyType
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
  }>

export type Metadata = Readonly<Record<string, JsonAble>>

/**
 * A named location.
 * Has Foreign keys to related models for denormalization and ease of querying.
 */
export type Location = GeoModel &
  Readonly<{
    name: string
    postalCodeId: PrimaryKeyType
    cityId: PrimaryKeyType
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
    postalCode?: string
    city?: string
    stateProvince?: string
    country?: string
    metadata?: Metadata
  }>

/** Bounding box: lat and lon bounds as CoordComponents (Lat/Lon), not raw numbers. */
export type BoundingBox = Readonly<{
  minLat: Lat
  maxLat: Lat
  minLon: Lon
  maxLon: Lon
}>

/** Arbitrary closed polygon as list of points (lat/lon). First point need not repeat at end. */
export type GeoPolygon = ReadonlyArray<Point>

export type GeoCoreServices = Readonly<{
  /**
   * Queries all of the models of the given type within a bounding box.
   */
  queryBoundingBoxOfGeoModels: <T extends GeoModel>(
    model: OrmModel<T>,
    boundingBox: BoundingBox
  ) => Promise<OrmSearchResult<T>>
}>

export type GeoCoreServicesLayer = Readonly<{
  [GeoNamespace.Core]: GeoCoreServices
}> & {
  cruds: {
    countries: ModelCrudsFunctions<Country>,
    stateProvinces: ModelCrudsFunctions<StateProvince>,
    cities: ModelCrudsFunctions<City>,
    postalCodes: ModelCrudsFunctions<PostalCode>,
    locations: ModelCrudsFunctions<Location>,
  }
}

export type GeoCoreFeatures = Readonly<Record<string, object>>

export type GeoCoreFeaturesLayer = Readonly<{
  [GeoNamespace.Core]: GeoCoreFeatures
}> & {
  cruds: {
    countries: ModelCrudsFunctions<Country>,
    stateProvinces: ModelCrudsFunctions<StateProvince>,
    cities: ModelCrudsFunctions<City>,
    postalCodes: ModelCrudsFunctions<PostalCode>,
    locations: ModelCrudsFunctions<Location>,
  }
}

