import { PropertyType } from 'functional-models'
import { Config } from '@node-in-layers/core'

export enum GeoNamespace {
  core = '@node-in-layers/geo',
  measurements = '@node-in-layers/geo/measurements',
}

export type GeoConfigProps = Readonly<{
  /**
   * The type of ids that are used throughout the system. Defaults to UniqueId.
   * Effects primary keys and foreign keys.
   */
  modelIdPropertyType?:
    | PropertyType.Integer
    | PropertyType.Text
    | PropertyType.UniqueId
}>

export type GeoConfig = Config & GeoConfigProps

export enum ForeignKeyDataType {
  Uuid = 'uuid',
  String = 'string',
  Integer = 'integer',
}
