import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { Location } from '../types.js'
import {
  getModelIdProperty,
  getForeignKeyProperty,
  LatProperty,
  LonProperty,
  LatIntProperty,
  LonIntProperty,
} from '../../libs.js'
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({ context, Model, getModel }: ModelProps<GeoConfig>) => {
  return Model<Location>({
    pluralName: 'Locations',
    singularName: 'Location',
    namespace: GeoNamespace.core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      name: TextProperty({ required: true }),
      postalCodeId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.core, 'PostalCodes'),
        { required: true }
      ),
      cityId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.core, 'Cities'),
        { required: true }
      ),
      stateProvinceId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.core, 'StateProvinces'),
        { required: true }
      ),
      countryId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.core, 'Countries'),
        { required: true }
      ),
      lat: LatProperty(),
      lon: LonProperty(),
      latInt: LatIntProperty(),
      lonInt: LonIntProperty(),
      postalCode: TextProperty(),
      city: TextProperty(),
      stateProvince: TextProperty(),
      country: TextProperty(),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
