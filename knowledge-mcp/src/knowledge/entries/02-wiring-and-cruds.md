Query core Geo models with `cruds` inside a service.

```typescript
// src/myDomain/services.ts
import { queryBuilder } from 'functional-models'
import { Config, CrossLayerProps, ServicesContext } from '@node-in-layers/core'
import { GeoCoreServicesLayer, GeoNamespace } from '@node-in-layers/geo'

export const create = (
  context: ServicesContext<Config, GeoCoreServicesLayer>
) => {
  const coreServices = context.services[GeoNamespace.Core]

  const findLocationsByName = async (
    name: string,
    crossLayerProps?: CrossLayerProps
  ) => {
    const q = queryBuilder().property('name', name).compile()
    const res = await coreServices.cruds.Locations.search(q, crossLayerProps)
    return res.instances
  }

  return { findLocationsByName }
}
```
