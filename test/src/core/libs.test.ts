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
})
