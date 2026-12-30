import { Config, ServicesContext } from '@node-in-layers/core'
import { GeoModel, GeoCoreServicesLayer } from '../core/types.js'
import { GeoNamespace } from '../types.js'
import { createCirclePolygon } from './libs.js'
import { MeasurementsServices, QueryModelsFromDistanceProps } from './types.js'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
): MeasurementsServices => {
  const queryModelsFromDistance = async <T extends GeoModel>({
    model,
    center,
    distance,
    options,
  }: QueryModelsFromDistanceProps<T>) => {
    const circlePolygon = createCirclePolygon(center, distance)
    return context.services[GeoNamespace.Core].queryModelsWithinPolygon({
      model,
      polygon: circlePolygon,
      options,
    })
  }

  return {
    queryModelsFromDistance,
  }
}
