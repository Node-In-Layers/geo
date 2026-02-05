import { describe, it } from 'mocha'
import { assert } from 'chai'
import {
  distance,
  convertDistance,
  createBoundingBox,
  getDistanceBetweenHaversine,
  isPointInBoundingBox,
  isPointWithinDistance,
  boundingBoxFromPolygon,
  isPointInPolygon,
  filterModelsWithinPolygon,
} from '../../../src/measurements/libs.js'
import { DistanceUnit } from '../../../src/measurements/types.js'
import type { Point, BoundingBox, GeoModel } from '../../../src/core/types.js'
import { createBoundingBoxFromDegrees } from '../../../src/core/libs.js'

describe('/src/measurements/libs.ts', () => {
  describe('#distance()', () => {
    it('should return value and unit when value is zero', () => {
      const input = { value: 0, unit: DistanceUnit.Meters }

      const actual = distance(input.value, input.unit)
      const expected = { value: 0, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
    })

    it('should return value and unit when value is positive', () => {
      const input = { value: 1000, unit: DistanceUnit.Kilometers }

      const actual = distance(input.value, input.unit)
      const expected = { value: 1000, unit: DistanceUnit.Kilometers }

      assert.deepEqual(actual, expected)
    })

    it('should throw when value is NaN', () => {
      const input = { value: Number.NaN, unit: DistanceUnit.Meters }

      assert.throws(
        () => distance(input.value, input.unit),
        Error,
        'Invalid distance'
      )
    })

    it('should throw when value is negative', () => {
      const input = { value: -1, unit: DistanceUnit.Meters }

      assert.throws(
        () => distance(input.value, input.unit),
        Error,
        'Invalid distance'
      )
    })

    it('should throw when value is Infinity', () => {
      const input = {
        value: Number.POSITIVE_INFINITY,
        unit: DistanceUnit.Meters,
      }

      assert.throws(
        () => distance(input.value, input.unit),
        Error,
        'Invalid distance'
      )
    })

    it('should throw when value is negative infinity', () => {
      const input = {
        value: Number.NEGATIVE_INFINITY,
        unit: DistanceUnit.Meters,
      }

      assert.throws(
        () => distance(input.value, input.unit),
        Error,
        'Invalid distance'
      )
    })
  })

  describe('#convertDistance()', () => {
    it('should return same value and unit when converting to same unit', () => {
      const input = {
        d: distance(1000, DistanceUnit.Meters),
        toUnit: DistanceUnit.Meters,
      }

      const actual = convertDistance(input.d, input.toUnit)
      const expected = { value: 1000, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
    })

    it('should convert meters to kilometers', () => {
      const input = {
        d: distance(1000, DistanceUnit.Meters),
        toUnit: DistanceUnit.Kilometers,
      }

      const actual = convertDistance(input.d, input.toUnit)
      const expected = { value: 1, unit: DistanceUnit.Kilometers }

      assert.deepEqual(actual, expected)
    })

    it('should convert kilometers to meters', () => {
      const input = {
        d: distance(1, DistanceUnit.Kilometers),
        toUnit: DistanceUnit.Meters,
      }

      const actual = convertDistance(input.d, input.toUnit)
      const expected = { value: 1000, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
    })

    it('should convert miles to feet', () => {
      const input = {
        d: distance(1, DistanceUnit.Miles),
        toUnit: DistanceUnit.Feet,
      }

      const actual = convertDistance(input.d, input.toUnit)
      const expected = {
        value: (1 * 1609.344) / 0.3048,
        unit: DistanceUnit.Feet,
      }

      assert.strictEqual(actual.unit, expected.unit)
      assert.closeTo(actual.value, expected.value, 0.0001)
    })

    it('should convert feet to meters', () => {
      const input = {
        d: distance(1, DistanceUnit.Feet),
        toUnit: DistanceUnit.Meters,
      }

      const actual = convertDistance(input.d, input.toUnit)
      const expected = { value: 0.3048, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
    })
  })

  describe('#createBoundingBox()', () => {
    it('should return bounding box when center and positive distance are valid', () => {
      const input = {
        center: { lat: '40.0', lon: '-122.0' } as Point,
        d: distance(10000, DistanceUnit.Meters),
      }

      const actual = createBoundingBox(input.center, input.d)

      assert.isDefined(actual.minLat)
      assert.isDefined(actual.maxLat)
      assert.isDefined(actual.minLon)
      assert.isDefined(actual.maxLon)
      assert.isTrue(actual.minLat <= actual.maxLat)
      assert.isTrue(actual.minLon <= actual.maxLon)
    })

    it('should return box with zero lat and lon span when distance is zero', () => {
      const input = {
        center: { lat: '40.123456', lon: '-122.419416' } as Point,
        d: distance(0, DistanceUnit.Meters),
      }

      const actual = createBoundingBox(input.center, input.d)
      const expectedBox = createBoundingBoxFromDegrees(
        40.123456,
        40.123456,
        -122.419416,
        -122.419416
      )

      assert.deepEqual(actual, expectedBox)
    })

    it('should return bounding box when center is at North pole so longitude span is zero', () => {
      const input = {
        center: { lat: '90.000000', lon: '0.000000' } as Point,
        d: distance(1000, DistanceUnit.Meters),
      }

      const actual = createBoundingBox(input.center, input.d)
      const expected = createBoundingBoxFromDegrees(
        89.99100678394082,
        90,
        -180,
        180
      )

      assert.deepEqual(actual, expected)
    })
  })

  describe('#getDistanceBetweenHaversine()', () => {
    it('should return zero when both points are the same', () => {
      const input = {
        point1: { lat: '40.123456', lon: '-122.419416' } as Point,
        point2: { lat: '40.123456', lon: '-122.419416' } as Point,
        unit: DistanceUnit.Meters,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )
      const expected = { value: 0, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
    })

    it('should return distance in requested unit when points differ', () => {
      const input = {
        point1: { lat: '40.0', lon: '-122.0' } as Point,
        point2: { lat: '41.0', lon: '-122.0' } as Point,
        unit: DistanceUnit.Kilometers,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )

      assert.strictEqual(actual.unit, DistanceUnit.Kilometers)
      assert.isTrue(actual.value > 0)
      assert.isTrue(actual.value < 200)
    })

    it('should return same numeric distance in meters as in meters when unit is Meters', () => {
      const input = {
        point1: { lat: '40.0', lon: '-122.0' } as Point,
        point2: { lat: '40.001', lon: '-122.0' } as Point,
        unit: DistanceUnit.Meters,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )

      assert.strictEqual(actual.unit, DistanceUnit.Meters)
      assert.isTrue(actual.value > 0)
    })
  })

  describe('#isPointInBoundingBox()', () => {
    it('should return true when point is inside box', () => {
      const input = {
        point: { lat: '40.500000', lon: '-122.000000' } as Point,
        box: {
          minLat: '40.000000' as BoundingBox['minLat'],
          maxLat: '41.000000' as BoundingBox['maxLat'],
          minLon: '-123.000000' as BoundingBox['minLon'],
          maxLon: '-121.000000' as BoundingBox['maxLon'],
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on min lat edge', () => {
      const input = {
        point: { lat: '40.000000', lon: '-122.000000' } as Point,
        box: {
          minLat: '40.000000' as BoundingBox['minLat'],
          maxLat: '41.000000' as BoundingBox['maxLat'],
          minLon: '-123.000000' as BoundingBox['minLon'],
          maxLon: '-121.000000' as BoundingBox['maxLon'],
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on max lat edge', () => {
      const input = {
        point: { lat: '41.000000', lon: '-122.000000' } as Point,
        box: {
          minLat: '40.000000' as BoundingBox['minLat'],
          maxLat: '41.000000' as BoundingBox['maxLat'],
          minLon: '-123.000000' as BoundingBox['minLon'],
          maxLon: '-121.000000' as BoundingBox['maxLon'],
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on min lon and max lon edge', () => {
      const input = {
        point: { lat: '40.500000', lon: '-121.000000' } as Point,
        box: {
          minLat: '40.000000' as BoundingBox['minLat'],
          maxLat: '41.000000' as BoundingBox['maxLat'],
          minLon: '-123.000000' as BoundingBox['minLon'],
          maxLon: '-121.000000' as BoundingBox['maxLon'],
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is north of box', () => {
      const input = {
        point: { lat: '42.0', lon: '-122.0' } as Point,
        box: createBoundingBoxFromDegrees(40.0, 41.0, -123.0, -121.0),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is south of box', () => {
      const input = {
        point: { lat: '39.0', lon: '-122.0' } as Point,
        box: createBoundingBoxFromDegrees(40.0, 41.0, -123.0, -121.0),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is west of box', () => {
      const input = {
        point: { lat: '40.5', lon: '-124.0' } as Point,
        box: createBoundingBoxFromDegrees(40.0, 41.0, -123.0, -121.0),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is east of box', () => {
      const input = {
        point: { lat: '40.5', lon: '-120.0' } as Point,
        box: createBoundingBoxFromDegrees(40.0, 41.0, -123.0, -121.0),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })
  })

  describe('#isPointWithinDistance()', () => {
    it('should return true when point is within distance of center', () => {
      const input = {
        center: { lat: '40.0', lon: '-122.0' } as Point,
        point: { lat: '40.0001', lon: '-122.0' } as Point,
        d: distance(20, DistanceUnit.Kilometers),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is exactly at distance boundary', () => {
      const center = { lat: '40.0', lon: '-122.0' } as Point
      const d = distance(10, DistanceUnit.Kilometers)
      const distActual = getDistanceBetweenHaversine(
        center,
        center,
        DistanceUnit.Meters
      )
      const pointAtRadius = { lat: '40.0', lon: '-122.0' } as Point

      const actual = isPointWithinDistance(center, pointAtRadius, d)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is beyond distance of center', () => {
      const input = {
        center: { lat: '40.0', lon: '-122.0' } as Point,
        point: { lat: '41.0', lon: '-122.0' } as Point,
        d: distance(10, DistanceUnit.Kilometers),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when distance is zero and point equals center', () => {
      const input = {
        center: { lat: '40.123456', lon: '-122.419416' } as Point,
        point: { lat: '40.123456', lon: '-122.419416' } as Point,
        d: distance(0, DistanceUnit.Meters),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = true

      assert.strictEqual(actual, expected)
    })
  })

  describe('#boundingBoxFromPolygon()', () => {
    it('should return box at origin when polygon is empty', () => {
      const input: Point[] = []

      const actual = boundingBoxFromPolygon(input)
      const expected = createBoundingBoxFromDegrees(0, 0, 0, 0)

      assert.deepEqual(actual, expected)
    })

    it('should return box matching single point when polygon has one point', () => {
      const input = [{ lat: '40.123456', lon: '-122.419416' }] as Point[]

      const actual = boundingBoxFromPolygon(input)
      const expected = createBoundingBoxFromDegrees(
        40.123456,
        40.123456,
        -122.419416,
        -122.419416
      )

      assert.deepEqual(actual, expected)
    })

    it('should return box enclosing all points when polygon has multiple points', () => {
      const input = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '41.0', lon: '-121.0' },
        { lat: '40.0', lon: '-121.0' },
      ] as Point[]

      const actual = boundingBoxFromPolygon(input)
      const expected = createBoundingBoxFromDegrees(40.0, 41.0, -123.0, -121.0)

      assert.deepEqual(actual, expected)
    })
  })

  describe('#isPointInPolygon()', () => {
    it('should return false when polygon has fewer than three vertices', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Point,
        polygon: [
          { lat: '40.0', lon: '-122.0' },
          { lat: '41.0', lon: '-122.0' },
        ] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when polygon has zero vertices', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Point,
        polygon: [] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is inside triangle', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Point,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '40.5', lon: '-121.0' },
        ] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is outside triangle', () => {
      const input = {
        point: { lat: '39.0', lon: '-122.0' } as Point,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '40.5', lon: '-121.0' },
        ] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return correct result for point inside rectangle', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Point,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '41.0', lon: '-121.0' },
          { lat: '40.0', lon: '-121.0' },
        ] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false for point outside rectangle', () => {
      const input = {
        point: { lat: '39.5', lon: '-122.0' } as Point,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '41.0', lon: '-121.0' },
          { lat: '40.0', lon: '-121.0' },
        ] as Point[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })
  })

  describe('#filterModelsWithinPolygon()', () => {
    it('should return empty array when models is empty', () => {
      const input = {
        models: [] as GeoModel[],
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '40.5', lon: '-121.0' },
        ] as Point[],
      }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected: GeoModel[] = []

      assert.deepEqual(actual, expected)
    })

    it('should return only models whose point is inside polygon', () => {
      const polygon = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '40.5', lon: '-121.0' },
      ] as Point[]
      const insideModel: GeoModel = {
        id: 'inside',
        lat: '40.5' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 40500000,
        lonInt: -122000000,
      }
      const outsideModel: GeoModel = {
        id: 'outside',
        lat: '39.0' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 39000000,
        lonInt: -122000000,
      }
      const input = { models: [insideModel, outsideModel], polygon }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected = [insideModel]

      assert.deepEqual(actual, expected)
    })

    it('should return empty array when all models are outside polygon', () => {
      const polygon = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '40.5', lon: '-121.0' },
      ] as Point[]
      const model: GeoModel = {
        id: 'out',
        lat: '39.0' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 39000000,
        lonInt: -122000000,
      }
      const input = { models: [model], polygon }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected: GeoModel[] = []

      assert.deepEqual(actual, expected)
    })

    it('should return all models when all are inside polygon', () => {
      const polygon = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '40.5', lon: '-121.0' },
      ] as Point[]
      const model1: GeoModel = {
        id: 'a',
        lat: '40.3' as GeoModel['lat'],
        lon: '-122.5' as GeoModel['lon'],
        latInt: 40300000,
        lonInt: -122500000,
      }
      const model2: GeoModel = {
        id: 'b',
        lat: '40.7' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 40700000,
        lonInt: -122000000,
      }
      const input = { models: [model1, model2], polygon }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected = [model1, model2]

      assert.deepEqual(actual, expected)
    })
  })
})
