import { createWriteStream } from 'node:fs'
import { rename } from 'node:fs/promises'
import type { Readable } from 'node:stream'
import {
  CommonContext,
  FunctionLogger,
  getPrimaryKeyDataType,
} from '@node-in-layers/core'
import {
  DataDescription,
  DatastoreValueType,
  OrmModel,
  OrmModelInstance,
  OrmSearch,
  OrmSearchResult,
  PrimaryKeyType,
  PropertyType,
} from 'functional-models'
import axios from 'axios'
import get from 'lodash/get.js'
import merge from 'lodash/merge.js'
import { asyncReduce } from 'modern-async'
import {
  integerIdFromKey,
  textIdFromKey,
  uuid5FromKey,
} from './core/libs-internal.js'
import { GeoConfig, GeoNamespace } from './types.js'

const HTTP_OK = 200
const PERCENT_MAX = 100

export const getModel = <T extends DataDescription>(
  context: CommonContext<GeoConfig>,
  namespace: GeoNamespace,
  modelName: string
): OrmModel<T> => {
  const getter = get(
    context,
    `models.${namespace}.getModels`
  ) as unknown as () => Record<string, OrmModel<T>>
  if (!getter) {
    throw new Error(`Model ${modelName} not found in namespace ${namespace}`)
  }
  const model = getter()[modelName] as OrmModel<T>
  if (!model) {
    throw new Error(`Model ${modelName} not found in namespace ${namespace}`)
  }
  return model
}

/** Default timeout for file downloads (ms). Large TIGER zips (e.g. PLACE per state) can take many minutes. */
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 1_800_000

/** Yields stream chunks without recursion so large streams (e.g. ZCTA nationwide) do not overflow the stack. */
const streamToChunks = async function* (
  stream: Readable
): AsyncGenerator<Buffer> {
  // eslint-disable-next-line functional/no-loop-statements
  for await (const value of stream) {
    yield Buffer.isBuffer(value) ? value : Buffer.from(value as Uint8Array)
  }
}

export const downloadWithProgress = async (
  url: string,
  destPath: string,
  log: FunctionLogger,
  label?: string,
  options?: Readonly<{ timeoutMs?: number }>
): Promise<void> => {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_DOWNLOAD_TIMEOUT_MS
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: timeoutMs,
    maxRedirects: 5,
    validateStatus: () => true,
  })
  if (res.status !== HTTP_OK) {
    throw new Error(`HTTP ${res.status}: ${url}`)
  }
  const totalNum = parseInt(String(res.headers['content-length'] ?? '0'), 10)
  const stream = res.data as Readable
  const partPath = `${destPath}.part`
  const writer = createWriteStream(partPath)
  await asyncReduce(
    streamToChunks(stream),
    async (state: { received: number; lastLogged: number }, chunk: Buffer) => {
      const ok = writer.write(chunk)
      if (!ok) {
        await new Promise<void>(resolve => {
          writer.once('drain', () => {
            resolve()
          })
        })
      }
      const received = state.received + chunk.length
      const pct =
        totalNum > 0 ? Math.floor((received / totalNum) * PERCENT_MAX) : 0
      const nextLogged =
        pct > state.lastLogged && pct <= PERCENT_MAX ? pct : state.lastLogged
      if (pct > state.lastLogged && pct <= PERCENT_MAX) {
        log.debug(`${label ?? 'Download'} ${pct}%`)
      }
      return { received, lastLogged: nextLogged }
    },
    { received: 0, lastLogged: 0 }
  ).catch(err => {
    writer.destroy(err instanceof Error ? err : new Error(String(err)))
    throw err
  })
  writer.end()
  await new Promise<void>((resolve, reject) => {
    writer.on('finish', () => {
      resolve()
    })
    writer.on('error', reject)
  })
  await rename(partPath, destPath)
  if (label !== undefined && label !== null) {
    log.trace(`${label} 100%`)
  }
}

export const MAX_RESULTS = 100000

/**
 * Deterministic id for a canonical key. Same key always yields same id (write-over / upsert).
 * Uses uuid5 (UniqueId), integerIdFromKey (Integer), or textIdFromKey (Text) per config.
 */
export const getIdForKey = (
  context: CommonContext<GeoConfig>,
  domain: string,
  modelPluralName: string,
  key: string
): PrimaryKeyType => {
  const idType = getPrimaryKeyDataType(context, domain, modelPluralName)
  switch (idType) {
    case PropertyType.UniqueId:
      return uuid5FromKey(key)
    case PropertyType.Integer:
      return integerIdFromKey(key)
    case PropertyType.Text:
      return textIdFromKey(key)
    default: {
      const _exhaustive = idType as never
      throw new Error(`Invalid model id property type: ${String(_exhaustive)}`)
    }
  }
}

/**
 * DatastoreValueType to use in queryBuilder().property() for ID and FK fields.
 * Different databases store integer vs text UUIDs differently; use this so
 * queries match the configured modelIdPropertyType.
 */
export const getDatastoreValueTypeForIdProperty = (
  context: CommonContext<GeoConfig>,
  domain: string,
  modelPluralName: string
): DatastoreValueType =>
  getPrimaryKeyDataType(context, domain, modelPluralName) ===
  PropertyType.Integer
    ? DatastoreValueType.number
    : DatastoreValueType.string

export const keepSearchUntilMaxResultsOrNoPage = async <
  T extends DataDescription,
>(
  model: OrmModel<T>,
  query: OrmSearch,
  maxResults: number = MAX_RESULTS,
  lastResults?: OrmSearchResult<T>,
  instances?: ReadonlyArray<OrmModelInstance<T>>
): Promise<ReadonlyArray<OrmModelInstance<T>>> => {
  if (!lastResults?.page) {
    return Promise.resolve(instances ?? [])
  }
  if (instances && instances.length >= maxResults) {
    return Promise.resolve(instances.slice(0, maxResults))
  }
  const newTake = maxResults - (instances?.length ?? 0)
  if (newTake <= 0) {
    return Promise.resolve(instances ?? [])
  }
  const newQuery = merge({}, query, { take: newTake, page: lastResults.page })
  const results = await model.search<T>(newQuery)
  const newInstances = (instances ?? []).concat(results.instances)
  return keepSearchUntilMaxResultsOrNoPage(
    model,
    newQuery,
    maxResults,
    results,
    newInstances
  )
}
