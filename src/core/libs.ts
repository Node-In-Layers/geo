/**
 * Core libs: public API for coordinate parsing, conversion, and bounding box.
 * Implementation lives in libs-internal.ts.
 */
export {
  convertCoordComponent,
  convertCoordinate,
  createBoundingBox,
  isBoundingBoxCrossingAntiMeridian,
  isCoordComponentFloat,
  isCoordComponentProtocol,
  isCoordComponentString,
  parseCoordComponent,
} from './libs-internal.js'
