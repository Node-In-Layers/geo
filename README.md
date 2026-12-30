# Node In Layers Geo

![Unit Tests](https://github.com/node-in-layers/geo/actions/workflows/ut.yml/badge.svg?branch=main)
[![Coverage Status](https://coveralls.io/repos/github/Node-In-Layers/geo/badge.svg?branch=main)](https://coveralls.io/repos/github/Node-In-Layers/geo?branch=main)

<img src="./public/nil.png" width="160" height="150" />

A geographical data, spatial querying, and boundary-ingestion library for **Node In Layers** systems. Gives your application persistent geographic models, fast datastore-agnostic spatial queries (without requiring PostGIS or vendor-specific geo extensions), stored boundary polygons, and built-in data population from GeoJSON and US Census Bureau TIGER shapefiles.

```bash
npm install @node-in-layers/geo
```

---

## Why Use `@node-in-layers/geo`?

### Ready-made Geographic Data Models

Drop-in persistent models for `Countries`, `StateProvinces`, `Counties`, `Cities`, `PostalCodes`, `Locations`, and `Shapes` — with automatic CRUDs and database-agnostic primary/foreign key types configured via `@node-in-layers/core`.

### Fast Spatial Queries on Any Database

Encodes latitude and longitude as fixed-width sentinel-prefixed integers (`latInt`, `lonInt`) so any SQL or NoSQL datastore supported by `@node-in-layers/data` can perform efficient bounding-box range queries, including across the anti-meridian (`±180°`).

### Polygon, Radius, and Point-in-Polygon Lookups

Query models inside a bounding box, an arbitrary polygon, or within a distance radius (`Meters`, `Kilometers`, `Miles`, `Feet`), and reverse-lookup which stored boundary `Shapes` contain a coordinate.

### Self-Populating Real-World Geography

Built-in `populate` and `census` domains download, stream, and ingest global country polygons (GeoJSON) and US Census Bureau TIGER boundaries (`STATE`, `COUNTY`, `PLACE`, `ZCTA`) using deterministic IDs so sync jobs are idempotent and resumable.

### Orphan Shape Maintenance

A dedicated `cleanup` domain sweeps unreferenced `Shapes` records in batches across both built-in geo models and your application's own models.

### AI-Ready MCP Server

Ships with `@node-in-layers/geo-knowledge-mcp` so AI coding assistants know the library's models, conventions, and spatial APIs out of the box.

---

## Which Domains Do I Need?

`@node-in-layers/geo` is organized into composable Node In Layers domains. Load only what your system needs (`core` is always required first):

| Domain         | Import                                    | Use When                                                                                                                  |
| -------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `core`         | `geo` from `@node-in-layers/geo`          | Always required. Provides core geo models (`Countries`…`Shapes`), typed coordinate libs, bounding-box & polygon queries.  |
| `measurements` | `measurements` from `@node-in-layers/geo` | Working with distances, unit conversions, Haversine calculations, circles/squares, or radius-based queries.               |
| `census`       | `census` from `@node-in-layers/geo`       | Downloading and streaming US Census Bureau TIGER shapefiles (`STATE`, `COUNTY`, `PLACE`, `ZCTA`) and `TigerPlaces` links. |
| `populate`     | `populate` from `@node-in-layers/geo`     | Running end-to-end sync features to populate countries and US states, counties, cities, and ZIP codes.                    |
| `cleanup`      | `cleanup` from `@node-in-layers/geo`      | Sweeping orphaned `Shapes` records across geo and custom application models.                                              |

---

## Quick Start

### 1. Install

```bash
npm install @node-in-layers/geo
```

### 2. Add Geo domains to your system config

Load `@node-in-layers/data` first, then `geo` (`core`), followed by any optional Geo domains (`measurements`, `census`, `populate`, `cleanup`).

```typescript
// ./config.base.mts
import { ConfigWith, CoreNamespace } from '@node-in-layers/core'
import {
  CleanupDomainConfig,
  GeoNamespace,
  PopulateDomainConfig,
  geo,
  measurements,
  census,
  populate,
  cleanup,
} from '@node-in-layers/geo'

type SystemConfig = ConfigWith<[PopulateDomainConfig, CleanupDomainConfig]>

export default (): SystemConfig => ({
  // ... your existing system config
  [CoreNamespace.root]: {
    // ...
    domains: [
      // Load @node-in-layers/data before geo
      geo, // required first among geo domains
      measurements, // optional: distance & radius queries
      census, // optional: US Census TIGER ingestion
      populate, // optional: high-level country & US data sync (requires census + measurements)
      cleanup, // optional: orphan shape cleanup (load-order independent via getServices)
    ],
  },
  // Optional: only needed when using the populate domain
  [GeoNamespace.Populate]: {
    countriesGeoJsonPath: '~/data/countries.geojson',
    // Optional USPS-style CSV to improve ZIP -> state/city matching
    zipcodeCsvPath: '~/data/us-zipcodes.csv',
    zipcodeCsvColumnMap: JSON.stringify({
      zip: 'zipcode',
      city: 'city',
      state: 'state',
    }),
  },
  // Optional: only needed when using the cleanup domain
  [GeoNamespace.Cleanup]: {
    batchSize: 100,
    // Optional custom models that reference Shapes via `shapeId` (format: "domain.PluralName")
    additionalShapeCleanupModels: ['myDomain.ServiceAreas'],
  },
})
```

### 3. Use Geo in a Service or Feature

Type your layer context with `GeoCoreServicesLayer` (and `MeasurementsServicesLayer` if using distance queries) to access CRUDs and spatial services:

```typescript
// src/myDomain/services.ts
import { ServicesContext, Config } from '@node-in-layers/core'
import {
  GeoCoreServicesLayer,
  MeasurementsServicesLayer,
  GeoNamespace,
  DistanceUnit,
  distance,
  parseLat,
  parseLon,
} from '@node-in-layers/geo'

export const create = (
  context: ServicesContext<
    Config,
    GeoCoreServicesLayer & MeasurementsServicesLayer
  >
) => {
  const findNearbyCities = async (
    lat: number,
    lon: number,
    radiusMiles: number
  ) => {
    const coreServices = context.services[GeoNamespace.Core]
    const measurementsServices = context.services[GeoNamespace.Measurements]

    return measurementsServices.queryModelsFromDistance({
      model: coreServices.cruds.Cities.getModel(),
      center: { lat: parseLat(lat), lon: parseLon(lon) },
      distance: distance(radiusMiles, DistanceUnit.Miles),
      options: { maxResults: 50 },
    })
  }

  return { findNearbyCities }
}
```

---

## Major Capabilities

### 1. Geographic Models & Shapes (`@node-in-layers/geo`)

All core geographic entities extend `GeoModel` (`id`, `lat`, `lon`, `latInt`, `lonInt`, optional `shapeId`, `createdAt`, `updatedAt`) and are exposed on `context.services[GeoNamespace.Core].cruds`:

| Model            | Purpose                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Countries`      | Top-level countries with `name`, `iso2`, `iso3`, centroid coordinates, and optional `shapeId`.                                                                    |
| `StateProvinces` | Subdivisions of a country (`name`, `code` e.g. FIPS, `stateCode` e.g. `TN`, `countryId`, `shapeId`).                                                              |
| `Counties`       | Subdivisions of a state/province (`name`, `code`, `stateProvinceId`, `countryId`, `shapeId`).                                                                     |
| `Cities`         | Places within a state/province (`name`, `stateProvinceId`, `countryId`, optional `countyId`, `shapeId`).                                                          |
| `PostalCodes`    | Postal / ZIP codes (`code`, `cityId`, `stateProvinceId`, `countryId`, `shapeId`).                                                                                 |
| `Locations`      | Named locations with FKs (`postalCodeId`, `cityId`, `stateProvinceId`, `countryId`, `countyId`), denormalized names, `shapeId`, and `metadata`.                   |
| `Shapes`         | Stored boundary polygons (`geoJson`, `crossesAntimeridian`, and precomputed bounding-box protocol ints `latTopInt`, `latBottomInt`, `lonLeftInt`, `lonRightInt`). |

When the `census` domain is loaded, it also registers `TigerPlaces` (`context.services[GeoNamespace.Census].cruds.TigerPlaces`), linking 7-digit US Census Place GEOIDs (`placeGEOID`) to `Cities` (`cityId`).

#### Working with `Shapes`

Use `createShape` to persist a GeoJSON ring (`[lon, lat][]`) — bounding-box protocol integers and anti-meridian flags are computed automatically. Use `findShapesWithCoordinateInside` to find every stored polygon containing a point:

```typescript
const coreServices = context.services[GeoNamespace.Core]

const shape = await coreServices.createShape({
  geoJson: [
    [-81.0, 35.0],
    [-80.0, 35.0],
    [-80.0, 36.0],
    [-81.0, 36.0],
  ],
})

const matchingShapes = await coreServices.findShapesWithCoordinateInside({
  coordinate: { lat: parseLat(35.5), lon: parseLon(-80.5) },
})
```

---

### 2. Typed Coordinates & Protocol Integers

All models and spatial functions use branded coordinate types rather than raw unvalidated numbers. Each latitude or longitude can exist in three representations:

| Format       | Type                 | Description                                                                                                                                                     |
| ------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **String**   | `CoordinateString`   | Normalized string with 6 decimal places (`~0.11 m` precision), e.g. `"35.227086"`. Used for `lat`/`lon` storage.                                                |
| **Protocol** | `CoordinateProtocol` | Sentinel-prefixed 10-digit integer (`lat`: `1_000_000_000..1_180_000_000`, `lon`: `1_000_000_000..1_360_000_000`). Used for `latInt`/`lonInt` DB range queries. |
| **Float**    | `CoordinateFloat`    | Degrees as a number (`lat`: `-90..90`, `lon`: `-180..180`). Used for trigonometric / geometric calculations.                                                    |

#### Why Protocol Integers?

Encoding `(latDeg + 90) * 10^6 + 1_000_000_000` (and `(lonDeg + 180) * 10^6 + 1_000_000_000`) turns signed floating-point coordinates into strictly positive, fixed-width integers. Any database can index and run fast `<`, `>`, and `BETWEEN` range queries on `latInt` and `lonInt` without floating-point quirks or geospatial plugins.

#### Parsing & Converting

```typescript
import {
  parseLat,
  parseLon,
  parseCoordComponent,
  convertCoordComponent,
  convertCoordinate,
  CoordKind,
  CoordFormat,
} from '@node-in-layers/geo'

const lat = parseLat(35.227086)
const lon = parseLon(-80.843127)

// Convert to protocol integers for DB storage/queries
const latInt = convertCoordComponent(lat, CoordKind.Lat, CoordFormat.Protocol)
const lonInt = convertCoordComponent(lon, CoordKind.Lon, CoordFormat.Protocol)

// Or convert an entire coordinate at once
const asFloat = convertCoordinate({ lat, lon }, CoordFormat.Float)
const asString = convertCoordinate({ lat, lon }, CoordFormat.String)
```

---

### 3. Spatial Queries & Measurements

#### Core Spatial Services (`context.services[GeoNamespace.Core]`)

```typescript
import { GeoNamespace, parseLat, parseLon } from '@node-in-layers/geo'

const coreServices = context.services[GeoNamespace.Core]
const Cities = coreServices.cruds.Cities.getModel()

// Fetch all models inside a 4-corner BoundingBox (handles ±180° anti-meridian splits & pagination)
const citiesInBox = await coreServices.queryBoundingBoxOfGeoModels({
  model: Cities,
  boundingBox,
  options: { maxResults: 100 },
})

// Query candidates from the polygon's bounding box, then filter with ray-casting point-in-polygon
const citiesInPolygon = await coreServices.queryModelsWithinPolygon({
  model: Cities,
  polygon,
  options: { maxResults: 100 },
})

// Persist a GeoJSON ring as a Shape with precomputed bounding-box protocol ints
const shape = await coreServices.createShape({
  geoJson: [
    [-81.0, 35.0],
    [-80.0, 35.0],
    [-80.0, 36.0],
    [-81.0, 36.0],
  ],
})

// Narrow candidate Shapes by indexed bounding-box ints, then confirm exact point-in-polygon containment
const containingShapes = await coreServices.findShapesWithCoordinateInside({
  coordinate: { lat: parseLat(35.5), lon: parseLon(-80.5) },
})
```

#### Measurements Services & Libs (`@node-in-layers/geo/measurements`)

```typescript
import {
  DistanceUnit,
  GeoNamespace,
  convertDistance,
  createBoundingBoxSquare,
  createCirclePolygon,
  distance,
  getDistanceBetweenHaversine,
  isPointWithinDistance,
  parseLat,
  parseLon,
} from '@node-in-layers/geo'

const charlotte = { lat: parseLat(35.227086), lon: parseLon(-80.843127) }
const raleigh = { lat: parseLat(35.77959), lon: parseLon(-78.638179) }

// Create a validated typed distance (Meters, Kilometers, Miles, or Feet)
const radius = distance(25, DistanceUnit.Miles)

// Convert a Distance between units
const radiusKm = convertDistance(radius, DistanceUnit.Kilometers)

// Calculate great-circle distance (Haversine) as a branded numeric value in the requested unit
const miles = getDistanceBetweenHaversine(
  charlotte,
  raleigh,
  DistanceUnit.Miles
)

// Exact Haversine check whether a point falls within a Distance of center
const isNearby = isPointWithinDistance(charlotte, raleigh, radius)

// Build a bounding box or 360-vertex circle polygon around a center + radius
const box = createBoundingBoxSquare(charlotte, radius)
const circle = createCirclePolygon(charlotte, radius)

// Query models within a radius (approximates a geodesic circle and delegates to queryModelsWithinPolygon)
const nearbyCities = await context.services[
  GeoNamespace.Measurements
].queryModelsFromDistance({
  model: context.services[GeoNamespace.Core].cruds.Cities.getModel(),
  center: charlotte,
  distance: radius,
  options: { maxResults: 50 },
})
```

#### Core Geometry & GeoJSON Libs

```typescript
import {
  boundingBoxFromPolygon,
  centerOfPolygon,
  createBoundingBox,
  createShapeFromGeoJsonCoordinates,
  filterModelsWithinPolygon,
  geoJsonGeometryToShape,
  geoJsonRingToPolygon,
  geoJsonToPolygon,
  isBoundingBoxCrossingAntiMeridian,
  isPointInBoundingBox,
  isPointInPolygon,
  parseLat,
  parseLon,
  polygonToGeoJson,
} from '@node-in-layers/geo'

const point = { lat: parseLat(35.5), lon: parseLon(-80.5) }
const ring = [
  [-81.0, 35.0],
  [-80.0, 35.0],
  [-80.0, 36.0],
  [-81.0, 36.0],
] as const

// Convert between GeoJSON [lon, lat][] coordinates and typed GeoPolygon vertices
const polygon = geoJsonToPolygon(ring)
const geoJson = polygonToGeoJson(polygon)

// Convert a GeoJSON ring (dropping duplicate closing vertex) or Polygon/MultiPolygon geometry
const ringPolygon = geoJsonRingToPolygon([...ring, ring[0]])
const geomPolygon = geoJsonGeometryToShape({
  type: 'Polygon',
  coordinates: [[...ring, ring[0]]],
})

// Compute a Shape payload (geoJson, crossesAntimeridian, latTopInt/latBottomInt/lonLeftInt/lonRightInt)
const shapeData = createShapeFromGeoJsonCoordinates(ring)

// Construct a 4-corner BoundingBox or derive one (and its center) from a polygon
const manualBox = createBoundingBox({
  topLeft: { lat: parseLat(36), lon: parseLon(-81) },
  topRight: { lat: parseLat(36), lon: parseLon(-80) },
  bottomLeft: { lat: parseLat(35), lon: parseLon(-81) },
  bottomRight: { lat: parseLat(35), lon: parseLon(-80) },
})
const polyBox = boundingBoxFromPolygon(polygon)
const center = centerOfPolygon(polygon)
const crossesDateLine = isBoundingBoxCrossingAntiMeridian(polyBox)

// Test points and filter model arrays against bounding boxes or polygons
const inBox = isPointInBoundingBox(point, polyBox)
const inPoly = isPointInPolygon(point, polygon)
const matchingModels = filterModelsWithinPolygon(cityModels, polygon)
```

---

### 4. Populating Geographic Data (`populate` & `census`)

The `populate` and `census` domains work together to seed and keep your database up to date with real-world boundaries and hierarchy. All sync features return a Node In Layers `Response<T>` (`XOR<T, ErrorObject>`) and use deterministic IDs (`keyForCountry`, `keyForState`, `keyForCounty`, `keyForCity`, `keyForPostalCode`, `keyForTigerPlace`) so re-runs safely update existing records instead of creating duplicates.

#### Recommended Sync Order

Run the `populate` features in hierarchical order so parent records exist before children reference them:

```typescript
import { isErrorObject, loadSystem } from '@node-in-layers/core'
import { GeoNamespace } from '@node-in-layers/geo'

const system = await loadSystem({ environment: 'dev' })
const populateFeatures = system.features[GeoNamespace.Populate]

// 1. Global countries from countriesGeoJsonPath
await populateFeatures.syncCountries()

// 2. US States, Counties, and Cities from Census TIGER shapefiles
await populateFeatures.syncUsStates({ year: 2024 })
await populateFeatures.syncUsCounties({ year: 2024 })
await populateFeatures.syncUsCities({
  year: 2024,
  downloadTimeoutMs: 1_800_000,
})

// 3. US ZIP codes from Census TIGER ZCTA (+ optional USPS CSV + shape/distance fallback)
const zipResult = await populateFeatures.syncUsZipcodes({ year: 2024 })
if (isErrorObject(zipResult)) {
  throw new Error(zipResult.error.message)
}
console.info('Unmatched ZIP codes:', zipResult.unmatchedZipcodes)
```

#### How `syncUsZipcodes` Resolves Each ZIP Code

`syncUsZipcodes` streams the US Census TIGER `ZCTA` shapefile (downloaded and cached in `os.tmpdir()/geo-census` so reruns skip re-downloading). If a `PostalCode` record already exists, it updates only its `Shape` so interrupted runs resume cleanly. For new ZIP codes, state and city assignment runs in three fallback stages:

##### 1. Optional CSV Lookup

When `zipcodeCsvPath` and `zipcodeCsvColumnMap` are configured, matches the ZIP code directly to its state and city name.

##### 2. Point-in-Polygon Lookup

Finds stored `StateProvinces` and `Cities` shapes containing the ZCTA centroid.

##### 3. Nearest-City Fallback

Searches cities within 30 miles in the same state and picks the closest by Haversine distance.

#### Direct `census` Domain Features (`system.features[GeoNamespace.Census]`)

```typescript
import { GeoNamespace } from '@node-in-layers/geo'

const censusFeatures = system.features[GeoNamespace.Census]

// Ingest TIGER STATE shapefile into StateProvinces + Shapes
await censusFeatures.populateStates({ year: 2024 })

// Ingest TIGER COUNTY shapefile into Counties + Shapes
await censusFeatures.populateCounties({ year: 2024 })

// Ingest per-state TIGER PLACE shapefiles into Cities, Shapes, and TigerPlaces
await censusFeatures.populateCities({
  year: 2024,
  downloadTimeoutMs: 1_800_000,
})

// Enrich existing PostalCodes records with TIGER ZCTA shapes and centroids
await censusFeatures.addShapesToZipCodes({ year: 2024 })
```

---

### 5. Cleaning Up Unreferenced Shapes (`cleanup`)

Because multiple domains and custom app models can reference `Shapes` via `shapeId`, deleting or replacing entities can leave orphaned shape records behind. The `cleanup` domain scans `Shapes` in batches and bulk-deletes any shape not referenced by `Countries`, `StateProvinces`, `Counties`, `Cities`, `PostalCodes`, `Locations`, or any models listed in `additionalShapeCleanupModels`:

```typescript
import { isErrorObject } from '@node-in-layers/core'
import { GeoNamespace } from '@node-in-layers/geo'

const result = await system.features[GeoNamespace.Cleanup].cleanUpShapes()
if (isErrorObject(result)) {
  throw new Error(result.error.message)
}
```

> **Note:** `cleanup` resolves model CRUDs at runtime via `context.services.getServices()`, so it has no load-order dependency on other domains in `[CoreNamespace.root].domains`.

---

## MCP Development Server

Node In Layers Geo ships with an MCP server for AI-assisted development. It provides knowledge entries with concrete examples of how to configure, model, and query geographic data in a Node In Layers system.

### Quick Start

Add the server to Cursor (or another MCP-compatible client):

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

Learn more in [Knowledge MCP](./knowledge-mcp/README.md).
