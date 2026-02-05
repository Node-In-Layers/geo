import { Config, FeaturesContext } from '@node-in-layers/core'
import {
  MeasurementsServicesLayer,
  MeasurementsFeaturesLayer,
} from './types.js'

export const create = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  context: FeaturesContext<
    Config,
    MeasurementsServicesLayer,
    MeasurementsFeaturesLayer
  >
) => {
  return {}
}
