import { describe, it } from 'mocha'
import { assert } from 'chai'
import {
  isCoordComponentString,
  isCoordComponentProtocol,
  isCoordComponentFloat,
  convertCoordComponent,
  convertCoordinate,
  parseCoord,
  createBoundingBoxFromDegrees,
} from '../../../src/core/libs.js'
import {
  CoordComponent,
  CoordKind,
  CoordFormat,
  type Coordinate,
} from '../../../src/core/types.js'

describe('/src/core/libs.ts', () => {
  describe('#isCoordComponentString()', () => {
    it('should return true when the component is a string', () => {
      const input = '40.123456' as CoordComponent
      const actual = isCoordComponentString(input)
      const expected = true
      assert.strictEqual(actual, expected)
    })
    it('should return false when the component is an integer (protocol representation)', () => {
      const input = 40123456 as CoordComponent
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
      const input = 40123456 as CoordComponent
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
      const input = 40123456 as CoordComponent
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
      const expected = 40123456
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
      const expected = 40123456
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
        component: 91000000 as CoordComponent,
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
        component: 181000000 as CoordComponent,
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
      const expected = { lat: 40123456, lon: -122419416 }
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
  describe('#parseCoord()', () => {
    it('should return normalized string when value is valid lat string', () => {
      const input = { value: '40.123456', kind: CoordKind.Lat }
      const actual = parseCoord(input.value, input.kind)
      const expected = '40.123456'
      assert.strictEqual(actual, expected)
    })
    it('should return normalized string when value is valid lon string', () => {
      const input = { value: '-122.419416', kind: CoordKind.Lon }
      const actual = parseCoord(input.value, input.kind)
      const expected = '-122.419416'
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is string that parses to NaN for lat', () => {
      const input = { value: 'not a number', kind: CoordKind.Lat }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when value is string that parses to NaN for lon', () => {
      const input = { value: 'not a number', kind: CoordKind.Lon }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid longitude'
      )
    })
    it('should return same integer when value is valid protocol lat', () => {
      const input = { value: 40123456, kind: CoordKind.Lat }
      const actual = parseCoord(input.value, input.kind)
      const expected = 40123456
      assert.strictEqual(actual, expected)
    })
    it('should return same integer when value is valid protocol lon', () => {
      const input = { value: -122419416, kind: CoordKind.Lon }
      const actual = parseCoord(input.value, input.kind)
      const expected = -122419416
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is integer lat above GEO_LAT_INT_MAX', () => {
      const input = { value: 90000001, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid protocol coordinate'
      )
    })
    it('should throw when value is integer lon below GEO_LON_INT_MIN', () => {
      const input = { value: -180000001, kind: CoordKind.Lon }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid protocol coordinate'
      )
    })
    it('should throw when value is NaN', () => {
      const input = { value: Number.NaN, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid coordinate: NaN'
      )
    })
    it('should return same number when value is valid float lat', () => {
      const input = { value: 40.123456, kind: CoordKind.Lat }
      const actual = parseCoord(input.value, input.kind)
      const expected = 40.123456
      assert.strictEqual(actual, expected)
    })
    it('should return same number when value is valid float lon', () => {
      const input = { value: -122.419416, kind: CoordKind.Lon }
      const actual = parseCoord(input.value, input.kind)
      const expected = -122.419416
      assert.strictEqual(actual, expected)
    })
    it('should throw when value is float lat above 90', () => {
      const input = { value: 91.5, kind: CoordKind.Lat }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid latitude (float)'
      )
    })
    it('should throw when value is float lon below -180', () => {
      const input = { value: -181.5, kind: CoordKind.Lon }
      assert.throws(
        () => parseCoord(input.value, input.kind),
        Error,
        'Invalid longitude (float)'
      )
    })
  })

  describe('#createBoundingBoxFromDegrees()', () => {
    it('should return bounding box with minLat maxLat minLon maxLon when all degrees are valid', () => {
      const input = {
        minLatDeg: 37.5,
        maxLatDeg: 41.0,
        minLonDeg: -123.0,
        maxLonDeg: -121.0,
      }
      const actual = createBoundingBoxFromDegrees(
        input.minLatDeg,
        input.maxLatDeg,
        input.minLonDeg,
        input.maxLonDeg
      )
      const expected = {
        minLat: 37.5,
        maxLat: 41.0,
        minLon: -123.0,
        maxLon: -121.0,
      }
      assert.deepEqual(actual, expected)
    })
    it('should throw when minLatDeg is NaN', () => {
      const input = {
        minLatDeg: Number.NaN,
        maxLatDeg: 41.0,
        minLonDeg: -123.0,
        maxLonDeg: -121.0,
      }
      assert.throws(
        () =>
          createBoundingBoxFromDegrees(
            input.minLatDeg,
            input.maxLatDeg,
            input.minLonDeg,
            input.maxLonDeg
          ),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when minLatDeg is below -90', () => {
      const input = {
        minLatDeg: -91,
        maxLatDeg: 41.0,
        minLonDeg: -123.0,
        maxLonDeg: -121.0,
      }
      assert.throws(
        () =>
          createBoundingBoxFromDegrees(
            input.minLatDeg,
            input.maxLatDeg,
            input.minLonDeg,
            input.maxLonDeg
          ),
        Error,
        'Invalid latitude'
      )
    })
    it('should throw when minLonDeg is below -180', () => {
      const input = {
        minLatDeg: 37.5,
        maxLatDeg: 41.0,
        minLonDeg: -181,
        maxLonDeg: -121.0,
      }
      assert.throws(
        () =>
          createBoundingBoxFromDegrees(
            input.minLatDeg,
            input.maxLatDeg,
            input.minLonDeg,
            input.maxLonDeg
          ),
        Error,
        'Invalid longitude'
      )
    })
    it('should throw when maxLonDeg is above 180', () => {
      const input = {
        minLatDeg: 37.5,
        maxLatDeg: 41.0,
        minLonDeg: -123.0,
        maxLonDeg: 181,
      }
      assert.throws(
        () =>
          createBoundingBoxFromDegrees(
            input.minLatDeg,
            input.maxLatDeg,
            input.minLonDeg,
            input.maxLonDeg
          ),
        Error,
        'Invalid longitude'
      )
    })
  })
})
