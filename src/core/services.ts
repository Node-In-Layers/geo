import { Config, ServicesContext } from '@node-in-layers/core'
import { OrmModelInstance } from 'functional-models'
import { asyncMap } from 'modern-async'
import {
  keepSearchUntilMaxResultsOrNoPage,
  MAX_RESULTS as DEFAULT_MAX_RESULTS,
} from '../libs-internal.js'
import { convertCoordComponent } from './libs.js'
import { getBoundingBoxQueries } from './libs-internal.js'
import {
  GeoCoreServices,
  GeoModel,
  CoordFormat,
  CoordKind,
  QueryBoundingBoxOfGeoModelsProps,
} from './types.js'

export const create = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  context: ServicesContext<Config>
): GeoCoreServices => {
  const queryBoundingBoxOfGeoModels = async <T extends GeoModel>({
    model,
    boundingBox,
    options,
  }: QueryBoundingBoxOfGeoModelsProps<T>): Promise<
    ReadonlyArray<OrmModelInstance<T>>
  > => {
    const minLatInt = convertCoordComponent(
      boundingBox.bottomLeft.lat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as number
    const maxLatInt = convertCoordComponent(
      boundingBox.topLeft.lat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as number
    const leftLonInt = convertCoordComponent(
      boundingBox.topLeft.lon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as number
    const rightLonInt = convertCoordComponent(
      boundingBox.topRight.lon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as number

    const queries = getBoundingBoxQueries(
      minLatInt,
      maxLatInt,
      leftLonInt,
      rightLonInt,
      options?.maxResults
    )
    if (queries.length === 1) {
      return model.search<T>(queries[0]).then(x => x.instances)
    }

    const results: ReadonlyArray<OrmModelInstance<T>> = await asyncMap(
      queries,
      async query => {
        const first = await model.search<T>(query)
        return keepSearchUntilMaxResultsOrNoPage<T>(
          model,
          query,
          options?.maxResults ?? DEFAULT_MAX_RESULTS,
          first,
          first.instances
        )
      }
    ).then(results => results.flat())
    return results.reduce(
      (acc, instance) => {
        const primarykey = instance.getPrimaryKey()
        const exists = acc.some(x => x.getPrimaryKey() === primarykey)
        return exists ? acc : acc.concat(instance)
      },
      [] as ReadonlyArray<OrmModelInstance<T>>
    )
  }

  return {
    queryBoundingBoxOfGeoModels,
  }
}
