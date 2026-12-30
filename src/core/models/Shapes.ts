import { ArrayProperty, BooleanProperty } from 'functional-models'
import { ModelProps } from '@node-in-layers/core'
import { Shape, GeoJsonPosition } from '../types.js'
import { GeoConfig, GeoNamespace } from '../../types.js'
import { LatIntProperty, LonIntProperty } from '../../libs.js'

export const create = ({
  Model,
  getPrimaryKeyProperty,
}: ModelProps<GeoConfig>) => {
  return Model<Shape>({
    pluralName: 'Shapes',
    singularName: 'Shape',
    namespace: GeoNamespace.Core,
    primaryKeyName: 'id',
    properties: {
      id: getPrimaryKeyProperty(GeoNamespace.Core, 'Shapes', {
        required: true,
      }),
      geoJson: ArrayProperty<GeoJsonPosition>({ required: true }),
      latTopInt: LatIntProperty(),
      latBottomInt: LatIntProperty(),
      lonLeftInt: LonIntProperty(),
      lonRightInt: LonIntProperty(),
      crossesAntimeridian: BooleanProperty({ required: true }),
    },
  })
}
