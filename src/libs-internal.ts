import { CommonContext } from '@node-in-layers/core'
import {
  DataDescription,
  ForeignKeyProperty,
  IntegerProperty,
  MaybeFunction,
  ModelType,
  OrmModel,
  OrmModelInstance,
  OrmSearch,
  OrmSearchResult,
  PrimaryKeyUuidProperty,
  PropertyConfig,
  PropertyType,
  TextProperty,
} from 'functional-models'
import merge from 'lodash/merge'
import { ForeignKeyDataType, GeoConfig, GeoNamespace } from './types.js'

export const MAX_RESULTS = 100000

const _getModelIdPropertyType = (
  context: CommonContext<GeoConfig>
): PropertyType.Integer | PropertyType.Text | PropertyType.UniqueId =>
  context.config[GeoNamespace.Core]?.modelIdPropertyType ??
  PropertyType.UniqueId

export const getModelIdProperty = (context: CommonContext<GeoConfig>) => {
  const dataType = _getModelIdPropertyType(context)
  switch (dataType) {
    case PropertyType.Integer:
      return IntegerProperty
    case PropertyType.Text:
      return TextProperty
    case PropertyType.UniqueId:
      return PrimaryKeyUuidProperty
    default: {
      const _exhaustive = dataType as never
      throw new Error(`Invalid model id property type: ${String(_exhaustive)}`)
    }
  }
}

const _getForeignKeyDataType = (
  context: CommonContext<GeoConfig>
): ForeignKeyDataType => {
  const dataType = _getModelIdPropertyType(context)
  switch (dataType) {
    case PropertyType.Integer:
      return ForeignKeyDataType.Integer
    case PropertyType.Text:
      return ForeignKeyDataType.String
    case PropertyType.UniqueId:
      return ForeignKeyDataType.Uuid
    default: {
      const _exhaustive = dataType as never
      throw new Error(`Invalid model id property type: ${String(_exhaustive)}`)
    }
  }
}

export const getForeignKeyProperty = <T extends DataDescription>(
  context: CommonContext<GeoConfig>,
  model: MaybeFunction<ModelType<T>>,
  config?: PropertyConfig<any>
) => {
  const dataType = _getForeignKeyDataType(context)
  return ForeignKeyProperty(model, {
    ...(config ?? {}),
    dataType,
  })
}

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
  if (instances) {
    if (instances.length >= maxResults) {
      return Promise.resolve(instances.slice(0, maxResults))
    }
  }
  const newTake = maxResults - (instances?.length ?? 0)
  if (newTake <= 0) {
    return Promise.resolve(instances ?? [])
  }
  const newQuery = merge({}, query, { take: newTake })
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
