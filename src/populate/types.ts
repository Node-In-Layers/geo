import { LayerFunction, Response } from '@node-in-layers/core'
import { GeoNamespace } from '../types.js'
import type { GeoJsonFeatureCollection } from '../core/types.js'

/** Logical keys for zipcode CSV column map (our keys → CSV header names). */
export type ZipcodeCsvColumnMap = Readonly<{
  /** CSV column header for 5-digit zip (e.g. "zipcode", "zip"). */
  zip: string
  /** CSV column header for city name (e.g. "city", "City"). */
  city: string
  /** CSV column header for state code (e.g. "state", "State" — 2-letter USPS). */
  state: string
}>

export type PopulateConfigProps = Readonly<{
  /** Path to a GeoJSON file (FeatureCollection of country polygons). Resolved with ~ → homedir. */
  countriesGeoJsonPath: string
  /**
   * Optional path to a USPS-style CSV for zip→state/city lookup.
   * When set with zipcodeCsvColumnMap, syncUsZipcodes looks up state/city here first, then tries city name match, then shape-based lookup.
   * Resolved with ~ → homedir.
   */
  zipcodeCsvPath?: string
  /**
   * Stringified JSON mapping our keys to CSV headers. Required when zipcodeCsvPath is set.
   * Example: {"zip":"zipcode","city":"city","state":"state"}
   */
  zipcodeCsvColumnMap?: string
}>

/**
 * Populate domain config slice. Compose into a system with `ConfigWith<[PopulateDomainConfig, ...]>`.
 */
export type PopulateDomainConfig = Readonly<{
  [GeoNamespace.Populate]?: PopulateConfigProps
}>

/** One row from zipcode CSV: state code (e.g. USPS 2-letter) and city name. */
export type ZipcodeCsvRow = Readonly<{ stateCode: string; cityName: string }>

/**
 * Zip → list of (state, city) from CSV. Same zip may appear multiple rows (e.g. multiple cities for one zip).
 * Null when CSV config not provided.
 */
export type ZipcodeCsvLookup = ReadonlyMap<
  string,
  ReadonlyArray<ZipcodeCsvRow>
> | null

export type PopulateServices = Readonly<{
  /** Read and parse the countries GeoJSON file from config path. Returns the FeatureCollection. */
  readCountriesGeoJson: LayerFunction<() => Promise<GeoJsonFeatureCollection>>
  /**
   * If config has zipcodeCsvPath and zipcodeCsvColumnMap, read CSV and return zip → [{ stateCode, cityName }].
   * Otherwise return null.
   */
  readZipcodeCsv: LayerFunction<() => Promise<ZipcodeCsvLookup>>
}>

export type PopulateServicesLayer = Readonly<{
  [GeoNamespace.Populate]: PopulateServices
}>

/** Result of syncUsZipcodes (TIGER-only); unmatchedZipcodes when any could not be assigned a city. */
export type SyncUsZipcodesResult = Readonly<{
  unmatchedZipcodes: number
}>

export type SyncUsTigerProps = Readonly<{
  year?: number
}>

export type SyncUsCitiesProps = Readonly<{
  year?: number
  downloadTimeoutMs?: number
}>

export type PopulateFeatures = Readonly<{
  syncCountries: LayerFunction<(props?: object) => Promise<Response<void>>>
  syncUsStates: LayerFunction<
    (props?: SyncUsTigerProps) => Promise<Response<void>>
  >
  syncUsCounties: LayerFunction<
    (props?: SyncUsTigerProps) => Promise<Response<void>>
  >
  syncUsCities: LayerFunction<
    (props?: SyncUsCitiesProps) => Promise<Response<void>>
  >
  syncUsZipcodes: LayerFunction<
    (props?: SyncUsTigerProps) => Promise<Response<SyncUsZipcodesResult>>
  >
}>

export type PopulateFeaturesLayer = Readonly<{
  [GeoNamespace.Populate]: PopulateFeatures
}>
