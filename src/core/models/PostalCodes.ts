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
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({
  Model,
  getModel,
  getPrimaryKeyProperty,
  getForeignKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<PostalCode>({
    pluralName: 'PostalCodes',
    singularName: 'PostalCode',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Core, 'PostalCodes', {
        required: true,
      }),
      shapeId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Shapes',
        getModel(GeoNamespace.Core, 'Shapes'),
        { required: false }
      ),
      code: TextProperty({ required: true }),
      cityId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Cities',
        getModel(GeoNamespace.Core, 'Cities'),
        { required: true }
      ),
      stateProvinceId: getForeignKeyProperty(
        GeoNamespace.Core,
        'StateProvinces',
        getModel(GeoNamespace.Core, 'StateProvinces'),
        { required: true }
      ),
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
