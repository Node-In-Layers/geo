import { LayerFunction, Response } from '@node-in-layers/core'
import { GeoNamespace } from '../types.js'

export type CleanupConfig = Readonly<{
  batchSize?: number
  /**
   * Additional models to check for shape references when cleaning up shapes.
   * NOTE: This must be of the shape.
   * { shapeId: PrimaryKeyType }
   * Comes in the form:
   * domain.PluralName
   */
  additionalShapeCleanupModels?: ReadonlyArray<string>
}>

/**
 * Cleanup domain config slice. Compose into a system with `ConfigWith<[CleanupDomainConfig, ...]>`.
 */
export type CleanupDomainConfig = Readonly<{
  [GeoNamespace.Cleanup]?: CleanupConfig
}>

export type CleanupServices = Readonly<{
  cleanUpShapes: LayerFunction<() => Promise<void>>
}>

export type CleanupServicesLayer = Readonly<{
  [GeoNamespace.Cleanup]: CleanupServices
}>

export type CleanupFeatures = Readonly<{
  cleanUpShapes: LayerFunction<() => Promise<Response<void>>>
}>

export type CleanupFeaturesLayer = Readonly<{
  [GeoNamespace.Cleanup]: CleanupFeatures
}>
