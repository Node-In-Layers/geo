import { OrmModel, OrmSearchResult } from 'functional-models'
import { GeoModel, GeoPolygon } from '../core/types.js'
import { GeoNamespace } from '../types.js'

export enum DistanceUnit {
  Miles = 'miles',
  Meters = 'meters',
  Kilometers = 'kilometers',
  Feet = 'feet',
}

/** Branded non-negative distance in meters. */
export type DistanceMeters = number & Readonly<{ __brand: 'DistanceMeters' }>
/** Branded non-negative distance in kilometers. */
export type DistanceKilometers = number &
  Readonly<{
    __brand: 'DistanceKilometers'
  }>
/** Branded non-negative distance in miles. */
export type DistanceMiles = number & Readonly<{ __brand: 'DistanceMiles' }>
/** Branded non-negative distance in feet. */
export type DistanceFeet = number & Readonly<{ __brand: 'DistanceFeet' }>

/** Bounded distance value for a specific unit (branded number). */
export type DistanceValueForUnit<U extends DistanceUnit> =
  U extends DistanceUnit.Meters
    ? DistanceMeters
    : U extends DistanceUnit.Kilometers
      ? DistanceKilometers
      : U extends DistanceUnit.Miles
        ? DistanceMiles
        : U extends DistanceUnit.Feet
          ? DistanceFeet
          : never

/** A distance in a specific unit (value + unit at type and runtime). */
export type DistanceInUnit<U extends DistanceUnit> = Readonly<{
  value: DistanceValueForUnit<U>
  unit: U
}>

/** Any distance in some unit (union over units). */
export type Distance =
  | DistanceInUnit<DistanceUnit.Meters>
  | DistanceInUnit<DistanceUnit.Kilometers>
  | DistanceInUnit<DistanceUnit.Miles>
  | DistanceInUnit<DistanceUnit.Feet>

export type MeasurementsServices = Readonly<{
  /**
   * Gets all of the type of model that can be found within a given polygon.
   * @param model
   * @param polygon
   * @returns
   */
  queryModelsWithinPolygon: <T extends GeoModel>(
    model: OrmModel<T>,
    polygon: GeoPolygon
  ) => Promise<OrmSearchResult<T>>
}>

export type MeasurementsServicesLayer = Readonly<{
  [GeoNamespace.Measurements]: MeasurementsServices
}>

export type MeasurementsFeatures = Readonly<Record<string, unknown>>

export type MeasurementsFeaturesLayer = Readonly<{
  [GeoNamespace.Measurements]: MeasurementsFeatures
}>
