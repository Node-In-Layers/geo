import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { City } from '../types.js'
import {
  LatProperty,
  LonProperty,
  LatIntProperty,
  LonIntProperty,
} from '../../libs.js'
import {
  getForeignKeyProperty,
  getModelIdProperty,
} from '../../libs-internal.js'
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({ context, Model, getModel }: ModelProps<GeoConfig>) => {
  return Model<City>({
    pluralName: 'Cities',
    singularName: 'City',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      name: TextProperty({ required: true }),
      stateProvinceId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.Core, 'StateProvinces'),
        { required: true }
      ),
      countryId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.Core, 'Countries'),
        { required: true }
      ),
      lat: LatProperty(),
      lon: LonProperty(),
      latInt: LatIntProperty(),
      lonInt: LonIntProperty(),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
