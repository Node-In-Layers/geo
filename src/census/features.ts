import type {
  OrmSearchResult,
  PrimaryKeyType,
  OrmModel,
} from 'functional-models'
import { queryBuilder } from 'functional-models'
import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  Response,
  createErrorObject,
} from '@node-in-layers/core'
import { asyncReduce } from 'modern-async'
import { GeoNamespace } from '../types.js'
import type {
  GeoCoreServicesLayer,
  GeoPolygon,
  StateProvince,
  PostalCode,
} from '../core/types.js'
import {
  createShapeFromGeoJsonCoordinates,
  polygonToGeoJson,
} from '../core/libs.js'
import {
  getDatastoreValueTypeForIdProperty,
  getIdForKey,
  keepSearchUntilMaxResultsOrNoPage,
  MAX_RESULTS,
} from '../libs-internal.js'
import {
  CensusServicesLayer,
  CensusFeaturesLayer,
  CensusFeatures,
  ShapefileRecord,
} from './types.js'
import {
  getPlaceGEOIDFromRecord,
  keyForTigerPlace,
  parseStateRecord,
  parseCountyRecord,
  parsePlaceRecord,
  parseZctaRecordForEnrichment,
} from './libs.js'

type CensusContext = FeaturesContext<
  Config,
  CensusServicesLayer & GeoCoreServicesLayer,
  CensusFeaturesLayer
>

/** Ensure shape exists: if existingShapeId is passed and that shape exists, update it; otherwise create. Returns shape id. */
const ensureShape = async (
  context: CensusContext,
  polygon: GeoPolygon,
  existingShapeId?: PrimaryKeyType
): Promise<PrimaryKeyType> => {
  const core = context.services[GeoNamespace.Core]
  const geoJson = polygonToGeoJson(polygon)
  const Shapes = core.cruds.Shapes
  if (existingShapeId !== undefined && existingShapeId !== null) {
    const existing = await Shapes.retrieve(existingShapeId)
    if (existing !== undefined && existing !== null) {
      const shapePayload = createShapeFromGeoJsonCoordinates(geoJson)
      await Shapes.update(existingShapeId, {
        ...shapePayload,
        id: existingShapeId,
      })
      return existingShapeId
    }
  }
  const result = await core.createShape({ geoJson })
  return result.getPrimaryKey()
}

const getUsCountryId = async (
  context: CensusContext
): Promise<PrimaryKeyType> => {
  const q = queryBuilder().property('iso2', 'US').compile()
  const result =
    await context.services[GeoNamespace.Core].cruds.Countries.search(q)
  const first = result.instances[0]
  if (!first) {
    throw new Error('US country not found; run syncCountries first')
  }
  return first.getPrimaryKey()
}

/** Map FIPS state code (e.g. 01, 47) → state id. For TIGER STATEFP lookups. */
const getUsStateFipsToIdMap = async (
  context: CensusContext
): Promise<Map<string, PrimaryKeyType>> => {
  const usId = await getUsCountryId(context)
  const cruds = context.services[GeoNamespace.Core].cruds.StateProvinces
  const model = cruds.getModel() as OrmModel<StateProvince>
  const countryIdType = getDatastoreValueTypeForIdProperty(
    context,
    GeoNamespace.Core,
    'Countries'
  )
  const q = queryBuilder()
    .property('countryId', usId, { type: countryIdType })
    .compile()
  const first = (await model.search(q)) as OrmSearchResult<StateProvince>
  const all = await keepSearchUntilMaxResultsOrNoPage<StateProvince>(
    model,
    q,
    MAX_RESULTS,
    first,
    first.instances
  )
  return asyncReduce(
    all,
    async (map, inst) => {
      const obj = await inst.toObj<StateProvince>()
      return new Map(map).set(obj.code, inst.getPrimaryKey() as PrimaryKeyType)
    },
    new Map<string, PrimaryKeyType>()
  )
}

