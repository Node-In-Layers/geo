import merge from 'lodash/merge.js'
import type {
  DatastoreValueType,
  OrmModel,
  OrmModelInstance,
  PrimaryKeyType,
} from 'functional-models'
import { multipleOrQuery, queryBuilder } from 'functional-models'
import {
  Config,
  CrossLayerProps,
  FeaturesContext,
  Response,
  createErrorObject,
  isErrorObject,
} from '@node-in-layers/core'
import { asyncMap, asyncReduce } from 'modern-async'
import { GeoNamespace } from '../types.js'
import type {
  City,
  Coordinate,
  StateProvince,
  GeoCoreServicesLayer,
  GeoPolygon,
  PostalCode,
  Shape,
} from '../core/types.js'
import {
  keyForCountry,
  keyForPostalCode,
  convertCoordComponent,
  parseCoordComponent,
  polygonToGeoJson,
  createShapeFromGeoJsonCoordinates,
  centerOfPolygon,
} from '../core/libs.js'
import { CoordKind, CoordFormat } from '../core/types.js'
import {
  getDatastoreValueTypeForIdProperty,
  getIdForKey,
} from '../libs-internal.js'
import {
  distance as makeDistance,
  createCirclePolygon,
  getDistanceBetweenHaversine,
} from '../measurements/libs.js'
import { DistanceMeters, DistanceUnit } from '../measurements/types.js'
import type {
  CensusFeaturesLayer,
  CensusServicesLayer,
  ShapefileRecord,
} from '../census/types.js'
import { parseZctaRecordForEnrichment } from '../census/libs.js'
import { countryFromBoundaryFeature } from './libs.js'
import type {
  PopulateFeatures,
  PopulateFeaturesLayer,
  PopulateServicesLayer,
  SyncUsCitiesProps,
  SyncUsTigerProps,
  SyncUsZipcodesResult,
  ZipcodeCsvLookup,
} from './types.js'

const CLOSEST_CITY_DISTANCE = 30
/** Bounding box of the 50-mile circle can contain many cities; fetch enough that after circle+state filter we still have candidates. */
const MAX_FALLBACK_CITIES_IN_BOX = 3000
const MAX_US_STATES_TAKE = 100
const MAX_CITIES_IN_STATE_TAKE = 2000
const ZIP_CODE_LENGTH = 5
const NON_DIGIT_REGEX = /\D/gu

/** Normalize for city name match (trim, uppercase). */
const normalizeCityName = (s: string): string => String(s).trim().toUpperCase()

/** Normalize ZCTA/zip to 5-digit for CSV lookup. */
const toZip5 = (code: string): string => {
  const s = String(code).trim().replace(NON_DIGIT_REGEX, '')
  return s.length >= ZIP_CODE_LENGTH
    ? s.slice(0, ZIP_CODE_LENGTH)
    : s.padStart(ZIP_CODE_LENGTH, '0')
}

type PopulateContext = FeaturesContext<
  Config,
  PopulateServicesLayer & GeoCoreServicesLayer & CensusServicesLayer,
  PopulateFeaturesLayer & CensusFeaturesLayer
>

const ensureShape = async (
  context: PopulateContext,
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
      await Shapes.update(
        existingShapeId,
        merge(shapePayload, { id: existingShapeId })
      )
      return existingShapeId
    }
  }
  const created = await core.createShape({ geoJson })
  return created.getPrimaryKey()
}

const buildStateCodeToIdMap = async (
  context: PopulateContext,
  usId: PrimaryKeyType,
  countryIdType: DatastoreValueType
): Promise<ReadonlyMap<string, PrimaryKeyType>> => {
  const stateCruds = context.services[GeoNamespace.Core].cruds.StateProvinces
  const stateQuery = queryBuilder()
    .property('countryId', usId, { type: countryIdType })
    .take(MAX_US_STATES_TAKE)
    .compile()
  const stateResult = await stateCruds.search(stateQuery)
  return asyncReduce(
    stateResult.instances,
    async (acc: Map<string, PrimaryKeyType>, s) => {
      const obj = await s.toObj<StateProvince>()
      const pk = s.getPrimaryKey() as PrimaryKeyType
      const sc = String(obj.stateCode ?? '')
        .trim()
        .toUpperCase()
      const fips = String(obj.code ?? '').trim()
      const next = new Map(acc)
      if (sc) {
        next.set(sc, pk)
      }
      if (fips && !next.has(fips)) {
        next.set(fips, pk)
      }
      return next
    },
    new Map<string, PrimaryKeyType>()
  )
}

