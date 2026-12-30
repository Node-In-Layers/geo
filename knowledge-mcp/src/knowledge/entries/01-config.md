Add `@node-in-layers/geo` domains and domain config slices to `config.base.mts`.

```typescript
// config.base.mts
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
  // ... existing system config
  [CoreNamespace.root]: {
    // ...
    domains: [
      // AI Callout: Load @node-in-layers/data before geo. populate requires geo, measurements, and census. cleanup has no load-order dependency.
      geo,
      measurements,
      census,
      populate,
      cleanup,
    ],
    // AI Callout: Configure PK/FK storage type via CoreNamespace.root.modelIdPropertyType, never under a Geo namespace.
  },
  [GeoNamespace.Populate]: {
    countriesGeoJsonPath: '~/data/countries.geojson',
    zipcodeCsvPath: '~/data/us-zipcodes.csv',
    zipcodeCsvColumnMap: JSON.stringify({
      zip: 'zipcode',
      city: 'city',
      state: 'state',
    }),
  },
  [GeoNamespace.Cleanup]: {
    batchSize: 100,
    // AI Callout: Format entries as "domain.PluralName".
    additionalShapeCleanupModels: ['myDomain.ServiceAreas'],
  },
})
```
