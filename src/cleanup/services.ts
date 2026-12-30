import {
  ConfigWith,
  CrossLayerProps,
  ServicesContext,
} from '@node-in-layers/core'
import { multipleOrQuery, queryBuilder } from 'functional-models'
import type {
  OrmSearch,
  OrmSearchResult,
  PrimaryKeyType,
} from 'functional-models'
import { asyncMap, asyncReduce } from 'modern-async'
import { getDatastoreValueTypeForIdProperty } from '../libs-internal.js'
import type { GeoCoreServicesLayer, Shape } from '../core/types.js'
import { GeoNamespace } from '../types.js'
import type { CleanupDomainConfig, CleanupServices } from './types.js'

const DEFAULT_BATCH_SIZE = 100

type ShapeReference = Readonly<{
  shapeId?: unknown
}>

type ShapeReferenceCruds = Readonly<{
  search: (
    ormSearch: OrmSearch,
    crossLayerProps?: CrossLayerProps
  ) => Promise<
    Readonly<{
      instances: ReadonlyArray<
        Readonly<{
          toObj: () => Promise<ShapeReference>
        }>
      >
    }>
  >
}>

type DomainServicesWithCruds = Readonly<{
  cruds?: Readonly<Record<string, ShapeReferenceCruds>>
}>

const resolveAdditionalModelCruds = (
  context: ServicesContext<ConfigWith<[CleanupDomainConfig]>>,
  spec: string
): ShapeReferenceCruds => {
  const dotIdx = spec.lastIndexOf('.')
  if (dotIdx <= 0 || dotIdx === spec.length - 1) {
    throw new Error(
      `Invalid additionalShapeCleanupModels entry "${spec}". Expected "domain.PluralName".`
    )
  }
  const domain = spec.slice(0, dotIdx)
  const pluralName = spec.slice(dotIdx + 1)
  const domainServices =
    context.services.getServices<DomainServicesWithCruds>(domain)
  const modelCruds = domainServices?.cruds?.[pluralName]
  if (!modelCruds) {
    throw new Error(
      `Model CRUDs "${pluralName}" not found in domain "${domain}" for shape cleanup.`
    )
  }
  return modelCruds
}

export const create = (
  context: ServicesContext<ConfigWith<[CleanupDomainConfig]>>
): CleanupServices => {
  const cleanUpShapes = async (
    crossLayerProps?: CrossLayerProps
  ): Promise<void> => {
    const log = context.log.getInnerLogger('cleanUpShapes', crossLayerProps)
    const coreServices = context.services.getServices<
      GeoCoreServicesLayer[GeoNamespace.Core]
    >(GeoNamespace.Core)
    if (!coreServices?.cruds) {
      throw new Error(
        `Core geo services CRUDs not found for domain "${GeoNamespace.Core}".`
      )
    }
    const {
      Shapes,
      Countries,
      StateProvinces,
      Counties,
      Cities,
      PostalCodes,
      Locations,
    } = coreServices.cruds
    const additionalShapeCleanupModels =
      context.config[GeoNamespace.Cleanup]?.additionalShapeCleanupModels ?? []
    const entityCruds: ReadonlyArray<ShapeReferenceCruds> = [
      ...additionalShapeCleanupModels.map(spec =>
        resolveAdditionalModelCruds(context, spec)
      ),
      Countries,
      StateProvinces,
      Counties,
      Cities,
      PostalCodes,
      Locations,
    ]

    const idValueType = getDatastoreValueTypeForIdProperty(
      context,
      GeoNamespace.Core,
      'Shapes'
    )
    const batchSize =
      context.config[GeoNamespace.Cleanup]?.batchSize ?? DEFAULT_BATCH_SIZE

    const processPage = async (
      page?: OrmSearchResult<Shape>['page']
    ): Promise<void> => {
      const result = await Shapes.search(
        queryBuilder().take(batchSize).pagination(page).compile(),
        crossLayerProps
      )
      const batchIds = result.instances.map(
        inst => inst.getPrimaryKey() as PrimaryKeyType
      )
      if (batchIds.length === 0) {
        return
      }
      const referencedIds = await asyncReduce(
        entityCruds,
        async (acc: ReadonlySet<PrimaryKeyType>, cruds) => {
          const q = multipleOrQuery(
            queryBuilder(),
            'shapeId',
            batchIds,
            idValueType
          ).compile()
          const searchResult = await cruds.search(q, crossLayerProps)
          const objs = await asyncMap(searchResult.instances, inst =>
            inst.toObj()
          )
          const foundShapeIds = objs
            .map(obj => obj.shapeId)
            .filter(
              (shapeId): shapeId is PrimaryKeyType =>
                typeof shapeId === 'string' || typeof shapeId === 'number'
            )
          return new Set([...acc, ...foundShapeIds])
        },
        new Set<PrimaryKeyType>()
      )
      const toDelete = batchIds.filter(id => !referencedIds.has(id))
      if (toDelete.length > 0) {
        log.trace('Deleting unreferenced shapes', { count: toDelete.length })
        await Shapes.bulkDelete(toDelete, crossLayerProps)
      }
      if (result.page !== undefined && result.page !== null) {
        await processPage(result.page)
      }
    }

    await processPage(undefined)
  }

  return { cleanUpShapes }
}