const findCityFromCsv = async (
  context: PopulateContext,
  zipLookup: ZipcodeCsvLookup,
  stateCodeToId: ReadonlyMap<string, PrimaryKeyType>,
  stateIdType: DatastoreValueType,
  zctaCode: string
): Promise<OrmModelInstance<City> | undefined> => {
  if (!zipLookup) {
    return undefined
  }
  const rows = zipLookup.get(toZip5(zctaCode))
  if (!rows?.length) {
    return undefined
  }
  const cityCruds = context.services[GeoNamespace.Core].cruds.Cities
  const matched = await asyncReduce(
    rows,
    async (
      found: OrmModelInstance<City> | undefined,
      row
    ): Promise<OrmModelInstance<City> | undefined> => {
      if (found) {
        return found
      }
      const stateProvinceId = stateCodeToId.get(
        row.stateCode.trim().toUpperCase()
      )
      if (!stateProvinceId) {
        return undefined
      }
      const cityQuery = queryBuilder()
        .property('stateProvinceId', stateProvinceId, { type: stateIdType })
        .take(MAX_CITIES_IN_STATE_TAKE)
        .compile()
      const cityResult = await cityCruds.search(cityQuery)
      const wanted = normalizeCityName(row.cityName)
      return cityResult.instances.find(
        c => normalizeCityName(c.get.name()) === wanted
      )
    },
    undefined
  )
  return matched
}

const resolveStateProvinceId = async (
  context: PopulateContext,
  zipLookup: ZipcodeCsvLookup,
  stateCodeToId: ReadonlyMap<string, PrimaryKeyType>,
  usId: PrimaryKeyType,
  countryIdType: DatastoreValueType,
  shapeIdType: DatastoreValueType,
  zctaCode: string,
  shapesContainingCentroid: ReadonlyArray<Shape>
): Promise<PrimaryKeyType | undefined> => {
  if (zipLookup) {
    const csvRows = zipLookup.get(toZip5(zctaCode))
    const firstStateCode = csvRows?.[0]?.stateCode?.trim().toUpperCase()
    const fromCsv = firstStateCode
      ? stateCodeToId.get(firstStateCode)
      : undefined
    if (fromCsv !== undefined) {
      return fromCsv
    }
  }

  if (shapesContainingCentroid.length === 0) {
    return undefined
  }

  const stateCruds = context.services[GeoNamespace.Core].cruds.StateProvinces
  const shapeIds = shapesContainingCentroid.map(s => s.id)
  const stateSearch = queryBuilder()
    .property('countryId', usId, { type: countryIdType })
    .and()
    .complex(qb => multipleOrQuery(qb, 'shapeId', shapeIds, shapeIdType))
    .compile()
  const stateSearchResult = await stateCruds.search(stateSearch)
  return stateSearchResult.instances[0]?.getPrimaryKey() as
    | PrimaryKeyType
    | undefined
}

const findClosestCityFallback = async (
  context: PopulateContext,
  cityModel: OrmModel<City>,
  center: Coordinate,
  stateProvinceId: PrimaryKeyType,
  crossLayerProps?: CrossLayerProps
): Promise<OrmModelInstance<City> | undefined> => {
  const core = context.services[GeoNamespace.Core]
  const circle = createCirclePolygon(
    center,
    makeDistance(CLOSEST_CITY_DISTANCE, DistanceUnit.Miles)
  )
  const fallbackCandidates = await core.queryModelsWithinPolygon<City>(
    {
      model: cityModel,
      polygon: circle,
      options: { maxResults: MAX_FALLBACK_CITIES_IN_BOX },
    },
    crossLayerProps
  )
  // Restrict fallback to same state; compare as string so ObjectId/string mismatch doesn't drop matches.
  const stateIdStr = String(stateProvinceId)
  const fallbackInState = fallbackCandidates.filter(
    c => String(c.get.stateProvinceId()) === stateIdStr
  )
  if (fallbackInState.length === 0) {
    return undefined
  }
  const distanceFromCenter = (city: OrmModelInstance<City>) =>
    getDistanceBetweenHaversine(
      center,
      {
        lat: parseCoordComponent(city.get.lat(), CoordKind.Lat),
        lon: parseCoordComponent(city.get.lon(), CoordKind.Lon),
      },
      DistanceUnit.Meters
    )
  type ClosestCity = Readonly<{
    distance: DistanceMeters | undefined
    city: OrmModelInstance<City> | undefined
  }>
  const best = fallbackInState.reduce<ClosestCity>(
    (acc, city) => {
      const distance = distanceFromCenter(city)
      if (acc.distance === undefined || distance < acc.distance) {
        return { distance, city }
      }
      return acc
    },
    { distance: undefined, city: undefined }
  )
  return best.city
}

