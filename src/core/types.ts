import {
  JsonAble,
  OrmModel,
  OrmModelInstance,
  PrimaryKeyType,
} from 'functional-models'
import {
  CrossLayerProps,
  LayerFunction,
  ModelCrudsFunctions,
} from '@node-in-layers/core'
import { GeoNamespace } from '../types.js'

/** Base 10 for coordinate scaling (latInt/lonInt). */
const _GEO_SCALE_BASE = 10

/**
 * Exactly 6 decimal places for normalized lat/lon (~0.11 m precision).
 * Protocol integers are sentinel-prefixed, fixed-width: see GEO_*_INT_* below.
 */
export const GEO_DECIMAL_PLACES = 6

const _LAT_SCALE = _GEO_SCALE_BASE ** GEO_DECIMAL_PLACES

/** Latitude degree span in degrees (180). */
const _LAT_DEGREE_SPAN = 180
/** Longitude degree span in 0–360 form (360). */
const _LON_DEGREE_SPAN = 360

/** Latitude degree bounds (inclusive). */
export const GEO_LAT_DEG_MIN = -90
export const GEO_LAT_DEG_MAX = 90
/** Longitude degree bounds (inclusive). */
export const GEO_LON_DEG_MIN = -180
export const GEO_LON_DEG_MAX = 180

/** Sentinel prefix for protocol ints: leading "1" so values are fixed-width (10 digits) for integer comparison. */
const _PROTOCOL_SENTINEL = 1_000_000_000

/**
 * Protocol lat: sentinel + 9-digit value = 1_000_000_000 .. 1_180_000_000.
 * Encodes (latDeg + 90) × 10^6 with leading sentinel for efficient DB range queries.
 */
export const GEO_LAT_INT_MIN = _PROTOCOL_SENTINEL
export const GEO_LAT_INT_MAX =
  _PROTOCOL_SENTINEL + _LAT_DEGREE_SPAN * _LAT_SCALE

/**
 * Protocol lon: sentinel + 9-digit value = 1_000_000_000 .. 1_360_000_000.
 * Encodes (lonDeg + 180) × 10^6 with leading sentinel for efficient DB range queries.
 */
export const GEO_LON_INT_MIN = _PROTOCOL_SENTINEL
export const GEO_LON_INT_MAX =
  _PROTOCOL_SENTINEL + _LON_DEGREE_SPAN * _LAT_SCALE

/** Sentinel digit for combined geo key (fixed-width PK). 1 + 9-digit lat + 9-digit lon = 19 digits. */
export const GEO_KEY_SENTINEL = 1
/** Decimal width of lat protocol value (always 9 digits, excluding sentinel). */
export const GEO_PROTOCOL_LAT_WIDTH = 9
/** Decimal width of lon protocol value (always 9 digits, excluding sentinel). */
export const GEO_PROTOCOL_LON_WIDTH = 9

/** Minimal GeoJSON types for boundary sources. */
export type GeoJsonPosition = [number, number]
export type GeoJsonPolygon = {
  type: 'Polygon'
  coordinates: GeoJsonPosition[][]
}
export type GeoJsonMultiPolygon = {
  type: 'MultiPolygon'
  coordinates: GeoJsonPosition[][][]
}
export type GeoJsonGeometry = GeoJsonPolygon | GeoJsonMultiPolygon
export type GeoJsonFeature = {
  type: 'Feature'
  geometry: GeoJsonGeometry
  properties: Readonly<Record<string, unknown>>
}
export type GeoJsonFeatureCollection = {
  type: 'FeatureCollection'
  features: ReadonlyArray<GeoJsonFeature>
}

/**
 * A single coordinate (lat or lon) as a normalized string.
 * Not assignable from a plain string; use toCoordinateString() or assert.
 */
export type CoordinateString = string &
  Readonly<{ __brand: 'CoordinateString' }>

/**
 * A single coordinate in protocol form: sentinel-prefixed positive integer (10 digits).
 * Lat: 1_000_000_000..1_180_000_000. Lon: 1_000_000_000..1_360_000_000.
 * Enables efficient integer range queries in the DB. Use convertCoordComponent(..., CoordFormat.Protocol).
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

/**
 * Bounding box as four corners (Coordinate). Explicitly represents boxes that may cross
 * the anti-meridian: when the box crosses ±180° longitude, topLeft.lon > topRight.lon
 * when interpreted in [-180, 180] (e.g. topLeft at 170°, topRight at -170°).
 * - topLeft / topRight: northern edge (higher latitude).
 * - bottomLeft / bottomRight: southern edge (lower latitude).
 * - Left: western side, Right: eastern side.
 */
export type BoundingBox = Readonly<{
  topLeft: Coordinate
  topRight: Coordinate
  bottomLeft: Coordinate
  bottomRight: Coordinate
}>

/**
 * Base type for all geo models. Every model has id, upscaled lat/lon (Lat, Lon),
 * required latInt/lonInt for efficient range queries, and optional timestamps.
 * Polygon data lives in the Shapes table; geo entities reference it by shapeId.
 *
 * - **lat, lon (Lat, Lon):** Upscaled coord components; normalized 6-decimal string form in storage.
 * - **latInt, lonInt (CoordinateProtocol):** Sentinel-prefixed fixed-width int (lat 1_000_000_000..1_180_000_000,
 *   lon 1_000_000_000..1_360_000_000). Enables efficient integer range queries. Use convertCoordComponent(..., CoordFormat.Protocol).
 */
