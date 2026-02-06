import {
  DatetimeProperty,
  LastModifiedDateProperty,
  ObjectProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { Location, Metadata } from '../types.js'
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
  return Model<Location>({
    pluralName: 'Locations',
    singularName: 'Location',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      name: TextProperty({ required: true }),
      postalCodeId: getForeignKeyProperty(
        context,
        getModel(GeoNamespace.Core, 'PostalCodes'),
        { required: true }
      ),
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
      postalCode: TextProperty(),
      city: TextProperty(),
      stateProvince: TextProperty(),
      country: TextProperty(),
      metadata: ObjectProperty<Metadata>(),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