const getUsPostalCodeToIdsMap = async (
  context: CensusContext
): Promise<Map<string, ReadonlyArray<PrimaryKeyType>>> => {
  const usId = await getUsCountryId(context)
  const cruds = context.services[GeoNamespace.Core].cruds.PostalCodes
  const model = cruds.getModel()
  const countryIdType = getDatastoreValueTypeForIdProperty(
    context,
    GeoNamespace.Core,
    'Countries'
  )
  const q = queryBuilder()
    .property('countryId', usId, { type: countryIdType })
    .compile()
  const first = (await model.search(q)) as OrmSearchResult<PostalCode>
  const all = await keepSearchUntilMaxResultsOrNoPage<PostalCode>(
    model,
    q,
    MAX_RESULTS,
    first,
    first.instances
  )
  return asyncReduce(
    all,
    async (map, inst) => {
      const code = inst.get.code()
      const id = inst.getPrimaryKey() as PrimaryKeyType
      const existing = map.get(code) ?? []
      return new Map(map).set(code, existing.concat([id]))
    },
    new Map<string, ReadonlyArray<PrimaryKeyType>>()
  )
}

export const create = (context: CensusContext): CensusFeatures => {
  const getStateId = (key: string) =>
    getIdForKey(context, GeoNamespace.Core, 'StateProvinces', key)
  const getCountyId = (key: string) =>
    getIdForKey(context, GeoNamespace.Core, 'Counties', key)
  const getCityId = (key: string) =>
    getIdForKey(context, GeoNamespace.Core, 'Cities', key)
  const getTigerPlaceId = (key: string) =>
    getIdForKey(context, GeoNamespace.Census, 'TigerPlaces', key)

  const populateStates = async (
    props?: Readonly<{ year?: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('populateStates', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const usId = await getUsCountryId(context)
        const year = await context.services[
          GeoNamespace.Census
        ].resolveTigerYear({ year: props?.year }, crossLayerProps)
        const url = await context.services[GeoNamespace.Census].getTigerZipUrl(
          { layer: 'STATE', year },
          crossLayerProps
        )
        const zipPath = await context.services[
          GeoNamespace.Census
        ].downloadToTemp(
          {
            url,
            destPath: `tiger-state-${year}.zip`,
            options: { label: 'TIGER STATE' },
          },
          crossLayerProps
        )
        const cruds = context.services[GeoNamespace.Core].cruds.StateProvinces
        await asyncReduce(
          context.services[GeoNamespace.Census].streamShapefileRecords(
            { zipPath },
            crossLayerProps
          ),
          async (_acc: undefined, record: ShapefileRecord) => {
            const parsed = parseStateRecord(record, 'US', usId, { getStateId })
            if (parsed === null || !record.shape?.length) {
              return undefined
            }
            const existing = await cruds.retrieve(parsed.id)
            const existingShapeId =
              existing !== undefined && existing !== null
                ? existing.get.shapeId()
                : undefined
            const shapeId = await ensureShape(
              context,
              record.shape,
              existingShapeId
            )
            const payload = { ...parsed, shapeId }
            if (existing !== undefined && existing !== null) {
              await cruds.update(parsed.id, payload)
            } else {
              await cruds.create(payload)
            }
            return undefined
          },
          undefined
        )
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'CENSUS_POPULATE_STATES_ERROR',
          'Error populating US states from Census TIGER',
          error
        )
        log.error('Error populating US states from Census TIGER', errorObject)
        return errorObject
      })
  }

  const populateCounties = async (
    props?: Readonly<{ year?: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('populateCounties', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const usId = await getUsCountryId(context)
        const stateFipsToId = await getUsStateFipsToIdMap(context)
        const year = await context.services[
          GeoNamespace.Census
        ].resolveTigerYear({ year: props?.year }, crossLayerProps)
        const url = await context.services[GeoNamespace.Census].getTigerZipUrl(
          { layer: 'COUNTY', year },
          crossLayerProps
        )
        const zipPath = await context.services[
          GeoNamespace.Census
        ].downloadToTemp(
          {
            url,
            destPath: `tiger-county-${year}.zip`,
            options: { label: 'TIGER COUNTY' },
          },
          crossLayerProps
        )
        const cruds = context.services[GeoNamespace.Core].cruds.Counties
        await asyncReduce(
          context.services[GeoNamespace.Census].streamShapefileRecords(
            { zipPath },
            crossLayerProps
          ),
          async (_acc: undefined, record: ShapefileRecord) => {
            const stateFips = String(
              record.attributes.STATEFP ?? record.attributes.stateCode ?? ''
            ).trim()
            if (!stateFipsToId.has(stateFips)) {
              return undefined
            }
            const parsed = parseCountyRecord(record, 'US', usId, {
              getStateId,
              getCountyId,
            })
            if (!parsed || !record.shape?.length) {
              return undefined
            }
            const existing = await cruds.retrieve(parsed.id)
            const existingShapeId =
              existing !== undefined && existing !== null
                ? existing.get.shapeId()
                : undefined
            const shapeId = await ensureShape(
              context,
              record.shape,
              existingShapeId
            )
            const payload = { ...parsed, shapeId }
            if (existing !== undefined && existing !== null) {
              await cruds.update(parsed.id, payload)
            } else {
              await cruds.create(payload)
            }
            return undefined
          },
          undefined
        )
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'CENSUS_POPULATE_COUNTIES_ERROR',
          'Error populating US counties from Census TIGER',
          error
        )
        log.error('Error populating US counties from Census TIGER', errorObject)
        return errorObject
      })
  }

  const populateCities = async (
    props?: Readonly<{ year?: number; downloadTimeoutMs?: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('populateCities', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const usId = await getUsCountryId(context)
        const stateFipsToId = await getUsStateFipsToIdMap(context)
        const year = await context.services[
          GeoNamespace.Census
        ].resolveTigerYear({ year: props?.year }, crossLayerProps)
        const urls = await context.services[
          GeoNamespace.Census
        ].getTigerZipUrls({ layer: 'PLACE', year }, crossLayerProps)
        const cruds = context.services[GeoNamespace.Core].cruds.Cities
        const tigerPlaceCruds =
          context.services[GeoNamespace.Census].cruds.TigerPlaces

        await asyncReduce(
          urls.map((url, index) => ({ url, index })),
          async (_urlAcc: undefined, { url, index }) => {
            const parts = url.split('/')
            const destPath =
              parts[parts.length - 1] || `tiger-place-${year}-${index}.zip`
            const zipPath = await context.services[
              GeoNamespace.Census
            ].downloadToTemp(
              {
                url,
                destPath,
                options: {
                  label: `TIGER PLACE ${index + 1}/${urls.length}`,
                  ...(props?.downloadTimeoutMs !== undefined && {
                    downloadTimeoutMs: props.downloadTimeoutMs,
                  }),
                },
              },
              crossLayerProps
            )
            await asyncReduce(
              context.services[GeoNamespace.Census].streamShapefileRecords(
                { zipPath },
                crossLayerProps
              ),
              async (_recAcc: undefined, record: ShapefileRecord) => {
                const stateFips = String(
                  record.attributes.STATEFP ?? record.attributes.stateCode ?? ''
                ).trim()
                if (!stateFipsToId.has(stateFips)) {
                  return undefined
                }
                const parsed = parsePlaceRecord(record, 'US', usId, {
                  getStateId,
                  getCountyId,
                  getCityId,
                })
                if (!parsed || !record.shape?.length) {
                  return undefined
                }
                const existing = await cruds.retrieve(parsed.id)
                const existingShapeId =
                  existing !== undefined && existing !== null
                    ? existing.get.shapeId()
                    : undefined
                const shapeId = await ensureShape(
                  context,
                  record.shape,
                  existingShapeId
                )
                const payload = { ...parsed, shapeId }
                if (existing !== undefined && existing !== null) {
                  await cruds.update(parsed.id, payload)
                } else {
                  await cruds.create(payload)
                }
                const placeGEOID = getPlaceGEOIDFromRecord(record)
                if (placeGEOID) {
                  const tigerPlaceId = getTigerPlaceId(
                    keyForTigerPlace(placeGEOID)
                  )
                  const existingTp =
                    await tigerPlaceCruds.retrieve(tigerPlaceId)
                  if (existingTp) {
                    await tigerPlaceCruds.update(tigerPlaceId, {
                      id: tigerPlaceId,
                      cityId: parsed.id,
                      placeGEOID,
                    })
                  } else {
                    await tigerPlaceCruds.create({
                      id: tigerPlaceId,
                      cityId: parsed.id,
                      placeGEOID,
                    })
                  }
                }
                return undefined
              },
              undefined
            )
            return undefined
          },
          undefined
        )
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'CENSUS_POPULATE_CITIES_ERROR',
          'Error populating US cities from Census TIGER places',
          error
        )
        log.error(
          'Error populating US cities from Census TIGER places',
          errorObject
        )
        return errorObject
      })
  }

  const addShapesToZipCodes = async (
    props?: Readonly<{ year?: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger(
      'addShapesToZipCodes',
      crossLayerProps
    )
    return Promise.resolve()
      .then(async () => {
        const codeToIds = await getUsPostalCodeToIdsMap(context)
        const year = await context.services[
          GeoNamespace.Census
        ].resolveTigerYear({ year: props?.year }, crossLayerProps)
        const url = await context.services[GeoNamespace.Census].getTigerZipUrl(
          { layer: 'ZCTA', year },
          crossLayerProps
        )
        const zipPath = await context.services[
          GeoNamespace.Census
        ].downloadToTemp(
          {
            url,
            destPath: `tiger-zcta-${year}.zip`,
            options: { label: 'TIGER ZCTA' },
          },
          crossLayerProps
        )
        const cruds = context.services[GeoNamespace.Core].cruds.PostalCodes
        await asyncReduce(
          context.services[GeoNamespace.Census].streamShapefileRecords(
            { zipPath },
            crossLayerProps
          ),
          async (_acc: undefined, record: ShapefileRecord) => {
            const enrichment = parseZctaRecordForEnrichment(record)
            if (enrichment === null) {
              return undefined
            }
            const ids = codeToIds.get(enrichment.code) ?? []
            const firstExisting =
              ids.length > 0 ? await cruds.retrieve(ids[0]) : undefined
            const existingShapeId =
              firstExisting !== undefined && firstExisting !== null
                ? firstExisting.get.shapeId()
                : undefined
            const shapeId = await ensureShape(
              context,
              enrichment.shape,
              existingShapeId
            )
            const updatePayload = {
              shapeId,
              lat: enrichment.lat,
              lon: enrichment.lon,
              latInt: enrichment.latInt,
              lonInt: enrichment.lonInt,
            }
            await asyncReduce(
              ids,
              async (_idAcc: undefined, id: PrimaryKeyType) => {
                const existing = await cruds.retrieve(id)
                if (existing !== undefined && existing !== null) {
                  const existingObj = await existing.toObj<PostalCode>()
                  await cruds.update(id, { ...existingObj, ...updatePayload })
                }
                return undefined
              },
              undefined
            )
            return undefined
          },
          undefined
        )
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'CENSUS_ADD_SHAPES_TO_ZIPCODES_ERROR',
          'Error adding Census TIGER ZCTA shapes to zip codes',
          error
        )
        log.error(
          'Error adding Census TIGER ZCTA shapes to zip codes',
          errorObject
        )
        return errorObject
      })
  }

  return {
    populateStates,
    populateCounties,
    populateCities,
    addShapesToZipCodes,
  }
}
