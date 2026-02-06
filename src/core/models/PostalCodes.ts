import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { PostalCode } from '../types.js'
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
  return Model<PostalCode>({
    pluralName: 'PostalCodes',
    singularName: 'PostalCode',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      code: TextProperty({ required: true }),
      cityId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.Core, 'Cities'),
        { required: true }
      ),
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
