Parse raw coordinates into branded Geo types and convert between `String`, `Protocol` (`latInt`/`lonInt`), and `Float` formats.

```typescript
import {
  CoordFormat,
  CoordKind,
  convertCoordComponent,
  convertCoordinate,
  isCoordComponentFloat,
  isCoordComponentProtocol,
  isCoordComponentString,
  parseCoordComponent,
  parseLat,
  parseLon,
} from '@node-in-layers/geo'

const latPos = parseLat('35.227086')
const latNeg = parseCoordComponent('-33.868819', CoordKind.Lat)
const lonPos = parseLon('150.644000')
const lonNeg = parseCoordComponent('-122.419416', CoordKind.Lon)

// AI Callout: Protocol ints are sentinel-prefixed 10-digit integers (lat 1_000_000_000..1_180_000_000, lon 1_000_000_000..1_360_000_000) used for latInt/lonInt DB range queries.
const latPosInt = convertCoordComponent(
  latPos,
  CoordKind.Lat,
  CoordFormat.Protocol
) // 1125227086
const latNegInt = convertCoordComponent(
  latNeg,
  CoordKind.Lat,
  CoordFormat.Protocol
) // 1056131181
const lonPosInt = convertCoordComponent(
  lonPos,
  CoordKind.Lon,
  CoordFormat.Protocol
) // 1330644000
const lonNegInt = convertCoordComponent(
  lonNeg,
  CoordKind.Lon,
  CoordFormat.Protocol
) // 1057580584

const coord = { lat: latPos, lon: lonNeg }
const asFloat = convertCoordinate(coord, CoordFormat.Float)
const asString = convertCoordinate(coord, CoordFormat.String)
const asProtocol = convertCoordinate(coord, CoordFormat.Protocol)

const isStr = isCoordComponentString(asString.lat)
const isInt = isCoordComponentProtocol(asProtocol.lat)
const isFlt = isCoordComponentFloat(asFloat.lat)

const shifted = {
  lat: parseLat(asFloat.lat + 0.1),
  lon: parseLon(asFloat.lon - 0.1),
}
```
