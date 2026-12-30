/**
 * Core libs: public API for coordinate parsing, conversion, and bounding box.
 * Implementation lives in libs-internal.ts.
 */
export {
  convertCoordComponent,
  convertCoordinate,
  createBoundingBox,
  geoJsonToPolygon,
  isBoundingBoxCrossingAntiMeridian,
  isCoordComponentFloat,
  isCoordComponentProtocol,
  isCoordComponentString,
  integerIdFromKey,
  keyForCountry,
  keyForCounty,
  keyForCity,
  keyForPostalCode,
  keyForState,
  parseCoordComponent,
  polygonToGeoJson,
  textIdFromKey,
  uuid5FromKey,
  geoJsonRingToPolygon,
  geoJsonGeometryToShape,
  isCoordinateInBoundingBox as isPointInBoundingBox,
  createShapeFromGeoJsonCoordinates,
  isCoordinateInPolygon as isPointInPolygon,
  centerOfPolygon,
  boundingBoxFromPolygon,
  parseLat,
  parseLon,
  filterModelsWithinPolygon,
} from './libs-internal.js'
