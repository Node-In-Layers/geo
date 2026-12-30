/**
 * Census libs: stateless parsers. A = their format (ShapefileRecord), B = our format (StateProvince, County, City).
 */
import type { PrimaryKeyType } from 'functional-models'
import type {
  City,
  Coordinate,
  County,
  GeoPolygon,
  StateProvince,
} from '../core/types.js'
import { CoordFormat, CoordKind } from '../core/types.js'
import {
  centerOfPolygon,
  convertCoordComponent,
  keyForCity,
  keyForCounty,
  keyForState,
  uuid5FromKey,
} from '../core/libs.js'
import type { ShapefileRecord, ZctaEnrichment } from './types.js'

export type IdForKey = (key: string) => PrimaryKeyType

export type StateRecordParseOptions = Readonly<{
  getStateId?: IdForKey
}>

export type CountyRecordParseOptions = Readonly<{
  getStateId?: IdForKey
  getCountyId?: IdForKey
}>

export type PlaceRecordParseOptions = Readonly<{
  getStateId?: IdForKey
  getCountyId?: IdForKey
  getCityId?: IdForKey
}>

/** Canonical key for a Census TIGER Place (GEOID = 7-digit state FIPS + place FIPS). Census only. */
export const keyForTigerPlace = (placeGEOID: string): string =>
  `tigerplace:${String(placeGEOID).trim()}`

const GEOID_LENGTH = 7
const STATE_FIPS_LENGTH = 2
const PLACE_FIPS_LENGTH = 5

/**
 * Extract 7-digit Census Place GEOID from a TIGER PLACE shapefile record.
 * GEOID = state FIPS (2) + place FIPS (5).
 */
export const getPlaceGEOIDFromRecord = (
  record: ShapefileRecord
): string | undefined => {
  const attributes = record.attributes
  const geoId = attributes.GEOID ?? attributes.geoid

  if (geoId !== undefined && geoId !== null) {
    const trimmed = String(geoId).trim()
    if (trimmed.length >= GEOID_LENGTH) {
      return trimmed.slice(0, GEOID_LENGTH)
    }
    if (trimmed.length > 0) {
      return trimmed.padStart(GEOID_LENGTH, '0')
    }
  }

  const stateFp = attributes.STATEFP ?? attributes.stateCode
  const placeFp = attributes.PLACEFP ?? attributes.PLACE ?? attributes.place

  if (
    stateFp === undefined ||
    stateFp === null ||
    placeFp === undefined ||
    placeFp === null
  ) {
    return undefined
  }

  const stateStr = String(stateFp).trim().padStart(STATE_FIPS_LENGTH, '0')
  const placeStr = String(placeFp).trim().padStart(PLACE_FIPS_LENGTH, '0')

  return (stateStr + placeStr).slice(0, GEOID_LENGTH)
}

/** US Census FIPS state code → 2-letter USPS abbreviation. */
const US_FIPS_TO_STATECODE: Readonly<Record<string, string>> = {
  '01': 'AL',
  '02': 'AK',
  '04': 'AZ',
  '05': 'AR',
  '06': 'CA',
  '08': 'CO',
  '09': 'CT',
  '10': 'DE',
  '11': 'DC',
  '12': 'FL',
  '13': 'GA',
  '15': 'HI',
  '16': 'ID',
  '17': 'IL',
  '18': 'IN',
  '19': 'IA',
  '20': 'KS',
  '21': 'KY',
  '22': 'LA',
  '23': 'ME',
  '24': 'MD',
  '25': 'MA',
  '26': 'MI',
  '27': 'MN',
  '28': 'MS',
  '29': 'MO',
  '30': 'MT',
  '31': 'NE',
  '32': 'NV',
  '33': 'NH',
  '34': 'NJ',
  '35': 'NM',
  '36': 'NY',
  '37': 'NC',
  '38': 'ND',
  '39': 'OH',
  '40': 'OK',
  '41': 'OR',
  '42': 'PA',
  '44': 'RI',
  '45': 'SC',
  '46': 'SD',
  '47': 'TN',
  '48': 'TX',
  '49': 'UT',
  '50': 'VT',
  '51': 'VA',
  '53': 'WA',
  '54': 'WV',
  '55': 'WI',
  '56': 'WY',
  '60': 'AS',
  '66': 'GU',
  '69': 'MP',
  '72': 'PR',
  '78': 'VI',
}

/** Derive lat/lon (and protocol ints) from polygon shape. Throws if shape is missing or invalid. */
const latLonFromShape = (
  shape: GeoPolygon
): {
  lat: StateProvince['lat']
  lon: StateProvince['lon']
  latInt: StateProvince['latInt']
  lonInt: StateProvince['lonInt']
} => {
  const center: Coordinate = centerOfPolygon(shape)

  return {
    lat: convertCoordComponent(
      center.lat,
      CoordKind.Lat,
      CoordFormat.String
    ) as StateProvince['lat'],
    lon: convertCoordComponent(
      center.lon,
      CoordKind.Lon,
      CoordFormat.String
    ) as StateProvince['lon'],
    latInt: convertCoordComponent(
      center.lat,
      CoordKind.Lat,
      CoordFormat.Protocol
    ) as StateProvince['latInt'],
    lonInt: convertCoordComponent(
      center.lon,
      CoordKind.Lon,
      CoordFormat.Protocol
    ) as StateProvince['lonInt'],
  }
}

