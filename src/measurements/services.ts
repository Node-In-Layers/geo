import { Config, ServicesContext } from '@node-in-layers/core'
import { OrmModel, OrmSearchResult } from 'functional-models'
import { asyncMap } from 'modern-async'
import { GeoModel, GeoPolygon, GeoCoreServicesLayer } from '../core/types.js'
import { GeoNamespace } from '../types.js'
import { boundingBoxFromPolygon, filterModelsWithinPolygon } from './libs.js'
import { MeasurementsServices } from './types.js'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
): MeasurementsServices => {
  const queryModelsWithinPolygon = async <T extends GeoModel>(
    model: OrmModel<T>,
    polygon: GeoPolygon
  ): Promise<OrmSearchResult<T>> => {
    const boundingBox = boundingBoxFromPolygon(polygon)
    const results = await context.services[
      GeoNamespace.Core
    ].queryBoundingBoxOfGeoModels(model, boundingBox)
    const asObjs: ReadonlyArray<T> = await asyncMap(
      results.instances,
      instance => instance.toObj<T>() as unknown as T
    )
    const withinPolygon = filterModelsWithinPolygon(asObjs, polygon)
    return {
      instances: withinPolygon.map(obj => model.create(obj as T)),
      page: results.page,
    }
  }

  return {
    queryModelsWithinPolygon,
  }
}
