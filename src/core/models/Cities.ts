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
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({
  Model,
  getModel,
  getPrimaryKeyProperty,
  getForeignKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<City>({
    pluralName: 'Cities',
    singularName: 'City',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Core, 'Cities', {
        required: true,
      }),
      name: TextProperty({ required: true }),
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
      countyId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Counties',
        getModel(GeoNamespace.Core, 'Counties'),
        { required: false }
      ),
      shapeId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Shapes',
        getModel(GeoNamespace.Core, 'Shapes'),
        { required: false }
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
