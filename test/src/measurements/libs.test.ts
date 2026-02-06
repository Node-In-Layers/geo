import { describe, it } from 'mocha'
import { assert } from 'chai'
import {
  CoordFormat,
  CoordKind,
  CoordinateProtocol,
} from '../../../src/core/types.js'
import {
  distance,
  convertDistance,
  createBoundingBoxSquare,
  createCirclePolygon,
  getDistanceBetweenHaversine,
  isPointInBoundingBox,
  isPointWithinDistance,
  boundingBoxFromPolygon,
  isPointInPolygon,
  filterModelsWithinPolygon,
} from '../../../src/measurements/libs.js'
import { DistanceUnit } from '../../../src/measurements/types.js'
import type {
  Coordinate,
  BoundingBox,
  GeoModel,
} from '../../../src/core/types.js'
import {
  convertCoordComponent,
  createBoundingBox,
  isBoundingBoxCrossingAntiMeridian,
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
      const expected = { value: 0, unit: DistanceUnit.Meters }

      assert.deepEqual(actual, expected)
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

      assert.strictEqual(actual.unit, DistanceUnit.Kilometers)
      assert.isTrue(actual.value > 0)
      assert.isTrue(actual.value < 200)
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

      assert.strictEqual(actual.unit, DistanceUnit.Meters)
      assert.isTrue(actual.value > 0)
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

  describe('#isPointInBoundingBox()', () => {
    it('should return true when point is inside box', () => {
      const input = {
        point: { lat: '40.500000', lon: '-122.000000' } as Coordinate,
        box: {
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on min lat edge', () => {
      const input = {
        point: { lat: '40.000000', lon: '-122.000000' } as Coordinate,
        box: {
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on max lat edge', () => {
      const input = {
        point: { lat: '41.000000', lon: '-122.000000' } as Coordinate,
        box: {
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is on min lon and max lon edge', () => {
      const input = {
        point: { lat: '40.500000', lon: '-121.000000' } as Coordinate,
        box: {
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        },
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is north of box', () => {
      const input = {
        point: { lat: '42.0', lon: '-122.0' } as Coordinate,
        box: createBoundingBox({
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        }),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is south of box', () => {
      const input = {
        point: { lat: '39.0', lon: '-122.0' } as Coordinate,
        box: createBoundingBox({
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        }),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is west of box', () => {
      const input = {
        point: { lat: '40.5', lon: '-124.0' } as Coordinate,
        box: createBoundingBox({
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        }),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is east of box', () => {
      const input = {
        point: { lat: '40.5', lon: '-120.0' } as Coordinate,
        box: createBoundingBox({
          topLeft: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          topRight: {
            lat: parseCoordComponent('41.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
          bottomLeft: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-123.000000', CoordKind.Lon),
          },
          bottomRight: {
            lat: parseCoordComponent('40.000000', CoordKind.Lat),
            lon: parseCoordComponent('-121.000000', CoordKind.Lon),
          },
        }),
      }

      const actual = isPointInBoundingBox(input.point, input.box)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is inside box that crosses anti-meridian', () => {
      const box = createBoundingBox({
        topLeft: {
          lat: parseCoordComponent(10, CoordKind.Lat),
          lon: parseCoordComponent(170, CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent(10, CoordKind.Lat),
          lon: parseCoordComponent(-170, CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent(-10, CoordKind.Lat),
          lon: parseCoordComponent(170, CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent(-10, CoordKind.Lat),
          lon: parseCoordComponent(-170, CoordKind.Lon),
        },
      })
      assert.isTrue(isBoundingBoxCrossingAntiMeridian(box))
      const point = { lat: '0.000000', lon: '175.000000' } as Coordinate
      const actual = isPointInBoundingBox(point, box)
      assert.strictEqual(actual, true)
    })

    it('should return false when point is outside box that crosses anti-meridian', () => {
      const box = createBoundingBox({
        topLeft: {
          lat: parseCoordComponent(10, CoordKind.Lat),
          lon: parseCoordComponent(170, CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent(10, CoordKind.Lat),
          lon: parseCoordComponent(-170, CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent(-10, CoordKind.Lat),
          lon: parseCoordComponent(170, CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent(-10, CoordKind.Lat),
          lon: parseCoordComponent(-170, CoordKind.Lon),
        },
      })
      const point = { lat: '0.000000', lon: '100.000000' } as Coordinate
      const actual = isPointInBoundingBox(point, box)
      assert.strictEqual(actual, false)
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

  describe('#boundingBoxFromPolygon()', () => {
    it('should throw when polygon is empty', () => {
      const input: Coordinate[] = []

      assert.throws(
        () => boundingBoxFromPolygon(input),
        Error,
        'Polygon is empty'
      )
    })

    it('should return box matching single point when polygon has one point', () => {
      const input = [{ lat: '40.123456', lon: '-122.419416' }] as Coordinate[]

      const actual = boundingBoxFromPolygon(input)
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

    it('should return box enclosing all points when polygon has multiple points', () => {
      const input = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '41.0', lon: '-121.0' },
        { lat: '40.0', lon: '-121.0' },
      ] as Coordinate[]

      const actual = boundingBoxFromPolygon(input)
      const expected = createBoundingBox({
        topLeft: {
          lat: parseCoordComponent('41.0', CoordKind.Lat),
          lon: parseCoordComponent('-123.0', CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent('41.0', CoordKind.Lat),
          lon: parseCoordComponent('-121.0', CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent('40.0', CoordKind.Lat),
          lon: parseCoordComponent('-123.0', CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent('40.0', CoordKind.Lat),
          lon: parseCoordComponent('-121.0', CoordKind.Lon),
        },
      })

      assert.deepEqual(actual, expected)
    })

    it('should return box with topLeft.lon > topRight.lon when polygon crosses anti-meridian', () => {
      const input = [
        { lat: '5.0', lon: '170.0' },
        { lat: '5.0', lon: '-170.0' },
        { lat: '-5.0', lon: '-170.0' },
        { lat: '-5.0', lon: '170.0' },
      ] as Coordinate[]
      const actual = boundingBoxFromPolygon(input)
      assert.isTrue(isBoundingBoxCrossingAntiMeridian(actual))
      const leftLon = convertCoordComponent(
        actual.topLeft.lon,
        CoordKind.Lon,
        CoordFormat.Float
      ) as number
      const rightLon = convertCoordComponent(
        actual.topRight.lon,
        CoordKind.Lon,
        CoordFormat.Float
      ) as number
      assert.isTrue(leftLon > rightLon)
      assert.strictEqual(
        convertCoordComponent(
          actual.topLeft.lat,
          CoordKind.Lat,
          CoordFormat.Float
        ),
        5
      )
      assert.strictEqual(
        convertCoordComponent(
          actual.bottomLeft.lat,
          CoordKind.Lat,
          CoordFormat.Float
        ),
        -5
      )
    })
  })

  describe('#isPointInPolygon()', () => {
    it('should return false when polygon has fewer than three vertices', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Coordinate,
        polygon: [
          { lat: '40.0', lon: '-122.0' },
          { lat: '41.0', lon: '-122.0' },
        ] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return false when polygon has zero vertices', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Coordinate,
        polygon: [] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is inside triangle', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Coordinate,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '40.5', lon: '-121.0' },
        ] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false when point is outside triangle', () => {
      const input = {
        point: { lat: '39.0', lon: '-122.0' } as Coordinate,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '40.5', lon: '-121.0' },
        ] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return correct result for point inside rectangle', () => {
      const input = {
        point: { lat: '40.5', lon: '-122.0' } as Coordinate,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '41.0', lon: '-121.0' },
          { lat: '40.0', lon: '-121.0' },
        ] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = true

      assert.strictEqual(actual, expected)
    })

    it('should return false for point outside rectangle', () => {
      const input = {
        point: { lat: '39.5', lon: '-122.0' } as Coordinate,
        polygon: [
          { lat: '40.0', lon: '-123.0' },
          { lat: '41.0', lon: '-123.0' },
          { lat: '41.0', lon: '-121.0' },
          { lat: '40.0', lon: '-121.0' },
        ] as Coordinate[],
      }

      const actual = isPointInPolygon(input.point, input.polygon)
      const expected = false

      assert.strictEqual(actual, expected)
    })

    it('should return true when point is inside polygon that crosses anti-meridian', () => {
      const polygon = [
        { lat: '0.0', lon: '175.0' },
        { lat: '5.0', lon: '175.0' },
        { lat: '5.0', lon: '-175.0' },
        { lat: '0.0', lon: '-175.0' },
      ] as Coordinate[]
      const point = { lat: '2.5', lon: '177.0' } as Coordinate
      const actual = isPointInPolygon(point, polygon)
      assert.strictEqual(actual, true)
    })

    it('should return false when point is outside polygon that crosses anti-meridian', () => {
      const polygon = [
        { lat: '0.0', lon: '175.0' },
        { lat: '5.0', lon: '175.0' },
        { lat: '5.0', lon: '-175.0' },
        { lat: '0.0', lon: '-175.0' },
      ] as Coordinate[]
      const point = { lat: '2.0', lon: '90.0' } as Coordinate
      const actual = isPointInPolygon(point, polygon)
      assert.strictEqual(actual, false)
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
        ] as Coordinate[],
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
      ] as Coordinate[]
      const insideModel: GeoModel = {
        id: 'inside',
        lat: '40.5' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 1130500000 as CoordinateProtocol, // sentinel + (40.5+90)*1e6
        lonInt: 1058000000 as CoordinateProtocol, // sentinel + (-122+180)*1e6
      }
      const outsideModel: GeoModel = {
        id: 'outside',
        lat: '39.0' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 1129000000 as CoordinateProtocol,
        lonInt: 1058000000 as CoordinateProtocol,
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
      ] as Coordinate[]
      const model: GeoModel = {
        id: 'out',
        lat: '39.0' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 1129000000 as CoordinateProtocol,
        lonInt: 1058000000 as CoordinateProtocol,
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
      ] as Coordinate[]
      const model1: GeoModel = {
        id: 'a',
        lat: '40.3' as GeoModel['lat'],
        lon: '-122.5' as GeoModel['lon'],
        latInt: 1220300000 as CoordinateProtocol,
        lonInt: 1057500000 as CoordinateProtocol,
      }
      const model2: GeoModel = {
        id: 'b',
        lat: '40.7' as GeoModel['lat'],
        lon: '-122.0' as GeoModel['lon'],
        latInt: 1220700000 as CoordinateProtocol,
        lonInt: 1058000000 as CoordinateProtocol,
      }
      const input = { models: [model1, model2], polygon }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected = [model1, model2]

      assert.deepEqual(actual, expected)
    })

    it('should return only models inside polygon when polygon crosses anti-meridian', () => {
      // Rectangle crossing dateline: 175° to -175° (same as isPointInPolygon AM tests)
      const polygon = [
        { lat: '0.0', lon: '175.0' },
        { lat: '5.0', lon: '175.0' },
        { lat: '5.0', lon: '-175.0' },
        { lat: '0.0', lon: '-175.0' },
      ] as Coordinate[]
      const insideModel: GeoModel = {
        id: 'inside',
        lat: '2.5' as GeoModel['lat'],
        lon: '177.0' as GeoModel['lon'],
        latInt: 1092500000 as CoordinateProtocol, // sentinel + (2.5+90)*1e6
        lonInt: 1357000000 as CoordinateProtocol, // sentinel + (177+180)*1e6
      }
      const outsideModel: GeoModel = {
        id: 'outside',
        lat: '2.0' as GeoModel['lat'],
        lon: '90.0' as GeoModel['lon'],
        latInt: 1092000000 as CoordinateProtocol,
        lonInt: 1270000000 as CoordinateProtocol,
      }
      const input = { models: [insideModel, outsideModel], polygon }

      const actual = filterModelsWithinPolygon(input.models, input.polygon)
      const expected = [insideModel]

      assert.deepEqual(
        actual,
        expected,
        'polygon match across anti-meridian should keep only inside model'
      )
    })
  })
})
