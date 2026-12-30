import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import axios from 'axios'
import { Config, CrossLayerProps, ServicesContext } from '@node-in-layers/core'
import { asyncFind } from 'modern-async'
import StreamZip from 'node-stream-zip'
import * as shapefile from 'shapefile'
import { parseLat, parseLon } from '../core/libs.js'
import type { Coordinate } from '../core/types.js'
import { downloadWithProgress } from '../libs-internal.js'
import type { ShapefileRecord, CensusServices } from './types.js'

const TIGER_BASE = 'https://www2.census.gov/geo/tiger/'
const MAX_YEAR_TRIES = 10
const HTTP_OK = 200
/** Timeout for index/folder HTML requests (ms). */
const HTTP_TIMEOUT_MS = 30_000

const HREF_REGEX = /href="(?<href>[^"]+)"/gu

const hrefsFromIndexHtml = (html: string, baseUrl: string): string[] => {
  const base = baseUrl + (baseUrl.endsWith('/') ? '' : '/')
  return Array.from(html.matchAll(HREF_REGEX))
    .map(match => {
      const groups = match.groups ?? {}
      return groups.href ?? ''
    })
    .filter(href => href !== '..' && !href.startsWith('?') && href !== '')
    .map(href => (href.startsWith('http') ? href : new URL(href, base).href))
}

const folderNameMatch = (layer: string, href: string): boolean => {
  const parts = href.replace(/\/$/u, '').split('/')
  const name = parts[parts.length - 1] ?? ''
  if (layer === 'ZCTA') {
    return name.startsWith('ZCTA')
  }
  return name === layer
}

const fetchText = async (url: string): Promise<string> => {
  const res = await axios.get<string>(url, {
    timeout: HTTP_TIMEOUT_MS,
    maxRedirects: 5,
    responseType: 'text',
    validateStatus: () => true,
  })
  if (res.status !== HTTP_OK) {
    throw new Error(`HTTP ${res.status}: ${url}`)
  }
  return res.data
}

const geoJsonToPolygon = (geom: unknown): Coordinate[] | undefined => {
  if (
    geom === null ||
    geom === undefined ||
    typeof geom !== 'object' ||
    !('type' in geom)
  ) {
    return undefined
  }
  const g = geom as { type: string; coordinates?: number[][] | number[][][] }
  if (g.type === 'Polygon' && Array.isArray(g.coordinates?.[0])) {
    const ring = g.coordinates[0]
    return ring.map(c => ({ lat: parseLat(c[1]), lon: parseLon(c[0]) }))
  }
  if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates?.[0]?.[0])) {
    const ring = g.coordinates[0][0]
    return ring.map(c => ({ lat: parseLat(c[1]), lon: parseLon(c[0]) }))
  }
  return undefined
}

const sourceToRecords = (
  source: Awaited<ReturnType<typeof shapefile.open>>
): {
  [Symbol.asyncIterator]: () => AsyncIterator<ShapefileRecord, void, unknown>
} => ({
  [Symbol.asyncIterator]: () => ({
    next: async () => {
      const result = await source.read()
      if (result.done) {
        return { done: true, value: undefined }
      }
      return {
        done: false,
        value: {
          attributes: (result.value.properties ?? {}) as Readonly<
            Record<string, unknown>
          >,
          shape: geoJsonToPolygon(result.value.geometry),
        },
      }
    },
  }),
})

const streamShapefileFromZip = async function* (
  zipPath: string
): AsyncGenerator<ShapefileRecord> {
  const dir = await mkdtemp(join(tmpdir(), 'geo-census-'))
  const zip = new StreamZip.async({ file: zipPath })
  /* eslint-disable-next-line functional/no-try-statements */
  try {
    await zip.extract(null, dir)
    const entries = Object.keys(await zip.entries())
    const shpEntry = entries.find(entry => entry.toLowerCase().endsWith('.shp'))
    if (!shpEntry) {
      throw new Error(`No .shp found in zip: ${zipPath}`)
    }
    const shpPath = join(dir, shpEntry)
    const source = await shapefile.open(shpPath)
    yield* sourceToRecords(source)
    await source.cancel()
  } finally {
    await zip.close()
    await rm(dir, { recursive: true, force: true })
  }
}

