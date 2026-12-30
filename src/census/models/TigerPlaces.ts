import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import type { TigerPlace } from '../types.js'
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({
  Model,
  getModel,
  getPrimaryKeyProperty,
  getForeignKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<TigerPlace>({
    pluralName: 'TigerPlaces',
    singularName: 'TigerPlace',
    namespace: GeoNamespace.Census,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Census, 'TigerPlaces', {
        required: true,
      }),
      cityId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Cities',
        getModel(GeoNamespace.Core, 'Cities'),
        { required: true }
      ),
      placeGEOID: TextProperty({ required: true }),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
