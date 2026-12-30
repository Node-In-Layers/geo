import { LayerFunction, Response } from '@node-in-layers/core'
import type { ModelCrudsFunctions } from '@node-in-layers/core'
import type { PrimaryKeyType } from 'functional-models'
import type { GeoPolygon, StateProvince } from '../core/types.js'
import { GeoNamespace } from '../types.js'

/**
 * TigerPlace: links a Census TIGER Place (by 7-digit GEOID) to our City.
 * Populated when syncing US cities from the TIGER PLACE shapefile. Census domain model.
 */
export type TigerPlace = Readonly<{
  id: PrimaryKeyType
  cityId: PrimaryKeyType
  /** Census Place GEOID: state FIPS (2) + place FIPS (5) = 7 digits. */
  placeGEOID: string
  createdAt?: Date
  updatedAt?: Date
}>

/** Shapefile record: attributes from .dbf plus optional geometry. Services yield this; lib parsers consume it. */
export type ShapefileRecord = Readonly<{
  attributes: Readonly<Record<string, unknown>>
  shape?: GeoPolygon
}>

/** Enrichment parsed from a TIGER ZCTA shapefile record (code, shape, lat/lon). */
export type ZctaEnrichment = Readonly<{
  code: string
  shape: GeoPolygon
  lat: StateProvince['lat']
  lon: StateProvince['lon']
  latInt: StateProvince['latInt']
  lonInt: StateProvince['lonInt']
}>

export type CensusServices = Readonly<{
  /** Resolve TIGER year folder (tries year, year-1, ... until one exists). */
  resolveTigerYear: LayerFunction<
    (props: Readonly<{ year?: number }>) => Promise<number>
  >
  /** Resolve zip URL for a TIGER layer and year (e.g. list directory / match pattern for ZCTA). */
  getTigerZipUrl: LayerFunction<
    (props: Readonly<{ layer: string; year: number }>) => Promise<string>
  >
  /** All .zip URLs in the layer folder (PLACE has one per state; STATE/COUNTY/ZCTA typically one). */
  getTigerZipUrls: LayerFunction<
    (props: Readonly<{ layer: string; year: number }>) => Promise<string[]>
  >
  /** Download URL to temp file; reuse if exists. Progress via log every 10%. Optional downloadTimeoutMs (default 30 min). */
  downloadToTemp: LayerFunction<
    (
      props: Readonly<{
        url: string
        destPath: string
        options?: Readonly<{ label?: string; downloadTimeoutMs?: number }>
      }>
    ) => Promise<string>
  >
  /** Stream shapefile records from a local zip (.shp + .shx + .dbf). Yields { attributes, shape }. */
  streamShapefileRecords: LayerFunction<
    (props: Readonly<{ zipPath: string }>) => AsyncGenerator<ShapefileRecord>
  >
}>

export type CensusServicesLayer = Readonly<{
  [GeoNamespace.Census]: CensusServices &
    Readonly<{
      cruds: Readonly<{
        TigerPlaces: ModelCrudsFunctions<TigerPlace>
      }>
    }>
}>

export type CensusFeatures = Readonly<{
  populateStates: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  populateCounties: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
  populateCities: LayerFunction<
    (
      props?: Readonly<{ year?: number; downloadTimeoutMs?: number }>
    ) => Promise<Response<void>>
  >
  addShapesToZipCodes: LayerFunction<
    (props?: Readonly<{ year?: number }>) => Promise<Response<void>>
  >
}>

export type CensusFeaturesLayer = Readonly<{
  [GeoNamespace.Census]: CensusFeatures &
    Readonly<{
      cruds: Readonly<{
        TigerPlaces: ModelCrudsFunctions<TigerPlace>
      }>
    }>
}>
