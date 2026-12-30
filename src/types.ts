import { ConfigWith } from '@node-in-layers/core'
import type { CleanupDomainConfig } from './cleanup/types.js'
import type { PopulateDomainConfig } from './populate/types.js'

export enum GeoNamespace {
  Core = '@node-in-layers/geo',
  Measurements = '@node-in-layers/geo/measurements',
  Populate = '@node-in-layers/geo/populate',
  Census = '@node-in-layers/geo/census',
  Cleanup = '@node-in-layers/geo/cleanup',
}

/**
 * Combined Geo domain config slices. Compose into a system with `ConfigWith<[GeoConfigProps, ...]>`.
 */
export type GeoConfigProps = PopulateDomainConfig & CleanupDomainConfig

/**
 * Full system config including optional Geo domain config slices.
 */
export type GeoConfig = ConfigWith<[PopulateDomainConfig, CleanupDomainConfig]>
