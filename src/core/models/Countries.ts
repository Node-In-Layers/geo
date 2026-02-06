import {
  DatetimeProperty,
  LastModifiedDateProperty,
  TextProperty,
} from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { Country } from '../types.js'
import {
  LatProperty,
  LonProperty,
  LatIntProperty,
  LonIntProperty,
} from '../../libs.js'
import { getModelIdProperty } from '../../libs-internal.js'
import { GeoConfig, GeoNamespace } from '../../types.js'

export const create = ({ context, Model }: ModelProps<GeoConfig>) => {
  return Model<Country>({
    pluralName: 'Countries',
    singularName: 'Country',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getModelIdProperty(context)({ required: true }),
      name: TextProperty({ required: true }),
      iso2: TextProperty({ required: true }),
      iso3: TextProperty({ required: true }),
      lat: LatProperty(),
      lon: LonProperty(),
      latInt: LatIntProperty(),
      lonInt: LonIntProperty(),
      createdAt: DatetimeProperty({ autoNow: true }),
      updatedAt: LastModifiedDateProperty({ autoNow: true }),
    },
  })
}
