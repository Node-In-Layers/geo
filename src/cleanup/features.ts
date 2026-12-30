import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  Response,
  createErrorObject,
} from '@node-in-layers/core'
import { GeoNamespace } from '../types.js'
import {
  CleanupFeatures,
  CleanupFeaturesLayer,
  CleanupServicesLayer,
} from './types.js'

type CleanupContext = FeaturesContext<
  Config,
  CleanupServicesLayer,
  CleanupFeaturesLayer
>

export const create = (context: CleanupContext): CleanupFeatures => {
  const cleanUpShapes = async (
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('cleanUpShapes', crossLayerProps)
    return context.services[GeoNamespace.Cleanup]
      .cleanUpShapes(crossLayerProps)
      .catch(error => {
        const errorObject = createErrorObject(
          'CLEANUP_SHAPES_ERROR',
          'Error cleaning up unreferenced shapes',
          error
        )
        log.error('Error cleaning up unreferenced shapes', errorObject)
        return errorObject
      })
  }

  return {
    cleanUpShapes,
  }
}
