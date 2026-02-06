# Geography - Node In Layers

![Unit Tests](https://github.com/node-in-layers/geo/actions/workflows/ut.yml/badge.svg?branch=main)
[![Coverage Status](https://coveralls.io/repos/github/Node-In-Layers/geo/badge.svg?branch=try-again)](https://coveralls.io/github/Node-In-Layers/geo?branch=try-again)

<img src="./public/nil.png" width="160" height="150" />

## How To Use

#### 1. Add Geo domains to your config

Load `@node-in-layers/data` first, then Geo core (required), then measurements if needed. Core must come before any other Geo domain.

```typescript
// ./config.base.mts
import { CoreNamespace } from '@node-in-layers/core'
import { GeoNamespace } from '@node-in-layers/geo'

export default async (): Promise<YourConfig> => {
  return {
    environment: 'base',
    systemName: 'your-system-name',
    [CoreNamespace.root]: {
      apps: await Promise.all([
        import(`@node-in-layers/data/index.js`),
        import(`@node-in-layers/geo/core/index.js`),
        import(`@node-in-layers/geo/measurements/index.js`), // optional
        import(`./src/myDomain/index.js`),
      ]),
      [GeoNamespace.Core]: {
        // Optional: set primary/foreign key type for all Geo models
        // modelIdPropertyType: PropertyType.Integer | PropertyType.Text | PropertyType.UniqueId
      },
    },
  }
}
```

#### 2. Use Geo models in your services or features

Type your context with `GeoCoreServicesLayer` so you get access to Geo CRUDs. Use `context.services[GeoNamespace.Core].cruds` (keys: `locations`, `countries`, `stateProvinces`, `cities`, `postalCodes`). For spatial queries use `context.services[GeoNamespace.Core].queryBoundingBoxOfGeoModels(model, boundingBox)`.

**In a service:**

```typescript
// src/yourDomain/services.ts
import { queryBuilder } from 'functional-models'
import { ServicesContext } from '@node-in-layers/core'
import { GeoCoreServicesLayer, GeoNamespace } from '@node-in-layers/geo'
import { YourConfig } from '../types.js'
import { YourDomainServicesLayer } from './types.js'

export const create = (
  context: ServicesContext<YourConfig, YourDomainServicesLayer & GeoCoreServicesLayer>
) => {
  const findLocationsByName = async (name: string) => {
    const query = queryBuilder().property('name', name).compile()
    const result = await context.services[GeoNamespace.Core].cruds.locations.search(query)
    return result.instances
  }
  return { findLocationsByName }
}
```

**In a feature:** same idea—type the context so the services layer includes `GeoCoreServicesLayer`, then use `context.services[GeoNamespace.Core].cruds` the same way:

```typescript
// src/yourDomain/features.ts
import { queryBuilder } from 'functional-models'
import { FeaturesContext } from '@node-in-layers/core'
import { GeoCoreServicesLayer, GeoNamespace } from '@node-in-layers/geo'
import { YourConfig } from '../types.js'
import { YourServicesLayer, YourFeaturesLayer } from './types.js'

export const create = (
  context: FeaturesContext<YourConfig, YourServicesLayer & GeoCoreServicesLayer, YourFeaturesLayer>
) => {
  const findLocationsByName = async (name: string) => {
    const query = queryBuilder().property('name', name).compile()
    const result = await context.services[GeoNamespace.Core].cruds.locations.search(query)
    return result.instances
  }
  return { findLocationsByName }
}
```

#### 3. Coordinates (Lat/Lon) and formats

All geo models and spatial APIs use **typed coordinates**, not raw numbers. The library exposes **three representations** for a single lat or lon value:

| Format | Type | Description |
|-------|------|--------------|
| **String** | `CoordinateString` | Normalized string, 6 decimal places (e.g. `"35.227086"`). |
| **Protocol** | `CoordinateProtocol` | Signed integer = degrees × 10^6; used for `latInt`/`lonInt` and range queries. |
| **Float** | `CoordinateFloat` | Degrees as a number (e.g. `35.227086`). |

**Creating Lat/Lon:** Use `parseCoord(value, kind)` from `@node-in-layers/geo` (core libs). It accepts a string, a number (degrees), or a protocol integer; validates range (lat -90..90, lon -180..180); and returns a typed `Lat` or `Lon` so you can pass it into any geo function.

```typescript
import { parseCoord, createBoundingBoxFromDegrees, CoordKind } from '@node-in-layers/geo'

// From user input or degrees
const lat = parseCoord(35.227086, CoordKind.Lat)
const lon = parseCoord(-80.843127, CoordKind.Lon)

// Build a bounding box (e.g. for queryBoundingBoxOfGeoModels)
const box = createBoundingBoxFromDegrees(35.0, 36.0, -81.0, -80.0)
```

**Converting between formats:** Use `convertCoordComponent(component, kind, toFormat)` and `convertCoordinate(coord, toFormat)` with `CoordFormat.String`, `CoordFormat.Protocol`, or `CoordFormat.Float`. Geo models store `lat`/`lon` as strings and `latInt`/`lonInt` as protocol; use these libs so types stay consistent.

---

## Domain detail

### Geo core (`@node-in-layers/geo`)

- **Models:** `Countries`, `StateProvinces`, `Cities`, `PostalCodes`, `Locations`.
- **Libs:** `parseCoord(value, kind)`, `convertCoordComponent(component, kind, toFormat)`, `convertCoordinate(coord, toFormat)`, `createBoundingBoxFromDegrees(minLat, maxLat, minLon, maxLon)`.
- **Types:** `Lat`, `Lon`, `CoordComponent`, `CoordinateString`, `CoordinateProtocol`, `CoordinateFloat`, `CoordKind`, `CoordFormat`, `BoundingBox`, `Point`, `Coordinate`, `GeoPolygon`, `GeoModel`, `Country`, `StateProvince`, `City`, `PostalCode`, `Location`.
- **Services:** `queryBoundingBoxOfGeoModels(model, boundingBox)`.

### Measurements (`@node-in-layers/geo/measurements`)

- **Libs:** `distance(value, unit)`, `convertDistance(d, toUnit)`, `createBoundingBox(center, d)`, `getDistanceBetweenHaversine(p1, p2, unit)`, `isPointInBoundingBox(point, box)`, `isPointWithinDistance(center, point, d)`, `boundingBoxFromPolygon(polygon)`, `filterModelsWithinPolygon(instances, polygon)`.
- **Types:** `Distance`, `DistanceUnit`, `DistanceInUnit<U>`, `MeasurementsServices`, `MeasurementsServicesLayer`.
- **Services:** `queryModelsWithinPolygon(model, polygon)`.

---

## MCP Development Server

Node In Layers Geo ships with an MCP server for AI based development. It provides knowledge entries for the AI to have specific examples of how to work with and manipulate the data/features in this system.

### Quick Start

You can setup the server by setting up Cursor (or similar) with this configuration.

```json
{
  "mcpServers": {
    "node-in-layers-geo": {
      "command": "npx",
      "args": ["-y", "@node-in-layers/geo-knowledge-mcp"]
    }
  }
}
```

You can learn more about this here [Knowledge MCP](./knowledge-mcp/README.md)
