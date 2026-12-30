Work with typed distances, Haversine calculations, circle/square polygons, and radius queries from a service.

```typescript
// src/myDomain/services.ts
import { Config, CrossLayerProps, ServicesContext } from '@node-in-layers/core'
import {
  DistanceMiles,
  DistanceUnit,
  GeoCoreServicesLayer,
  GeoNamespace,
  MeasurementsServicesLayer,
  convertDistance,
  createBoundingBoxSquare,
  createCirclePolygon,
  distance,
  getDistanceBetweenHaversine,
  isPointWithinDistance,
  parseLat,
  parseLon,
} from '@node-in-layers/geo'

export const create = (
  context: ServicesContext<
    Config,
    GeoCoreServicesLayer & MeasurementsServicesLayer
  >
) => {
  const coreServices = context.services[GeoNamespace.Core]
  const measurementsServices = context.services[GeoNamespace.Measurements]

  const findCitiesWithinMiles = async (
    lat: number,
    lon: number,
    milesRadius: number,
    crossLayerProps?: CrossLayerProps
  ) => {
    const center = { lat: parseLat(lat), lon: parseLon(lon) }
    const radius = distance(milesRadius, DistanceUnit.Miles)
    const radiusKm = convertDistance(radius, DistanceUnit.Kilometers)
    const box = createBoundingBoxSquare(center, radius)
    const circle = createCirclePolygon(center, radius)

    const nearbyCities = await measurementsServices.queryModelsFromDistance(
      {
        model: coreServices.cruds.Cities.getModel(),
        center,
        distance: radius,
        options: { maxResults: 50 },
      },
      crossLayerProps
    )

    return { radiusKm, box, circle, nearbyCities }
  }

  const measureBetween = () => {
    const charlotte = { lat: parseLat(35.227086), lon: parseLon(-80.843127) }
    const raleigh = { lat: parseLat(35.77959), lon: parseLon(-78.638179) }
    const radius = distance(25, DistanceUnit.Miles)

    const miles: DistanceMiles = getDistanceBetweenHaversine(
      charlotte,
      raleigh,
      DistanceUnit.Miles
    )
    const isNearby = isPointWithinDistance(charlotte, raleigh, radius)

    return { miles, isNearby }
  }

  return { findCitiesWithinMiles, measureBetween }
}
```