/** Parse TIGER STATE record → StateProvince. Returns null if attributes unparseable. Throws if shape missing (TIGER must have shape for lat/lon). */
export const parseStateRecord = (
  record: ShapefileRecord,
  iso2: string,
  countryId: PrimaryKeyType,
  options?: StateRecordParseOptions
): StateProvince | null => {
  const attributes = record.attributes
  const code = attributes.STATE ?? attributes.STATEFP ?? attributes.code
  const name = attributes.NAME ?? attributes.name

  if (
    code === undefined ||
    code === null ||
    name === undefined ||
    name === null
  ) {
    return null
  }

  if (
    record.shape === undefined ||
    record.shape === null ||
    record.shape.length === 0
  ) {
    throw new Error(
      `TIGER STATE record missing shape (required for lat/lon): code=${code}, name=${name}`
    )
  }

  const codeStr = String(code).trim()
  const stateCode =
    iso2.toUpperCase() === 'US'
      ? (US_FIPS_TO_STATECODE[codeStr] ?? codeStr)
      : codeStr
  const coords = latLonFromShape(record.shape)
  const getStateId = options?.getStateId ?? uuid5FromKey

  return {
    id: getStateId(keyForState(iso2, codeStr)),
    name: String(name).trim(),
    code: codeStr,
    stateCode,
    countryId,
    ...coords,
  }
}

/** Parse TIGER COUNTY record → County. Returns null if unparseable. */
export const parseCountyRecord = (
  record: ShapefileRecord,
  iso2: string,
  countryId: PrimaryKeyType,
  options?: CountyRecordParseOptions
): County | null => {
  const attributes = record.attributes
  const stateFp = attributes.STATEFP ?? attributes.stateCode
  const countyFp = attributes.COUNTYFP ?? attributes.COUNTY ?? attributes.code
  const name = attributes.NAME ?? attributes.name

  if (
    stateFp === undefined ||
    stateFp === null ||
    countyFp === undefined ||
    countyFp === null ||
    name === undefined ||
    name === null
  ) {
    return null
  }

  const stateCode = String(stateFp).trim()
  const codeStr = String(countyFp).trim()
  const getStateId = options?.getStateId ?? uuid5FromKey
  const getCountyId = options?.getCountyId ?? uuid5FromKey
  const stateProvinceId = getStateId(keyForState(iso2, stateCode))

  if (
    record.shape === undefined ||
    record.shape === null ||
    record.shape.length === 0
  ) {
    throw new Error(
      `TIGER COUNTY record missing shape (required for lat/lon): state=${stateCode}, county=${codeStr}, name=${name}`
    )
  }

  const coords = latLonFromShape(record.shape)

  return {
    id: getCountyId(keyForCounty(iso2, stateCode, codeStr)),
    name: String(name).trim(),
    code: codeStr,
    stateProvinceId,
    countryId,
    ...coords,
  }
}

const _requireShape = (
  shape: GeoPolygon | undefined,
  errorMessage: string
): GeoPolygon => {
  if (shape === undefined || shape === null || shape.length === 0) {
    throw new Error(errorMessage)
  }
  return shape
}

/** Parse TIGER PLACE record → City. Returns null if unparseable. Links countyId when COUNTYFP (or COUNTY) present. */
export const parsePlaceRecord = (
  record: ShapefileRecord,
  iso2: string,
  countryId: PrimaryKeyType,
  options?: PlaceRecordParseOptions
): City | null => {
  const attributes = record.attributes
  const stateFp = attributes.STATEFP ?? attributes.stateCode
  const countyFp = attributes.COUNTYFP ?? attributes.COUNTY
  const name = attributes.NAME ?? attributes.PLACE ?? attributes.name

  if (
    stateFp === undefined ||
    stateFp === null ||
    name === undefined ||
    name === null
  ) {
    return null
  }

  const stateCode = String(stateFp).trim()
  const nameStr = String(name).trim()
  const getStateId = options?.getStateId ?? uuid5FromKey
  const getCountyId = options?.getCountyId ?? uuid5FromKey
  const getCityId = options?.getCityId ?? uuid5FromKey
  const stateProvinceId = getStateId(keyForState(iso2, stateCode))
  const countyId =
    countyFp !== undefined && countyFp !== null
      ? getCountyId(keyForCounty(iso2, stateCode, String(countyFp).trim()))
      : undefined
  const shape = _requireShape(
    record.shape,
    `TIGER PLACE record missing shape (required for lat/lon): state=${stateCode}, name=${nameStr}`
  )
  const coords = latLonFromShape(shape)

  return {
    id: getCityId(keyForCity(iso2, stateCode, nameStr)),
    name: nameStr,
    stateProvinceId,
    countryId,
    ...(countyId !== undefined ? { countyId } : {}),
    ...coords,
  }
}

export const parseZctaRecordForEnrichment = (
  record: ShapefileRecord
): ZctaEnrichment | null => {
  const attributes = record.attributes
  const code =
    attributes.ZCTA5CE20 ??
    attributes.ZCTA5 ??
    attributes.GEOID ??
    attributes.code

  if (code === undefined || code === null) {
    return null
  }

  const codeStr = String(code).trim()

  if (
    record.shape === undefined ||
    record.shape === null ||
    record.shape.length === 0
  ) {
    return null
  }

  const coords = latLonFromShape(record.shape)

  return {
    code: codeStr,
    shape: record.shape,
    ...coords,
  }
}
