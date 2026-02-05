import { Config, ServicesContext } from '@node-in-layers/core'
import {
  EqualitySymbol,
  OrmModel,
  OrmSearchResult,
  DatastoreValueType,
  queryBuilder,
} from 'functional-models'
import { convertCoordComponent } from './libs.js'
import {
  BoundingBox,
  GeoCoreServices,
  GeoModel,
  CoordFormat,
  CoordKind,
} from './types.js'

export const create = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  context: ServicesContext<Config>
): GeoCoreServices => {
  const queryBoundingBoxOfGeoModels = <T extends GeoModel>(
    model: OrmModel<T>,
    boundingBox: BoundingBox
  ): Promise<OrmSearchResult<T>> => {
    const minLatInt = convertCoordComponent(
      boundingBox.minLat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as number
    const maxLatInt = convertCoordComponent(
      boundingBox.maxLat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as number
    const minLonInt = convertCoordComponent(
      boundingBox.minLon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as number
    const maxLonInt = convertCoordComponent(
      boundingBox.maxLon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as number
    const query = queryBuilder()
      .property('latInt', minLatInt, {
        equalitySymbol: EqualitySymbol.gte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('latInt', maxLatInt, {
        equalitySymbol: EqualitySymbol.lte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('lonInt', minLonInt, {
        equalitySymbol: EqualitySymbol.gte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('lonInt', maxLonInt, {
        equalitySymbol: EqualitySymbol.lte,
        type: DatastoreValueType.number,
      })
      .compile()
    return model.search(query)
  }

  return {
    queryBoundingBoxOfGeoModels,
  }
}