export type GeoModel = Readonly<{
  id: PrimaryKeyType
  lat: CoordinateString
  lon: CoordinateString
  latInt: CoordinateProtocol
  lonInt: CoordinateProtocol
  shapeId?: PrimaryKeyType
  createdAt?: string
  updatedAt?: string
}>

/** Arbitrary closed polygon as list of coordinates. First vertex need not repeat at end. */
export type GeoPolygon = ReadonlyArray<Coordinate>

/** GeoJSON array of positions for a ring or line. */
export type GeoJsonCoordinates = ReadonlyArray<GeoJsonPosition>

/** Stored polygon; referenced by geo entities via shapeId. Stored as GeoJSON [lon, lat][] */
export type Shape = Readonly<{
  id: PrimaryKeyType
  geoJson: GeoJsonCoordinates
  /**
   * True if the shape crosses the antimeridian.
   */
  crossesAntimeridian: boolean
  /**
   * The latitude top of a bounding box with the optimized Coordinate Protocol
   */
  latTopInt: CoordinateProtocol
  /**
   * The latitude bottom of a bounding box with the optimized Coordinate Protocol
   */
  latBottomInt: CoordinateProtocol
  /**
   * The longitude left of a bounding box with the optimized Coordinate Protocol
   */
  lonLeftInt: CoordinateProtocol
  /**
   * The longitude right of a bounding box with the optimized Coordinate Protocol
   */
  lonRightInt: CoordinateProtocol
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
    /** FIPS or other numeric/opaque code (e.g. US Census STATEFP). */
    code: string
    /** Two-letter abbreviation (e.g. US: AL, NY, TN). Used for display and matching. */
    stateCode: string
    countryId: PrimaryKeyType
  }>

/** County: subdivision of a state/province (e.g. US Census county). */
export type County = GeoModel &
  Readonly<{
    name: string
    code: string
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
  }>

/** City: place within a state/province and country; countyId optional (set when TIGER PLACE has COUNTYFP). */
export type City = GeoModel &
  Readonly<{
    name: string
    stateProvinceId: PrimaryKeyType
    countryId: PrimaryKeyType
    countyId?: PrimaryKeyType
  }>

/** PostalCode: code (e.g. ZIP); references city, state/province, country. USPS data does not provide county. */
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
    countyId?: PrimaryKeyType
    postalCode?: string
    city?: string
    stateProvince?: string
    country?: string
    county?: string
    metadata?: Metadata
  }>

export type QueryBoundingBoxOfGeoModelsProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  boundingBox: BoundingBox
  options?: Readonly<{
    maxResults?: number
  }>
}>

export type QueryModelsWithinPolygonProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  polygon: GeoPolygon
  options?: Readonly<{
    maxResults?: number
  }>
}>

export type GeoCoreServices = Readonly<{
  /**
   * Gets all of the type of model that can be found within a given polygon.
   * @param props - The properties of the query.
   * @param crossLayerProps - The cross layer properties.
   * @returns The results of the query.
   */
  queryModelsWithinPolygon: <T extends GeoModel>(
    props: QueryModelsWithinPolygonProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>

  /**
   * Queries all of the models of the given type within a bounding box.
   */
  queryBoundingBoxOfGeoModels: <T extends GeoModel>(
    props: QueryBoundingBoxOfGeoModelsProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>
  /**
   * Creates a new shape. Handles creating the bounding box integers.
   */
  createShape: LayerFunction<
    ({
      id,
      geoJson,
    }: {
      id?: PrimaryKeyType
      geoJson: GeoJsonCoordinates
    }) => Promise<OrmModelInstance<Shape>>
  >
  /**
   * Finds all shapes that contain a given coordinate.
   */
  findShapesWithCoordinateInside: LayerFunction<
    ({
      coordinate,
    }: {
      coordinate: Coordinate
    }) => Promise<ReadonlyArray<Shape>>
  >
}>

export type GeoCoreServicesLayer = Readonly<{
  [GeoNamespace.Core]: GeoCoreServices & {
    cruds: {
      Countries: ModelCrudsFunctions<Country>
      StateProvinces: ModelCrudsFunctions<StateProvince>
      Counties: ModelCrudsFunctions<County>
      Cities: ModelCrudsFunctions<City>
      PostalCodes: ModelCrudsFunctions<PostalCode>
      Locations: ModelCrudsFunctions<Location>
      Shapes: ModelCrudsFunctions<Shape>
    }
  }
}>

export type GeoCoreFeatures = Readonly<Record<string, object>>

export type GeoCoreFeaturesLayer = Readonly<{
  [GeoNamespace.Core]: GeoCoreFeatures & {
    cruds: {
      Countries: ModelCrudsFunctions<Country>
      StateProvinces: ModelCrudsFunctions<StateProvince>
      Counties: ModelCrudsFunctions<County>
      Cities: ModelCrudsFunctions<City>
      PostalCodes: ModelCrudsFunctions<PostalCode>
      Locations: ModelCrudsFunctions<Location>
      Shapes: ModelCrudsFunctions<Shape>
    }
  }
}>
