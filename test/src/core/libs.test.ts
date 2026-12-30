import { describe, it } from 'mocha'
import { assert } from 'chai'
import {
  isCoordComponentString,
  isCoordComponentProtocol,
  isCoordComponentFloat,
  convertCoordComponent,
  convertCoordinate,
  parseCoordComponent,
  createBoundingBox,
  isPointInBoundingBox,
  boundingBoxFromPolygon,
  centerOfPolygon,
  isPointInPolygon,
  isBoundingBoxCrossingAntiMeridian,
  filterModelsWithinPolygon,
} from '../../../src/core/libs.js'
import {
  CoordComponent,
  CoordKind,
  CoordFormat,
  type Coordinate,
  type GeoModel,
  CoordinateString,
  CoordinateProtocol,
} from '../../../src/core/types.js'

describe('/src/core/libs.ts', () => {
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

  describe('#centerOfPolygon()', () => {
    it('should throw when polygon is empty', () => {
      const input: Coordinate[] = []
      assert.throws(() => centerOfPolygon(input), Error, 'Polygon is empty')
    })

    it('should return the single point when polygon has one vertex', () => {
      const input = [{ lat: '40.123456', lon: '-122.419416' }] as Coordinate[]
      const actual = centerOfPolygon(input)
      const lat = convertCoordComponent(
        actual.lat,
        CoordKind.Lat,
        CoordFormat.Float
      ) as number
      const lon = convertCoordComponent(
        actual.lon,
        CoordKind.Lon,
        CoordFormat.Float
      ) as number
      assert.closeTo(lat, 40.123456, 1e-9)
      assert.closeTo(lon, -122.419416, 1e-9)
    })

    it('should return geometric center of bounding box for simple rectangle', () => {
      const input = [
        { lat: '40.0', lon: '-123.0' },
        { lat: '41.0', lon: '-123.0' },
        { lat: '41.0', lon: '-121.0' },
        { lat: '40.0', lon: '-121.0' },
      ] as Coordinate[]
      const actual = centerOfPolygon(input)
      assert.strictEqual(
        convertCoordComponent(actual.lat, CoordKind.Lat, CoordFormat.Float),
        40.5
      )
      assert.strictEqual(
        convertCoordComponent(actual.lon, CoordKind.Lon, CoordFormat.Float),
        -122
      )
    })

    it('should return center with lon 180 when polygon crosses anti-meridian', () => {
      const input = [
        { lat: '5.0', lon: '170.0' },
        { lat: '5.0', lon: '-170.0' },
        { lat: '-5.0', lon: '-170.0' },
        { lat: '-5.0', lon: '170.0' },
      ] as Coordinate[]
      const actual = centerOfPolygon(input)
      assert.strictEqual(
        convertCoordComponent(actual.lat, CoordKind.Lat, CoordFormat.Float),
        0
      )
      const lon = convertCoordComponent(
        actual.lon,
        CoordKind.Lon,
        CoordFormat.Float
      ) as number
      assert.strictEqual(
        lon,
        180,
        'center lon should be 180 for 170° to -170° box'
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

  describe('#isCoordComponentString()', () => {
    it('should return true when the component is a string', () => {
      const input = '40.123456' as CoordComponent
      const actual = isCoordComponentString(input)
      const expected = true
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is an integer (protocol representation)', () => {
      const input = 1130123456 as CoordComponent // sentinel-prefixed protocol lat (40.123456°)
      const actual = isCoordComponentString(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is a float (degree representation)', () => {
      const input = 40.123456 as CoordComponent
      const actual = isCoordComponentString(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
  })

  describe('#isCoordComponentProtocol()', () => {
    it('should return true when the component is an integer', () => {
      const input = 1130123456 as CoordComponent // sentinel-prefixed protocol lat (40.123456°)
      const actual = isCoordComponentProtocol(input)
      const expected = true
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is a string', () => {
      const input = '40.123456' as CoordComponent
      const actual = isCoordComponentProtocol(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is a float (non-integer number)', () => {
      const input = 40.123456 as CoordComponent
      const actual = isCoordComponentProtocol(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
  })

  describe('#isCoordComponentFloat()', () => {
    it('should return true when the component is a float (non-integer number)', () => {
      const input = 40.123456 as CoordComponent
      const actual = isCoordComponentFloat(input)
      const expected = true
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is an integer', () => {
      const input = 1130123456 as CoordComponent // sentinel-prefixed protocol lat (40.123456°)
      const actual = isCoordComponentFloat(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is a string', () => {
      const input = '40.123456' as CoordComponent
      const actual = isCoordComponentFloat(input)
      const expected = false
      assert.strictEqual(actual, expected)
    })
  })

  describe('#convertCoordComponent()', () => {
    it('should return normalized string when component is string lat and toFormat is String', () => {
      const input = {
        component: '40.123456' as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = '40.123456'
      assert.strictEqual(actual, expected)
    })

    it('should return correct NY latInt for correct NY lat', () => {
      const nyLat = '42.746222' as CoordinateString
      const actual = convertCoordComponent(
        nyLat,
        CoordKind.Lat,
        CoordFormat.Protocol
      )
      const expected = 1132746222 as CoordinateProtocol
      assert.deepEqual(actual, expected)
    })
    it('should return protocol integer when component is string lat and toFormat is Protocol', () => {
      const input = {
        component: '40.123456' as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Protocol,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = 1130123456 // sentinel + (40.123456 + 90) * 10^6
      assert.strictEqual(actual, expected)
    })
    it('should return float degrees when component is string lat and toFormat is Float', () => {
      const input = {
        component: '40.123456' as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Float,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = 40.123456
      assert.strictEqual(actual, expected)
    })
    it('should return normalized string when component is float lat and toFormat is String', () => {
      const input = {
        component: 40.123456 as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = '40.123456'
      assert.strictEqual(actual, expected)
    })
    it('should return protocol integer when component is float lat and toFormat is Protocol', () => {
      const input = {
        component: 40.123456 as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Protocol,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = 1130123456 // sentinel + (40.123456 + 90) * 10^6
      assert.strictEqual(actual, expected)
    })
    it('should return float degrees when component is float lat and toFormat is Float', () => {
      const input = {
        component: 40.123456 as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Float,
      }
      const actual = convertCoordComponent(
        input.component,
        input.kind,
        input.toFormat
      )
      const expected = 40.123456
      assert.strictEqual(actual, expected)
    })
    it('should throw when component is NaN and toFormat is String', () => {
      const input = {
        component: Number.NaN as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid coordinate: NaN'
      )
    })
    it('should throw when component is neither string nor number (unreachable type)', () => {
      const input = {
        component: {} as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Unreachable'
      )
    })
    it('should throw when lat string is out of range above 90', () => {
      const input = {
        component: '91' as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when lat protocol value converts to degrees out of range', () => {
      const input = {
        component: 181000000 as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Float,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid protocol latitude'
      )
    })
    it('should throw when lon protocol value converts to degrees out of range', () => {
      const input = {
        component: 361000000 as CoordComponent,
        kind: CoordKind.Lon,
        toFormat: CoordFormat.Float,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid protocol longitude'
      )
    })
    it('should throw when lat float is out of range above 90', () => {
      const input = {
        component: 91.5 as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.String,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid latitude (float)'
      )
    })
    it('should throw when string lat parses to NaN (invalid latitude)', () => {
      const input = {
        component: 'not a number' as CoordComponent,
        kind: CoordKind.Lat,
        toFormat: CoordFormat.Float,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when string lon parses to NaN (invalid longitude)', () => {
      const input = {
        component: 'not a number' as CoordComponent,
        kind: CoordKind.Lon,
        toFormat: CoordFormat.Float,
      }
      assert.throws(
        () =>
          convertCoordComponent(input.component, input.kind, input.toFormat),
        Error,
        'Invalid longitude'
      )
    })
  })

  describe('#convertCoordinate()', () => {
    it('should return lat and lon as numbers when toFormat is Float', () => {
      const input: Coordinate = {
        lat: '40.123456' as CoordComponent,
        lon: '-122.419416' as CoordComponent,
      }
      const actual = convertCoordinate(input, CoordFormat.Float)
      const expected = { lat: 40.123456, lon: -122.419416 }
      assert.deepEqual(actual, expected)
    })
    it('should return lat and lon as normalized strings when toFormat is String', () => {
      const input: Coordinate = {
        lat: '40.123456' as CoordComponent,
        lon: '-122.419416' as CoordComponent,
      }
      const actual = convertCoordinate(input, CoordFormat.String)
      const expected = { lat: '40.123456', lon: '-122.419416' }
      assert.deepEqual(actual, expected)
    })
    it('should return lat and lon as protocol integers when toFormat is Protocol', () => {
      const input: Coordinate = {
        lat: '40.123456' as CoordComponent,
        lon: '-122.419416' as CoordComponent,
      }
      const actual = convertCoordinate(input, CoordFormat.Protocol)
      const expected = { lat: 1130123456, lon: 1057580584 } // sentinel-prefixed protocol
      assert.deepEqual(actual, expected)
    })
    it('should throw when coord has invalid lat', () => {
      const input: Coordinate = {
        lat: '91' as CoordComponent,
        lon: '-122.419416' as CoordComponent,
      }
      assert.throws(
        () => convertCoordinate(input, CoordFormat.Float),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when coord has invalid lon', () => {
      const input: Coordinate = {
        lat: '40.123456' as CoordComponent,
        lon: '181' as CoordComponent,
      }
      assert.throws(
        () => convertCoordinate(input, CoordFormat.Float),
        Error,
        'Invalid longitude'
      )
    })
  })
  describe('#parseCoordComponent()', () => {
    it('should return normalized string when value is valid lat string', () => {
      const input = { value: '40.123456', kind: CoordKind.Lat }
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = '40.123456'
      assert.strictEqual(actual, expected)
    })
    it('should return normalized string when value is valid lon string', () => {
      const input = { value: '-122.419416', kind: CoordKind.Lon }
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = '-122.419416'
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is string that parses to NaN for lat', () => {
      const input = { value: 'not a number', kind: CoordKind.Lat }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when value is string that parses to NaN for lon', () => {
      const input = { value: 'not a number', kind: CoordKind.Lon }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        'Invalid longitude'
      )
    })
    it('should return same integer when value is valid protocol lat', () => {
      const input = { value: 1130123456, kind: CoordKind.Lat } // sentinel + (40.123456+90)*1e6
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = 1130123456
      assert.strictEqual(actual, expected)
    })
    it('should return same integer when value is valid protocol lon', () => {
      const input = { value: 1057580584, kind: CoordKind.Lon } // sentinel + (-122.419416+180)*1e6
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = 1057580584
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is integer lat above GEO_LAT_INT_MAX', () => {
      const input = { value: 181000000, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        /Invalid lat.*181000000|protocol/
      )
    })
    it('should throw when value is integer lon below GEO_LON_INT_MIN', () => {
      const input = { value: -181, kind: CoordKind.Lon }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        /Invalid lon.*-181|protocol/
      )
    })
    it('should throw when value is NaN', () => {
      const input = { value: Number.NaN, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        'Invalid coordinate: NaN'
      )
    })
    it('should return same number when value is valid float lat', () => {
      const input = { value: 40.123456, kind: CoordKind.Lat }
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = 40.123456
      assert.strictEqual(actual, expected)
    })
    it('should return same number when value is valid float lon', () => {
      const input = { value: -122.419416, kind: CoordKind.Lon }
      const actual = parseCoordComponent(input.value, input.kind)
      const expected = -122.419416
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is float lat above 90', () => {
      const input = { value: 91.5, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        /Invalid lat.*91\.5|degrees/
      )
    })
    it('should throw when value is float lon below -180', () => {
      const input = { value: -181.5, kind: CoordKind.Lon }
      assert.throws(
        () => parseCoordComponent(input.value, input.kind),
        Error,
        /Invalid lon.*-181\.5|degrees/
      )
    })
  })

  describe('#createBoundingBox()', () => {
    it('should return corner-based bounding box when all degrees are valid', () => {
      const input = {
        topLeft: {
          lat: parseCoordComponent(41.0, CoordKind.Lat),
          lon: parseCoordComponent('-123.0', CoordKind.Lon),
        },
        topRight: {
          lat: parseCoordComponent(41.0, CoordKind.Lat),
          lon: parseCoordComponent('-121.0', CoordKind.Lon),
        },
        bottomLeft: {
          lat: parseCoordComponent(37.5, CoordKind.Lat),
          lon: parseCoordComponent('-123.0', CoordKind.Lon),
        },
        bottomRight: {
          lat: parseCoordComponent(37.5, CoordKind.Lat),
          lon: parseCoordComponent('-121.0', CoordKind.Lon),
        },
      }
      const actual = createBoundingBox(input)
      assert.deepEqual(actual, input)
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
        latInt: 1130500000 as CoordinateProtocol,
        lonInt: 1058000000 as CoordinateProtocol,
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
        latInt: 1092500000 as CoordinateProtocol,
        lonInt: 1357000000 as CoordinateProtocol,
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
