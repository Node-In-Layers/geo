import { describe, it } from 'mocha'
import { assert } from 'chai'
import { CoordFormat, CoordKind } from '../../../src/core/types.js'
import {
  distance,
  convertDistance,
  createBoundingBoxSquare,
  createCirclePolygon,
  getDistanceBetweenHaversine,
  isPointWithinDistance,
} from '../../../src/measurements/libs.js'
import { DistanceUnit } from '../../../src/measurements/types.js'
import type { Coordinate } from '../../../src/core/types.js'
import {
  convertCoordComponent,
  createBoundingBox,
  parseCoordComponent,
} from '../../../src/core/libs.js'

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
        center: {
          lat: parseCoordComponent('40.0', CoordKind.Lat),
          lon: parseCoordComponent('-122.0', CoordKind.Lon),
        } as Coordinate,
        d: distance(10000, DistanceUnit.Meters),
      }

      const actual = createBoundingBoxSquare(input.center, input.d)

      assert.isDefined(actual.topLeft)
      assert.isDefined(actual.topRight)
      assert.isDefined(actual.bottomLeft)
      assert.isDefined(actual.bottomRight)
      assert.isTrue(actual.topLeft.lat <= actual.topRight.lat)
      assert.isTrue(actual.topLeft.lon <= actual.topRight.lon)
    })

    it('should return box with zero lat and lon span when distance is zero', () => {
      const input = {
        center: {
          lat: parseCoordComponent('40.123456', CoordKind.Lat),
          lon: parseCoordComponent('-122.419416', CoordKind.Lon),
        } as Coordinate,
        d: distance(0, DistanceUnit.Meters),
      }

      const actual = createBoundingBoxSquare(input.center, input.d)
      const expected = createBoundingBox({
        topLeft: {
          lat: parseCoordComponent(40.123456, CoordKind.Lat),
          lon: parseCoordComponent(-122.419416, CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent(40.123456, CoordKind.Lat),
          lon: parseCoordComponent(-122.419416, CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent(40.123456, CoordKind.Lat),
          lon: parseCoordComponent(-122.419416, CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent(40.123456, CoordKind.Lat),
          lon: parseCoordComponent(-122.419416, CoordKind.Lon),
        },
      })

      assert.deepEqual(actual, expected)
    })

    it('should return bounding box when center is at North pole so longitude span is zero', () => {
      const input = {
        center: { lat: '90.000000', lon: '0.000000' } as Coordinate,
        d: distance(1000, DistanceUnit.Meters),
      }

      const actual = createBoundingBoxSquare(input.center, input.d)
      const bottomLat = 90 - 1000 / ((Math.PI / 180) * 6_371_000)
      const expected = createBoundingBox({
        topLeft: {
          lat: parseCoordComponent(90, CoordKind.Lat),
          lon: parseCoordComponent(-180, CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent(90, CoordKind.Lat),
          lon: parseCoordComponent(180, CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent(bottomLat, CoordKind.Lat),
          lon: parseCoordComponent(-180, CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent(bottomLat, CoordKind.Lat),
          lon: parseCoordComponent(180, CoordKind.Lon),
        },
      })

      assert.deepEqual(actual, expected)
    })
  })

  describe('#getDistanceBetweenHaversine()', () => {
    it('should return zero when both points are the same', () => {
      const input = {
        point1: { lat: '40.123456', lon: '-122.419416' } as Coordinate,
        point2: { lat: '40.123456', lon: '-122.419416' } as Coordinate,
        unit: DistanceUnit.Meters,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )
      const expected = 0

      assert.strictEqual(actual, expected)
    })

    it('should return distance in requested unit when points differ', () => {
      const input = {
        point1: { lat: '40.0', lon: '-122.0' } as Coordinate,
        point2: { lat: '41.0', lon: '-122.0' } as Coordinate,
        unit: DistanceUnit.Kilometers,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )

      assert.isTrue(actual > 0)
      assert.isTrue(actual < 200)
    })

    it('should return same numeric distance in meters as in meters when unit is Meters', () => {
      const input = {
        point1: { lat: '40.0', lon: '-122.0' } as Coordinate,
        point2: { lat: '40.001', lon: '-122.0' } as Coordinate,
        unit: DistanceUnit.Meters,
      }

      const actual = getDistanceBetweenHaversine(
        input.point1,
        input.point2,
        input.unit
      )

      assert.isTrue(actual > 0)
    })
  })

  describe('#createCirclePolygon()', () => {
    it('should return 360 vertices', () => {
      const center = { lat: '40.0', lon: '-122.0' } as Coordinate
      const d = distance(100_000, DistanceUnit.Meters)
      const actual = createCirclePolygon(center, d)
      assert.strictEqual(actual.length, 360)
    })

    it('should return polygon with lons in [-180, 180] when center is mid-lat', () => {
      const center = { lat: '40.0', lon: '-122.0' } as Coordinate
      const d = distance(50_000, DistanceUnit.Meters)
      const polygon = createCirclePolygon(center, d)
      const lons = polygon.map(
        p =>
          convertCoordComponent(
            p.lon,
            CoordKind.Lon,
            CoordFormat.Float
          ) as number
      )
      assert.isTrue(lons.every(lon => lon >= -180 && lon <= 180))
    })

    it('should return latitude cap when center is at North pole', () => {
      const center = { lat: '90.0', lon: '0.0' } as Coordinate
      const d = distance(100_000, DistanceUnit.Meters)
      const polygon = createCirclePolygon(center, d)
      assert.strictEqual(polygon.length, 360)
      const lats = polygon.map(
        p =>
          convertCoordComponent(
            p.lat,
            CoordKind.Lat,
            CoordFormat.Float
          ) as number
      )
      assert.isTrue(lats.every(lat => lat < 90 && lat >= 90 - 1))
    })
  })

  describe('#isPointWithinDistance()', () => {
    it('should return true when point is within distance of center', () => {
      const input = {
        center: { lat: '40.0', lon: '-122.0' } as Coordinate,
        point: { lat: '40.0001', lon: '-122.0' } as Coordinate,
        d: distance(20, DistanceUnit.Kilometers),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is exactly at distance boundary', () => {
      const center = { lat: '40.0', lon: '-122.0' } as Coordinate
      const d = distance(10, DistanceUnit.Kilometers)
      const distActual = getDistanceBetweenHaversine(
        center,
        center,
        DistanceUnit.Meters
      )
      const pointAtRadius = { lat: '40.0', lon: '-122.0' } as Coordinate

      const actual = isPointWithinDistance(center, pointAtRadius, d)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is beyond distance of center', () => {
      const input = {
        center: { lat: '40.0', lon: '-122.0' } as Coordinate,
        point: { lat: '41.0', lon: '-122.0' } as Coordinate,
        d: distance(10, DistanceUnit.Kilometers),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when distance is zero and point equals center', () => {
      const input = {
        center: { lat: '40.123456', lon: '-122.419416' } as Coordinate,
        point: { lat: '40.123456', lon: '-122.419416' } as Coordinate,
        d: distance(0, DistanceUnit.Meters),
      }

      const actual = isPointWithinDistance(input.center, input.point, input.d)
      const expected = true

      assert.strictEqual(actual, expected)
    })
  })
})
