import { OrmModel, OrmModelInstance } from 'functional-models'
import { CrossLayerProps } from '@node-in-layers/core'
import { Coordinate, GeoModel, GeoPolygon } from '../core/types.js'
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

export type QueryModelsWithinPolygonProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  polygon: GeoPolygon
  options?: Readonly<{
    maxResults?: number
  }>
}>

export type QueryModelsFromDistanceProps<T extends GeoModel> = Readonly<{
  model: OrmModel<T>
  center: Coordinate
  distance: Distance
  options?: Readonly<{
    maxResults?: number
  }>
}>

export type MeasurementsServices = Readonly<{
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
   * Gets all of the type of model that can be found within a given distance from a given center.
   * @param props - The properties of the query.
   * @param crossLayerProps - The cross layer properties.
   * @returns The results of the query.
   */
  queryModelsFromDistance: <T extends GeoModel>(
    props: QueryModelsFromDistanceProps<T>,
    crossLayerProps?: CrossLayerProps
  ) => Promise<ReadonlyArray<OrmModelInstance<T>>>
}>

export type MeasurementsServicesLayer = Readonly<{
  [GeoNamespace.Measurements]: MeasurementsServices
}>

export type MeasurementsFeatures = Readonly<Record<string, unknown>>

export type MeasurementsFeaturesLayer = Readonly<{
  [GeoNamespace.Measurements]: MeasurementsFeatures
}>