const resolveCityByShapeOrDistance = async (
  context: PopulateContext,
  cityModel: OrmModel<City>,
  center: Coordinate,
  stateProvinceId: PrimaryKeyType,
  stateIdType: DatastoreValueType,
  shapeIdType: DatastoreValueType,
  shapesContainingCentroid: ReadonlyArray<Shape>,
  crossLayerProps?: CrossLayerProps
): Promise<OrmModelInstance<City> | undefined> => {
  const cruds = context.services[GeoNamespace.Core].cruds
  const cityFromPointInPolygon =
    shapesContainingCentroid.length > 0
      ? await (async () => {
          const shapeIds = shapesContainingCentroid.map(s => s.id)
          const citySearch = queryBuilder()
            .property('stateProvinceId', stateProvinceId, { type: stateIdType })
            .and()
            .complex(qb =>
              multipleOrQuery(qb, 'shapeId', shapeIds, shapeIdType)
            )
            .compile()
          const cityCandidates = await cruds.Cities.search(citySearch)
          return cityCandidates.instances[0]
        })()
      : undefined

  if (cityFromPointInPolygon) {
    return cityFromPointInPolygon
  }

  return findClosestCityFallback(
    context,
    cityModel,
    center,
    stateProvinceId,
    crossLayerProps
  )
}

