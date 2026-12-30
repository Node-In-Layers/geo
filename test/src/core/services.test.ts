import { assert } from 'chai'
import { DataNamespace } from '@node-in-layers/data'
import {
  Domain,
  Config,
  CoreNamespace,
  loadSystem,
  LogFormat,
  LogLevelNames,
} from '@node-in-layers/core'
import { asyncMap } from 'modern-async'
import {
  CoordFormat,
  CoordKind,
  convertCoordComponent,
  createBoundingBox,
  parseCoordComponent,
  GeoNamespace,
  convertCoordinate,
} from '../../../src/index.js'

const setup = async () => {
  const coreModule = (await import(
    '../../../src/core/index.js'
  )) as unknown as Domain
  const dataModule = (await import(
    '@node-in-layers/data/index.js'
  )) as unknown as Domain
  const config = {
    environment: 'unit-test',
    systemName: 'unit-test',
    [CoreNamespace.root]: {
      domains: [dataModule, coreModule],
      logging: {
        logLevel: LogLevelNames.silent,
        logFormat: LogFormat.json,
      },
      layerOrder: ['services', 'features'],
      modelFactory: '@node-in-layers/data',
      modelCruds: true,
    },
    [DataNamespace.root]: {
      databases: {
        default: {
          datastoreType: 'memory',
        },
      },
    },
  } as Config

  const system = await loadSystem({
    environment: 'unit-test',
    config,
  })

  return {
    config,
    system,
  }
}

const toCountry = (
  id: string,
  name: string,
  iso2: string,
  iso3: string,
  latDeg: number,
  lonDeg: number
) => {
  const lat = convertCoordComponent(
    parseCoordComponent(latDeg, CoordKind.Lat),
    CoordKind.Lat,
    CoordFormat.String
  )
  const lon = convertCoordComponent(
    parseCoordComponent(lonDeg, CoordKind.Lon),
    CoordKind.Lon,
    CoordFormat.String
  )
  const latInt = convertCoordComponent(lat, CoordKind.Lat, CoordFormat.Protocol)
  const lonInt = convertCoordComponent(lon, CoordKind.Lon, CoordFormat.Protocol)
  return {
    id,
    name,
    iso2,
    iso3,
    lat,
    lon,
    latInt,
    lonInt,
  }
}

describe('/src/core/services.ts', () => {
  describe('#create()', () => {
    describe('#queryBoundingBoxOfGeoModels()', () => {
      it('should return the models within the bounding box (no anti-meridian)', async () => {
        const { system } = await setup()
        // @ts-ignore
        const model =
          system.services[GeoNamespace.Core].cruds.Countries.getModel()

        const idA = '898fd7e7-e913-497a-921e-e23910c6fef7'
        const idB = '123e4567-e89b-12d3-a456-426614174000'
        const idC = '123e4567-e89b-12d3-a456-426614174001'
        const idD = '123e4567-e89b-12d3-a456-426614174002'
        const fakeCountries = [
          toCountry(idA, 'a', 'aa', 'aaa', 40.75, -74.0),
          toCountry(idB, 'b', 'bb', 'bbb', 40.85, -73.95),
          toCountry(idC, 'c', 'cc', 'ccc', 41.5, -74.0),
          toCountry(idD, 'd', 'dd', 'ddd', 39.0, -73.0),
        ]
        await asyncMap(fakeCountries, country =>
          model
            .create(country)
            .save()
            .catch(e => {
              console.error(e)
              throw e
            })
        )

        const boundingBox = createBoundingBox({
          topLeft: {
            lat: parseCoordComponent(41, CoordKind.Lat),
            lon: parseCoordComponent(-74.1, CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent(41, CoordKind.Lat),
            lon: parseCoordComponent(-73.9, CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent(40.7, CoordKind.Lat),
            lon: parseCoordComponent(-74.1, CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent(40.7, CoordKind.Lat),
            lon: parseCoordComponent(-73.9, CoordKind.Lon),
          },
        })

        // @ts-ignore
        const results = await system.services[
          GeoNamespace.Core
        ].queryBoundingBoxOfGeoModels({ model, boundingBox })
        const actual = await asyncMap(results, r => r.toObj())
        const actualIds = (actual as Array<{ id: string }>)
          .map(o => o.id)
          .sort()
        assert.strictEqual(actual.length, 2, 'bbox should contain only A and B')
        assert.deepEqual(actualIds, [idA, idB].sort())
      })

      it('should return models on both sides when bounding box crosses anti-meridian', async () => {
        const { system } = await setup()
        // @ts-ignore
        const model =
          system.services[GeoNamespace.Core].cruds.Countries.getModel()

        const idWest = 'a1000000-e89b-12d3-a456-426614174000'
        const idEast = 'b2000000-e89b-12d3-a456-426614174000'
        const westOfDateLine = toCountry(idWest, 'West', 'w1', 'wst', 0, 170)
        const eastOfDateLine = toCountry(idEast, 'East', 'e1', 'est', 0, -170)
        await asyncMap([westOfDateLine, eastOfDateLine], country =>
          model.create(country).save()
        )

        const boundingBox = createBoundingBox({
          topLeft: {
            lat: parseCoordComponent(5, CoordKind.Lat),
            lon: parseCoordComponent(170, CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent(5, CoordKind.Lat),
            lon: parseCoordComponent(-170, CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent(-5, CoordKind.Lat),
            lon: parseCoordComponent(170, CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent(-5, CoordKind.Lat),
            lon: parseCoordComponent(-170, CoordKind.Lon),
          },
        })

        // @ts-ignore
        const results = await system.services[
          GeoNamespace.Core
        ].queryBoundingBoxOfGeoModels({ model, boundingBox })
        const actual = await asyncMap(results, r => r.toObj())
        const actualIds = (actual as Array<{ id: string }>)
          .map(o => o.id)
          .sort()
        assert.strictEqual(
          actual.length,
          2,
          'bbox crossing anti-meridian should contain both West and East'
        )
        assert.deepEqual(actualIds, [idEast, idWest].sort())
      })
    })
  })
})
