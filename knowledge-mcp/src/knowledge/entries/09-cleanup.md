Sweep unreferenced `Shapes` records from a feature using `GeoNamespace.Cleanup`.

```typescript
// src/myDomain/features.ts
import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  isErrorObject,
} from '@node-in-layers/core'
import {
  CleanupFeaturesLayer,
  CleanupServicesLayer,
  GeoNamespace,
} from '@node-in-layers/geo'

export const create = (
  context: FeaturesContext<Config, CleanupServicesLayer, CleanupFeaturesLayer>
) => {
  const cleanupFeatures = context.features[GeoNamespace.Cleanup]

  const sweepOrphanShapes = async (crossLayerProps?: CrossLayerProps) => {
    const result = await cleanupFeatures.cleanUpShapes(crossLayerProps)
    if (isErrorObject(result)) {
      return result
    }
    return undefined
  }

  return { sweepOrphanShapes }
}
```
