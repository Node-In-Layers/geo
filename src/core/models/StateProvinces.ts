import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { StateProvince } from '../types.js'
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
  return Model<StateProvince>({
    pluralName: 'StateProvinces',
    singularName: 'StateProvince',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      name: TextProperty({ required: true }),
      code: TextProperty({ required: true }),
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