export const create = (context: ServicesContext<Config>): CensusServices => {
  const resolveTigerYear = async (
    props: Readonly<{ year?: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<number> => {
    const log = context.log.getInnerLogger('resolveTigerYear', crossLayerProps)
    const start = props?.year ?? new Date().getFullYear()
    const years = Array.from(
      { length: MAX_YEAR_TRIES },
      (_, index) => start - index
    )
    const found = await asyncFind(years, async year => {
      /* eslint-disable-next-line functional/no-try-statements */
      try {
        const url = `${TIGER_BASE}TIGER${year}/`
        log.debug('Checking TIGER year', { url, year })
        const res = await axios.head(url, {
          maxRedirects: 5,
          timeout: 10000,
        })
        log.debug('Tiger query response', { status: res.status })
        return res.status === HTTP_OK
      } catch {
        log.debug('Tiger query error', { year })
        return false
      }
    })
    if (found !== undefined) {
      return found
    }
    throw new Error(
      `No TIGER year found from ${start} (tried ${MAX_YEAR_TRIES} years)`
    )
  }

  const getTigerZipUrl = async (
    props: Readonly<{ layer: string; year: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<string> => {
    const urls = await getTigerZipUrls(props, crossLayerProps)
    if (urls.length === 0) {
      throw new Error(`No .zip in layer ${props.layer} TIGER${props.year}`)
    }
    return urls[0]
  }

  /** All .zip URLs in the layer folder (e.g. PLACE has one zip per state). */
  const getTigerZipUrls = async (
    props: Readonly<{ layer: string; year: number }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<string[]> => {
    const log = context.log.getInnerLogger('getTigerZipUrls', crossLayerProps)
    const yearUrl = `${TIGER_BASE}TIGER${props.year}/`
    log.trace('Fetching TIGER zip URLs', {
      layer: props.layer,
      year: props.year,
    })
    const html = await fetchText(yearUrl)
    const links = hrefsFromIndexHtml(html, yearUrl)
    const folderUrl = links.find(url => folderNameMatch(props.layer, url))
    if (!folderUrl) {
      throw new Error(
        `No folder for layer ${props.layer} in TIGER${props.year}`
      )
    }
    const folderHtml = await fetchText(folderUrl)
    const folderLinks = hrefsFromIndexHtml(folderHtml, folderUrl)
    const zipUrls = folderLinks.filter(url => url.endsWith('.zip'))
    return zipUrls
  }

  const downloadToTemp = async (
    props: Readonly<{
      url: string
      destPath: string
      options?: Readonly<{ label?: string; downloadTimeoutMs?: number }>
    }>,
    crossLayerProps?: CrossLayerProps
  ): Promise<string> => {
    const log = context.log.getInnerLogger('downloadToTemp', crossLayerProps)
    const fullPath = join(tmpdir(), 'geo-census', props.destPath)
    const { mkdir } = await import('node:fs/promises')
    await mkdir(join(tmpdir(), 'geo-census'), { recursive: true })
    const { access } = await import('node:fs/promises')
    /* eslint-disable-next-line functional/no-try-statements */
    try {
      await access(fullPath)
      return fullPath
    } catch {
      // File not in tmp; download. Re-runs skip because destPath is stable (e.g. tl_2024_29_place.zip).
      await downloadWithProgress(
        props.url,
        fullPath,
        log,
        props.options?.label,
        props.options?.downloadTimeoutMs !== undefined &&
          props.options?.downloadTimeoutMs !== null
          ? { timeoutMs: props.options.downloadTimeoutMs }
          : undefined
      )
      return fullPath
    }
  }

  const streamShapefileRecords = async function* (
    props: Readonly<{ zipPath: string }>,
    crossLayerProps?: CrossLayerProps
  ): AsyncGenerator<ShapefileRecord> {
    const log = context.log.getInnerLogger(
      'streamShapefileRecords',
      crossLayerProps
    )
    log.trace('Streaming shapefile records', { zipPath: props.zipPath })
    yield* streamShapefileFromZip(props.zipPath)
  }

  return {
    resolveTigerYear,
    getTigerZipUrl,
    getTigerZipUrls,
    downloadToTemp,
    streamShapefileRecords,
  }
}
