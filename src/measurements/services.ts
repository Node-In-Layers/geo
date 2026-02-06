import { Config, ServicesContext } from '@node-in-layers/core'
import { OrmModelInstance } from 'functional-models'
import { asyncMap } from 'modern-async'
import { GeoModel, GeoCoreServicesLayer } from '../core/types.js'
import { GeoNamespace } from '../types.js'
import {
  boundingBoxFromPolygon,
  createCirclePolygon,
  filterModelsWithinPolygon,
} from './libs.js'
import {
  MeasurementsServices,
  QueryModelsWithinPolygonProps,
  QueryModelsFromDistanceProps,
} from './types.js'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
): MeasurementsServices => {
  const queryModelsWithinPolygon = async <T extends GeoModel>({
    model,
    polygon,
    options,
  }: QueryModelsWithinPolygonProps<T>): Promise<
    ReadonlyArray<OrmModelInstance<T>>
  > => {
    const boundingBox = boundingBoxFromPolygon(polygon)
    const results = await context.services[
      GeoNamespace.Core
    ].queryBoundingBoxOfGeoModels({ model, boundingBox, options })
    const asObjs: ReadonlyArray<T> = await asyncMap(
      results,
      instance => instance.toObj<T>() as Promise<T>
    )
    const withinPolygon = filterModelsWithinPolygon(asObjs, polygon)
    return withinPolygon.map(obj => model.create(obj as T))
  }

  const queryModelsFromDistance = async <T extends GeoModel>({
    model,
    center,
    distance,
    options,
  }: QueryModelsFromDistanceProps<T>) => {
    const circlePolygon = createCirclePolygon(center, distance)
    return queryModelsWithinPolygon({ model, polygon: circlePolygon, options })
  }

  return {
    queryModelsWithinPolygon,
    queryModelsFromDistance,
  }
}
