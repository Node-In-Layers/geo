Seed and sync global countries and US states, counties, cities, and ZIP codes in hierarchical order from a feature.

```typescript
// src/myDomain/features.ts
import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  isErrorObject,
} from '@node-in-layers/core'
import {
  GeoNamespace,
  PopulateFeaturesLayer,
  PopulateServicesLayer,
} from '@node-in-layers/geo'

export const create = (
  context: FeaturesContext<Config, PopulateServicesLayer, PopulateFeaturesLayer>
) => {
  const populateFeatures = context.features[GeoNamespace.Populate]

  const syncAllGeography = async (
    year: number,
    crossLayerProps?: CrossLayerProps
  ) => {
    // AI Callout: Run top-down so parent entities exist before children reference them. Re-runs are idempotent via deterministic IDs.
    const countriesRes = await populateFeatures.syncCountries(
      {},
      crossLayerProps
    )
    if (isErrorObject(countriesRes)) {
      return countriesRes
    }
    await populateFeatures.syncUsStates({ year }, crossLayerProps)
    await populateFeatures.syncUsCounties({ year }, crossLayerProps)
    await populateFeatures.syncUsCities(
      { year, downloadTimeoutMs: 1_800_000 },
      crossLayerProps
    )

    // AI Callout: syncUsZipcodes resolves state/city via optional CSV -> point-in-polygon -> nearest city within 30 miles; existing PostalCodes only update their Shape.
    const zipResult = await populateFeatures.syncUsZipcodes(
      { year },
      crossLayerProps
    )
    if (isErrorObject(zipResult)) {
      return zipResult
    }
    return { unmatchedZipcodes: zipResult.unmatchedZipcodes }
  }

  return { syncAllGeography }
}
```
