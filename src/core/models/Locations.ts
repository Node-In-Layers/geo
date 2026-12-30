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
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({
  Model,
  getModel,
  getPrimaryKeyProperty,
  getForeignKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<Location>({
    pluralName: 'Locations',
    singularName: 'Location',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Core, 'Locations', {
        required: true,
      }),
      name: TextProperty({ required: true }),
      postalCodeId: getForeignKeyProperty(
        GeoNamespace.Core,
        'PostalCodes',
        getModel(GeoNamespace.Core, 'PostalCodes'),
        { required: true }
      ),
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
      countyId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Counties',
        getModel(GeoNamespace.Core, 'Counties'),
        { required: false }
      ),
      lat: LatProperty(),
      lon: LonProperty(),
      latInt: LatIntProperty(),
      lonInt: LonIntProperty(),
      postalCode: TextProperty(),
      city: TextProperty(),
      stateProvince: TextProperty(),
      country: TextProperty(),
      county: TextProperty(),
      shapeId: getForeignKeyProperty(
        GeoNamespace.Core,
        'Shapes',
        getModel(GeoNamespace.Core, 'Shapes'),
        { required: false }
      ),
      metadata: ObjectProperty<Metadata>(),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