export const create = (context: PopulateContext): PopulateFeatures => {
  const syncCountries = async (
    _props?: object,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('syncCountries', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const collection =
          await context.services[GeoNamespace.Populate].readCountriesGeoJson(
            crossLayerProps
          )
        const core = context.services[GeoNamespace.Core]
        const cruds = core.cruds.Countries

        await asyncMap(collection.features, async feature => {
          const c = countryFromBoundaryFeature(feature)
          if (!c) {
            return
          }
          const id = getIdForKey(
            context,
            GeoNamespace.Core,
            'Countries',
            keyForCountry(c.iso2)
          )
          const existing = await cruds.retrieve(id)
          const existingShapeId =
            existing !== undefined && existing !== null
              ? existing.get.shapeId()
              : undefined
          const center = centerOfPolygon(c.shape)
          const lat = convertCoordComponent(
            center.lat,
            CoordKind.Lat,
            CoordFormat.String
          )
          const lon = convertCoordComponent(
            center.lon,
            CoordKind.Lon,
            CoordFormat.String
          )
          const latInt = convertCoordComponent(
            center.lat,
            CoordKind.Lat,
            CoordFormat.Protocol
          )
          const lonInt = convertCoordComponent(
            center.lon,
            CoordKind.Lon,
            CoordFormat.Protocol
          )
          const shapeId = await ensureShape(context, c.shape, existingShapeId)
          const payload = {
            id,
            name: c.name,
            iso2: c.iso2,
            iso3: c.iso3,
            lat,
            lon,
            latInt,
            lonInt,
            shapeId,
          }
          if (existing !== undefined && existing !== null) {
            await cruds.update(id, payload)
          } else {
            await cruds.create(payload)
          }
        })
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'POPULATE_SYNC_COUNTRIES_ERROR',
          'Error syncing countries from GeoJSON',
          error
        )
        log.error('Error syncing countries from GeoJSON', errorObject)
        return errorObject
      })
  }

  const syncUsStates = async (
    props?: SyncUsTigerProps,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('syncUsStates', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const res = await context.features[GeoNamespace.Census].populateStates(
          props ?? {},
          crossLayerProps
        )
        if (isErrorObject(res)) {
          return res
        }
        return undefined
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'POPULATE_SYNC_US_STATES_ERROR',
          'Error syncing US states from Census TIGER',
          error
        )
        log.error('Error syncing US states from Census TIGER', errorObject)
        return errorObject
      })
  }

  const syncUsCounties = async (
    props?: SyncUsTigerProps,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('syncUsCounties', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const res = await context.features[
          GeoNamespace.Census
        ].populateCounties(props ?? {}, crossLayerProps)
        if (isErrorObject(res)) {
          return res
        }
        return undefined
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'POPULATE_SYNC_US_COUNTIES_ERROR',
          'Error syncing US counties from Census TIGER',
          error
        )
        log.error('Error syncing US counties from Census TIGER', errorObject)
        return errorObject
      })
  }

  const syncUsCities = async (
    props?: SyncUsCitiesProps,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<void>> => {
    const log = context.log.getInnerLogger('syncUsCities', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const res = await context.features[GeoNamespace.Census].populateCities(
          props ?? {},
          crossLayerProps
        )
        if (isErrorObject(res)) {
          return res
        }
        return undefined
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'POPULATE_SYNC_US_CITIES_ERROR',
          'Error syncing US cities from Census TIGER places',
          error
        )
        log.error(
          'Error syncing US cities from Census TIGER places',
          errorObject
        )
        return errorObject
      })
  }

  /**
   * Zipcode sync: TIGER ZCTA as source of record; optional USPS CSV improves state/city assignment.
   * - Stream TIGER ZCTA shapefile, derive centroid + shape for each ZCTA.
   * - For each ZCTA, resolve state/city in order:
   *   1) If zipcodeCsvPath + zipcodeCsvColumnMap configured: look up zip in CSV, then city name match in that state.
   *   2) Else or if no match: shape-based lookup (centroid → state/city by point-in-polygon, then fallback: cities within distance, closest by Haversine).
   * - Create/update PostalCodes for matched ZCTAs; return unmatched zipcodes (no city found).
   */
  const syncUsZipcodes = async (
    props?: SyncUsTigerProps,
    crossLayerProps?: CrossLayerProps
  ): Promise<Response<SyncUsZipcodesResult>> => {
    const log = context.log.getInnerLogger('syncUsZipcodes', crossLayerProps)
    return Promise.resolve()
      .then(async () => {
        const core = context.services[GeoNamespace.Core]
        const censusServices = context.services[GeoNamespace.Census]
        const cruds = core.cruds

        const countryIdType = getDatastoreValueTypeForIdProperty(
          context,
          GeoNamespace.Core,
          'Countries'
        )
        const stateIdType = getDatastoreValueTypeForIdProperty(
          context,
          GeoNamespace.Core,
          'StateProvinces'
        )
        const shapeIdType = getDatastoreValueTypeForIdProperty(
          context,
          GeoNamespace.Core,
          'Shapes'
        )

        // Look up US country.
        const usQuery = queryBuilder().property('iso2', 'US').compile()
        const usResult = await cruds.Countries.search(usQuery)
        const usCountry = usResult.instances[0]
        if (!usCountry) {
          throw new Error('US country not found; run syncCountries first')
        }
        const usId = usCountry.getPrimaryKey() as PrimaryKeyType

        // Optional: load USPS-style CSV for zip→state/city. If present, we try CSV + city name match before shape lookup.
        const populateServices = context.services[GeoNamespace.Populate]
        const zipLookup = await populateServices.readZipcodeCsv(crossLayerProps)
        const stateCodeToId = zipLookup
          ? await buildStateCodeToIdMap(context, usId, countryIdType)
          : new Map<string, PrimaryKeyType>()

        // Resolve TIGER ZCTA zip path.
        const year = await censusServices.resolveTigerYear(
          { year: props?.year },
          crossLayerProps
        )
        const zctaUrl = await censusServices.getTigerZipUrl(
          { layer: 'ZCTA', year },
          crossLayerProps
        )
        const zipPath = await censusServices.downloadToTemp(
          {
            url: zctaUrl,
            destPath: `tiger-zcta-${year}.zip`,
            options: { label: 'TIGER ZCTA' },
          },
          crossLayerProps
        )

        const postalCruds = cruds.PostalCodes
        const cityModel = cruds.Cities.getModel() as OrmModel<City>

        const unmatchedZipcodes = await asyncReduce(
          censusServices.streamShapefileRecords({ zipPath }, crossLayerProps),
          async (
            missedZips: ReadonlyArray<string>,
            record: ShapefileRecord
          ) => {
            const enrichment = parseZctaRecordForEnrichment(record)
            if (enrichment === null) {
              return missedZips
            }

            const id = getIdForKey(
              context,
              GeoNamespace.Core,
              'PostalCodes',
              keyForPostalCode('US', enrichment.code)
            )
            const existing = await postalCruds.retrieve(id)
            // If this zipcode already exists, only update its shape (allows resuming and picking up where we left off).
            if (existing !== undefined && existing !== null) {
              const existingShapeId = existing.get.shapeId()
              const shapeId = await ensureShape(
                context,
                enrichment.shape,
                existingShapeId
              )
              const existingObj = await existing.toObj<PostalCode>()
              await postalCruds.update(id, merge(existingObj, { shapeId }))
              return missedZips
            }

            const center: Coordinate = {
              lat: parseCoordComponent(enrichment.lat, CoordKind.Lat),
              lon: parseCoordComponent(enrichment.lon, CoordKind.Lon),
            }

            const cityFromCsv = await findCityFromCsv(
              context,
              zipLookup,
              stateCodeToId,
              stateIdType,
              enrichment.code
            )

            const cityInstance =
              cityFromCsv ??
              (await (async () => {
                const shapesContainingCentroid =
                  await core.findShapesWithCoordinateInside(
                    { coordinate: center },
                    crossLayerProps
                  )
                const stateProvinceId = await resolveStateProvinceId(
                  context,
                  zipLookup,
                  stateCodeToId,
                  usId,
                  countryIdType,
                  shapeIdType,
                  enrichment.code,
                  shapesContainingCentroid
                )
                if (stateProvinceId === undefined) {
                  log.warn('No state province found for ZCTA', {
                    code: enrichment.code,
                    center,
                  })
                  return undefined
                }
                return resolveCityByShapeOrDistance(
                  context,
                  cityModel,
                  center,
                  stateProvinceId,
                  stateIdType,
                  shapeIdType,
                  shapesContainingCentroid,
                  crossLayerProps
                )
              })())

            if (!cityInstance) {
              log.warn('No city found for ZCTA', {
                code: enrichment.code,
                center,
              })
              return missedZips.concat([enrichment.code])
            }

            const shapeId = await ensureShape(
              context,
              enrichment.shape,
              undefined
            )

            const payload = {
              id,
              code: enrichment.code,
              cityId: cityInstance.getPrimaryKey() as PrimaryKeyType,
              stateProvinceId: cityInstance.get.stateProvinceId(),
              countryId: usId,
              lat: enrichment.lat,
              lon: enrichment.lon,
              latInt: enrichment.latInt,
              lonInt: enrichment.lonInt,
              shapeId,
            }

            await postalCruds.create(payload)
            return missedZips
          },
          [] as ReadonlyArray<string>
        )

        const result: SyncUsZipcodesResult = {
          unmatchedZipcodes: unmatchedZipcodes.length,
        }

        if (unmatchedZipcodes.length > 0) {
          log.warn('Zipcodes that could not be matched (no city found)', {
            count: unmatchedZipcodes.length,
          })
        }

        return result
      })
      .catch(error => {
        const errorObject = createErrorObject(
          'POPULATE_SYNC_US_ZIPCODES_ERROR',
          'Error syncing US zipcodes from TIGER ZCTA + City shapes',
          error
        )
        log.error(
          'Error syncing US zipcodes from TIGER ZCTA + City shapes',
          errorObject
        )
        return errorObject
      })
  }

  return {
    syncCountries,
    syncUsStates,
    syncUsCounties,
    syncUsCities,
    syncUsZipcodes,
  }
}
