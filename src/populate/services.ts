import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { ConfigWith, ServicesContext } from '@node-in-layers/core'
import type {
  GeoCoreServicesLayer,
  GeoJsonFeatureCollection,
} from '../core/types.js'
import { GeoNamespace } from '../types.js'
import type {
  PopulateDomainConfig,
  PopulateServices,
  ZipcodeCsvColumnMap,
  ZipcodeCsvLookup,
  ZipcodeCsvRow,
} from './types.js'

const TILDE_EXPANSION_REGEX = /^~(?=\/|$)/u
const NON_DIGIT_REGEX = /\D/gu
const LINE_SPLIT_REGEX = /\r?\n/gu
const ZIP_LENGTH = 5

const toAbsolutePath = (pathSpec: string): string =>
  resolve(pathSpec.replace(TILDE_EXPANSION_REGEX, homedir()))

const CSV_FIELD_REGEX =
  /(?<field>"(?<quoted>[^"]*)"|(?<unquoted>[^,]*))(?<separator>,|$)/gu

const parseCsvLine = (line: string): string[] =>
  Array.from(line.matchAll(CSV_FIELD_REGEX), match => {
    const groups = match.groups ?? {}
    const value = (groups.quoted ?? groups.unquoted ?? '').trim()
    return value
  })

const normalizeZip = (value: string): string => {
  const digitsOnly = String(value).trim().replace(NON_DIGIT_REGEX, '')
  if (digitsOnly.length >= ZIP_LENGTH) {
    return digitsOnly.slice(0, ZIP_LENGTH)
  }
  return digitsOnly.padStart(ZIP_LENGTH, '0')
}

export const create = (
  context: ServicesContext<
    ConfigWith<[PopulateDomainConfig]>,
    GeoCoreServicesLayer
  >
): PopulateServices => {
  const readCountriesGeoJson = async (): Promise<GeoJsonFeatureCollection> => {
    const countriesGeoJsonPath =
      context.config[GeoNamespace.Populate]?.countriesGeoJsonPath
    if (!countriesGeoJsonPath) {
      throw new Error('Populate config requires countriesGeoJsonPath')
    }
    const absolutePath = toAbsolutePath(countriesGeoJsonPath)
    const raw = await readFile(absolutePath, 'utf-8')
    const collection = JSON.parse(raw) as GeoJsonFeatureCollection
    if (
      collection.type !== 'FeatureCollection' ||
      !Array.isArray(collection.features)
    ) {
      throw new Error(
        'Invalid GeoJSON: expected FeatureCollection with features array'
      )
    }
    return collection
  }

  const readZipcodeCsv = async (): Promise<ZipcodeCsvLookup> => {
    const populateConfig = context.config[GeoNamespace.Populate]
    const csvPath = populateConfig?.zipcodeCsvPath
    const columnMapJson = populateConfig?.zipcodeCsvColumnMap

    if (!csvPath || !columnMapJson) {
      return null
    }

    const columnMap = JSON.parse(columnMapJson) as ZipcodeCsvColumnMap

    if (!columnMap.zip || !columnMap.city || !columnMap.state) {
      throw new Error(
        'Populate zipcodeCsvColumnMap must define zip, city, and state keys'
      )
    }

    const absolutePath = toAbsolutePath(csvPath)
    const raw = await readFile(absolutePath, 'utf-8')
    const lines = raw
      .split(LINE_SPLIT_REGEX)
      .filter(line => line.trim().length > 0)

    if (lines.length < 2) {
      return new Map() as ZipcodeCsvLookup
    }

    const headerLine = lines[0]!
    const headers = parseCsvLine(headerLine)
    const zipIdx = headers.indexOf(columnMap.zip)
    const cityIdx = headers.indexOf(columnMap.city)
    const stateIdx = headers.indexOf(columnMap.state)

    if (zipIdx < 0 || cityIdx < 0 || stateIdx < 0) {
      throw new Error(
        `Zipcode CSV missing required columns (expected "${columnMap.zip}", "${columnMap.city}", "${columnMap.state}"). Headers: ${headerLine}`
      )
    }

    const records = lines
      .slice(1)
      .reduce<Record<string, ZipcodeCsvRow[]>>((acc, currentLine) => {
        const row = parseCsvLine(currentLine)
        const zip = normalizeZip(row[zipIdx] ?? '')
        const cityName = String(row[cityIdx] ?? '').trim()
        const stateCode = String(row[stateIdx] ?? '').trim()

        if (!zip) {
          return acc
        }

        const entry: ZipcodeCsvRow = { stateCode, cityName }
        const existing = acc[zip] ?? []

        return {
          ...acc,
          [zip]: [...existing, entry],
        }
      }, {})

    const lookup = new Map(
      Object.entries(records).map(
        ([zip, rows]) => [zip, rows] as readonly [string, ZipcodeCsvRow[]]
      )
    )

    return lookup as ZipcodeCsvLookup
  }

  return { readCountriesGeoJson, readZipcodeCsv }
}
