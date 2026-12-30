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
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({
  Model,
  getModel,
  getPrimaryKeyProperty,
  getForeignKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<StateProvince>({
    pluralName: 'StateProvinces',
    singularName: 'StateProvince',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Core, 'StateProvinces', {
        required: true,
      }),
      shapeId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Shapes',
        getModel(GeoNamespace.Core, 'Shapes'),
        { required: false }
      ),
      name: TextProperty({ required: true }),
      code: TextProperty({ required: true }),
      stateCode: TextProperty({ required: true }),
      countryId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Countries',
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
