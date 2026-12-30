import merge from 'lodash/merge.js'
import { Config, ServicesContext } from '@node-in-layers/core'
import {
  DatastoreValueType,
  EqualitySymbol,
  queryBuilder,
  type OrmModelInstance,
  type PrimaryKeyType,
} from 'functional-models'
import { asyncMap } from 'modern-async'
import {
  keepSearchUntilMaxResultsOrNoPage,
  MAX_RESULTS as DEFAULT_MAX_RESULTS,
  getModel,
} from '../libs-internal.js'
import { GeoConfig, GeoNamespace } from '../types.js'
import {
  convertCoordComponent,
  geoJsonRingToPolygon,
  boundingBoxFromPolygon,
} from './libs.js'
import {
  createShapeFromGeoJsonCoordinates,
  getBoundingBoxQueries,
  isCoordinateInPolygon,
  filterModelsWithinPolygon,
} from './libs-internal.js'
import {
  GeoCoreServices,
  GeoModel,
  CoordFormat,
  CoordKind,
  QueryBoundingBoxOfGeoModelsProps,
  Shape,
  GeoJsonCoordinates,
  Coordinate,
  QueryModelsWithinPolygonProps,
  GeoPolygon,
} from './types.js'

export const create = (
  context: ServicesContext<Config & GeoConfig>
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
      const first = await model.search<T>(queries[0])
      return keepSearchUntilMaxResultsOrNoPage<T>(
        model,
        queries[0],
        options?.maxResults ?? DEFAULT_MAX_RESULTS,
        first,
        first.instances
      )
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

  const createShape = async ({
    id,
    geoJson,
  }: {
    id?: PrimaryKeyType
    geoJson: GeoJsonCoordinates
  }): Promise<OrmModelInstance<Shape>> => {
    const shape = createShapeFromGeoJsonCoordinates(geoJson)
    const Shapes = getModel<Shape>(context, GeoNamespace.Core, 'Shapes')
    const instance =
      id !== undefined
        ? Shapes.create(merge(shape, { id }))
        : Shapes.create<'id'>(shape)
    return instance.save()
  }

  const findShapesWithCoordinateInside = async ({
    coordinate,
  }: {
    coordinate: Coordinate
  }): Promise<ReadonlyArray<Shape>> => {
    /**
     * Use the stored bounding-box ints (latTopInt, latBottomInt, lonLeftInt, lonRightInt)
     * to get candidate shapes, then filter by actual polygon with isCoordinateInPolygon.
     * Does not account for shapes that cross the anti-meridian (e.g. Antarctica).
     */
    const Shapes = getModel<Shape>(context, GeoNamespace.Core, 'Shapes')

    const latInt = convertCoordComponent(
      coordinate.lat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as number
    const lonInt = convertCoordComponent(
      coordinate.lon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as number

    const query = queryBuilder()
      .property('latBottomInt', latInt, {
        equalitySymbol: EqualitySymbol.lte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('latTopInt', latInt, {
        equalitySymbol: EqualitySymbol.gte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('lonLeftInt', lonInt, {
        equalitySymbol: EqualitySymbol.lte,
        type: DatastoreValueType.number,
      })
      .and()
      .property('lonRightInt', lonInt, {
        equalitySymbol: EqualitySymbol.gte,
        type: DatastoreValueType.number,
      })
      .take(DEFAULT_MAX_RESULTS)
      .compile()

    const uniqueInstances: ReadonlyArray<OrmModelInstance<Shape>> =
      await (async () => {
        const first = await Shapes.search<Shape>(query)
        return keepSearchUntilMaxResultsOrNoPage<Shape>(
          Shapes,
          query,
          DEFAULT_MAX_RESULTS,
          first,
          first.instances
        )
      })()

    const withPolygon: ReadonlyArray<Shape & { polygon: GeoPolygon }> =
      await asyncMap(
        uniqueInstances,
        instance => instance.toObj<Shape>() as Promise<Shape>
      ).then(objs =>
        objs.map(obj => ({
          ...obj,
          polygon: geoJsonRingToPolygon(obj.geoJson),
        }))
      )

    return withPolygon
      .filter(shape => isCoordinateInPolygon(coordinate, shape.polygon))
      .map(shape => {
        // Strip the temporary polygon field from the return value.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { polygon, ...rest } = shape
        return rest
      })
  }

  const queryModelsWithinPolygon = async <T extends GeoModel>({
    model,
    polygon,
    options,
  }: QueryModelsWithinPolygonProps<T>): Promise<
    ReadonlyArray<OrmModelInstance<T>>
  > => {
    const boundingBox = boundingBoxFromPolygon(polygon)
    const results = await queryBoundingBoxOfGeoModels({
      model,
      boundingBox,
      options,
    })
    const asObjs: ReadonlyArray<T> = await asyncMap(
      results,
      instance => instance.toObj<T>() as Promise<T>
    )
    const withinPolygon = filterModelsWithinPolygon(asObjs, polygon)
    return withinPolygon.map(obj => model.create(obj as T))
  }

  return {
    queryBoundingBoxOfGeoModels,
    createShape,
    queryModelsWithinPolygon,
    findShapesWithCoordinateInside,
  }
}
