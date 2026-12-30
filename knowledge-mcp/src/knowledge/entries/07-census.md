Ingest US Census TIGER shapefiles directly or stream and parse TIGER zip archives from a feature.

```typescript
// src/myDomain/features.ts
import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  isErrorObject,
} from '@node-in-layers/core'
import {
  CensusFeaturesLayer,
  CensusServicesLayer,
  GeoNamespace,
  census,
} from '@node-in-layers/geo'

export const create = (
  context: FeaturesContext<Config, CensusServicesLayer, CensusFeaturesLayer>
) => {
  const censusServices = context.services[GeoNamespace.Census]
  const censusFeatures = context.features[GeoNamespace.Census]

  const ingestUsCensusData = async (
    year: number,
    crossLayerProps?: CrossLayerProps
  ) => {
    const statesRes = await censusFeatures.populateStates(
      { year },
      crossLayerProps
    )
    if (isErrorObject(statesRes)) {
      return statesRes
    }
    await censusFeatures.populateCounties({ year }, crossLayerProps)
    await censusFeatures.populateCities(
      { year, downloadTimeoutMs: 1_800_000 },
      crossLayerProps
    )
    return censusFeatures.addShapesToZipCodes({ year }, crossLayerProps)
  }

  const streamZctaRecords = async (
    requestedYear?: number,
    crossLayerProps?: CrossLayerProps
  ) => {
    const year = await censusServices.resolveTigerYear(
      { year: requestedYear },
      crossLayerProps
    )
    const zctaUrl = await censusServices.getTigerZipUrl(
      { layer: 'ZCTA', year },
      crossLayerProps
    )
    const zipPath = await censusServices.downloadToTemp(
      {
        url: zctaUrl,
        destPath: '/tmp/geo-census/zcta.zip',
        options: { label: 'ZCTA', downloadTimeoutMs: 1_800_000 },
      },
      crossLayerProps
    )
    const records = await Array.fromAsync(
      censusServices.streamShapefileRecords({ zipPath }, crossLayerProps)
    )
    return records
      .map(record => census.libs.parseZctaRecordForEnrichment(record))
      .filter(enrichment => enrichment !== null)
  }

  return { ingestUsCensusData, streamZctaRecords }
}
```
