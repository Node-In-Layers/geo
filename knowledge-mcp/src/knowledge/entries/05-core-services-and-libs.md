Query Geo models by bounding box or polygon, use polygon/GeoJSON helpers, and generate deterministic entity IDs inside a service.

```typescript
// src/myDomain/services.ts
import { Config, CrossLayerProps, ServicesContext } from '@node-in-layers/core'
import {
  City,
  GeoCoreServicesLayer,
  GeoJsonCoordinates,
  GeoNamespace,
  boundingBoxFromPolygon,
  centerOfPolygon,
  createShapeFromGeoJsonCoordinates,
  filterModelsWithinPolygon,
  geoJsonGeometryToShape,
  geoJsonRingToPolygon,
  geoJsonToPolygon,
  integerIdFromKey,
  isPointInBoundingBox,
  isPointInPolygon,
  keyForCity,
  keyForCountry,
  keyForCounty,
  keyForPostalCode,
  keyForState,
  parseLat,
  parseLon,
  polygonToGeoJson,
  textIdFromKey,
  uuid5FromKey,
} from '@node-in-layers/geo'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
) => {
  const coreServices = context.services[GeoNamespace.Core]

  const findCitiesInRing = async (
    ring: GeoJsonCoordinates,
    crossLayerProps?: CrossLayerProps
  ) => {
    const Cities = coreServices.cruds.Cities.getModel()
    const polygon = geoJsonToPolygon(ring)
    const boundingBox = boundingBoxFromPolygon(polygon)

    const citiesInBox = await coreServices.queryBoundingBoxOfGeoModels(
      { model: Cities, boundingBox, options: { maxResults: 1000 } },
      crossLayerProps
    )

    const citiesInPolygon = await coreServices.queryModelsWithinPolygon(
      { model: Cities, polygon, options: { maxResults: 1000 } },
      crossLayerProps
    )

    return { citiesInBox, citiesInPolygon }
  }

  const inspectPolygon = (
    ring: GeoJsonCoordinates,
    cityModels: ReadonlyArray<City>
  ) => {
    const point = { lat: parseLat(35.5), lon: parseLon(-80.5) }
    const polygon = geoJsonRingToPolygon(ring)
    const geoJson = polygonToGeoJson(polygon)
    const geomPolygon = geoJsonGeometryToShape({
      type: 'Polygon',
      coordinates: [ring],
    })
    const shapeData = createShapeFromGeoJsonCoordinates(ring)
    const box = boundingBoxFromPolygon(polygon)
    const center = centerOfPolygon(polygon)

    return {
      geoJson,
      geomPolygon,
      shapeData,
      center,
      inBox: isPointInBoundingBox(point, box),
      inPoly: isPointInPolygon(point, polygon),
      matchingModels: filterModelsWithinPolygon(cityModels, polygon),
    }
  }

  const deterministicIds = () => {
    const keys = {
      country: keyForCountry('US'),
      state: keyForState('US', '37'),
      county: keyForCounty('US', '37', '119'),
      city: keyForCity('US', '37', 'Charlotte'),
      postal: keyForPostalCode('US', '28202'),
    }
    return {
      uuidId: uuid5FromKey(keys.country),
      intId: integerIdFromKey(keys.country),
      textId: textIdFromKey(keys.country),
    }
  }

  return { findCitiesInRing, inspectPolygon, deterministicIds }
}
```
