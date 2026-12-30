Create a four-corner `BoundingBox`, save a `Shape`, and find stored `Shapes` containing a coordinate from a service.

```typescript
// src/myDomain/services.ts
import { Config, CrossLayerProps, ServicesContext } from '@node-in-layers/core'
import {
  GeoCoreServicesLayer,
  GeoJsonCoordinates,
  GeoNamespace,
  createBoundingBox,
  isBoundingBoxCrossingAntiMeridian,
  parseLat,
  parseLon,
} from '@node-in-layers/geo'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
) => {
  const coreServices = context.services[GeoNamespace.Core]

  const getRegionBox = () => {
    // AI Callout: Anti-meridian (±180°) boxes have topLeft.lon > topRight.lon; spatial queries handle the split automatically.
    const box = createBoundingBox({
      topLeft: { lat: parseLat(36), lon: parseLon(-81) },
      topRight: { lat: parseLat(36), lon: parseLon(-80) },
      bottomLeft: { lat: parseLat(35), lon: parseLon(-81) },
      bottomRight: { lat: parseLat(35), lon: parseLon(-80) },
    })
    return { box, crossesDateLine: isBoundingBoxCrossingAntiMeridian(box) }
  }

  const saveBoundaryShape = async (
    geoJson: GeoJsonCoordinates,
    crossLayerProps?: CrossLayerProps
  ) => coreServices.createShape({ geoJson }, crossLayerProps)

  const findShapesContainingPoint = async (
    lat: number,
    lon: number,
    crossLayerProps?: CrossLayerProps
  ) =>
    coreServices.findShapesWithCoordinateInside(
      { coordinate: { lat: parseLat(lat), lon: parseLon(lon) } },
      crossLayerProps
    )

  return { getRegionBox, saveBoundaryShape, findShapesContainingPoint }
}
```
