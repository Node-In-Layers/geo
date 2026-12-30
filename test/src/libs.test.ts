import { describe, it } from 'mocha'
import { assert } from 'chai'
import sinon from 'sinon'
import {
  DatastoreValueType,
  PropertyType,
  type OrmModel,
  type OrmModelInstance,
} from 'functional-models'
import { CoreNamespace, type CommonContext } from '@node-in-layers/core'
import {
  getDatastoreValueTypeForIdProperty,
  getIdForKey,
  keepSearchUntilMaxResultsOrNoPage,
} from '../../src/libs-internal.js'
import {
  LatProperty,
  LonProperty,
  LatIntProperty,
  LonIntProperty,
} from '../../src/libs.js'
import { GeoConfig, GeoNamespace } from '../../src/types.js'
import {
  GEO_LAT_INT_MIN,
  GEO_LAT_INT_MAX,
  GEO_LON_INT_MIN,
  GEO_LON_INT_MAX,
} from '../../src/core/types.js'

const makeContext = (
  modelIdPropertyType?:
    | PropertyType.Integer
    | PropertyType.Text
    | PropertyType.UniqueId
): CommonContext<GeoConfig> =>
  ({
    config: {
      [CoreNamespace.root]: {
        ...(modelIdPropertyType !== undefined ? { modelIdPropertyType } : {}),
      },
    } as unknown as GeoConfig,
  }) as CommonContext<GeoConfig>

describe('/src/libs.ts', () => {
  describe('#getDatastoreValueTypeForIdProperty()', () => {
    it('should return number when modelIdPropertyType is Integer', () => {
      const input = makeContext(PropertyType.Integer)

      const actual = getDatastoreValueTypeForIdProperty(
        input,
        GeoNamespace.Core,
        'Shapes'
      )
      const expected = DatastoreValueType.number

      assert.strictEqual(actual, expected)
    })

    it('should return string when modelIdPropertyType is UniqueId', () => {
      const input = makeContext(PropertyType.UniqueId)

      const actual = getDatastoreValueTypeForIdProperty(
        input,
        GeoNamespace.Core,
        'Shapes'
      )
      const expected = DatastoreValueType.string

      assert.strictEqual(actual, expected)
    })
  })

  describe('#getIdForKey()', () => {
    it('should return deterministic uuid string for UniqueId', () => {
      const input = makeContext(PropertyType.UniqueId)

      const actual = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )
      const expected = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )

      assert.isString(actual)
      assert.strictEqual(actual, expected)
    })

    it('should return deterministic integer for Integer', () => {
      const input = makeContext(PropertyType.Integer)

      const actual = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )
      const expected = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )

      assert.isNumber(actual)
      assert.strictEqual(actual, expected)
    })

    it('should return deterministic string for Text', () => {
      const input = makeContext(PropertyType.Text)

      const actual = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )
      const expected = getIdForKey(
        input,
        GeoNamespace.Core,
        'Countries',
        'country:US'
      )

      assert.isString(actual)
      assert.strictEqual(actual, expected)
    })
  })

  describe('#keepSearchUntilMaxResultsOrNoPage()', () => {
    it('should pass page token on subsequent searches and concatenate instances', async () => {
      const inst1 = { id: '1' } as unknown as OrmModelInstance<any>
      const inst2 = { id: '2' } as unknown as OrmModelInstance<any>
      const searchStub = sinon.stub().resolves({
        instances: [inst2],
        page: undefined,
      })
      const model = { search: searchStub } as unknown as OrmModel<any>

      const actual = await keepSearchUntilMaxResultsOrNoPage(
        model,
        { query: [] },
        10,
        { instances: [inst1], page: 'cursor-2' },
        [inst1]
      )
      const expected = [inst1, inst2]

      assert.deepEqual(actual, expected)
      assert.strictEqual(searchStub.callCount, 1)
      assert.strictEqual(searchStub.firstCall.args[0].page, 'cursor-2')
      assert.strictEqual(searchStub.firstCall.args[0].take, 9)
    })
  })

  describe('#LatProperty()', () => {
    it('should return property whose validator returns undefined for valid lat string', () => {
      const input = '40.123456'

      const prop = LatProperty()
      const config = prop.getConfig() as {
        validators: ((v: unknown) => string | undefined)[]
      }
      const latValidator = config.validators[config.validators.length - 1]
      const actual = latValidator(input)
      const expected = undefined

      assert.strictEqual(actual, expected)
    })

    it('should return property whose validator returns error message for invalid lat string', () => {
      const input = '91'

      const prop = LatProperty()
      const config = prop.getConfig() as {
        validators: ((v: unknown) => string | undefined)[]
      }
      const latValidator = config.validators[config.validators.length - 1]
      const actual = latValidator(input)
      const expected = 'Invalid lat format'

      assert.strictEqual(actual, expected)
    })

    it('should return property whose validator returns error for non-numeric string', () => {
      const input = 'not a number'

      const prop = LatProperty()
      const config = prop.getConfig() as {
        validators: ((v: unknown) => string | undefined)[]
      }
      const latValidator = config.validators[config.validators.length - 1]
      const actual = latValidator(input)
      const expected = 'Invalid lat format'

      assert.strictEqual(actual, expected)
    })

    it('should return property with required true', () => {
      const prop = LatProperty()
      const config = prop.getConfig() as { required?: boolean }

      assert.strictEqual(config.required, true)
    })
  })

  describe('#LonProperty()', () => {
    it('should return property whose validator returns undefined for valid lon string', () => {
      const input = '-122.419416'

      const prop = LonProperty()
      const config = prop.getConfig() as {
        validators: ((v: unknown) => string | undefined)[]
      }
      const lonValidator = config.validators[config.validators.length - 1]
      const actual = lonValidator(input)
      const expected = undefined

      assert.strictEqual(actual, expected)
    })

    it('should return property whose validator returns error message for invalid lon string', () => {
      const input = '181'

      const prop = LonProperty()
      const config = prop.getConfig() as {
        validators: ((v: unknown) => string | undefined)[]
      }
      const lonValidator = config.validators[config.validators.length - 1]
      const actual = lonValidator(input)
      const expected = 'Invalid lon format'

      assert.strictEqual(actual, expected)
    })

    it('should return property with required true', () => {
      const prop = LonProperty()
      const config = prop.getConfig() as { required?: boolean }

      assert.strictEqual(config.required, true)
    })
  })

  describe('#LatIntProperty()', () => {
    it('should return property with minValue GEO_LAT_INT_MIN', () => {
      const prop = LatIntProperty()
      const config = prop.getConfig() as { minValue?: number }

      const actual = config.minValue
      const expected = GEO_LAT_INT_MIN

      assert.strictEqual(actual, expected)
    })

    it('should return property with maxValue GEO_LAT_INT_MAX', () => {
      const prop = LatIntProperty()
      const config = prop.getConfig() as { maxValue?: number }

      const actual = config.maxValue
      const expected = GEO_LAT_INT_MAX

      assert.strictEqual(actual, expected)
    })

    it('should return property with required true', () => {
      const prop = LatIntProperty()
      const config = prop.getConfig() as { required?: boolean }

      const actual = config.required
      const expected = true

      assert.strictEqual(actual, expected)
    })
  })

  describe('#LonIntProperty()', () => {
    it('should return property with minValue GEO_LON_INT_MIN', () => {
      const prop = LonIntProperty()
      const config = prop.getConfig() as { minValue?: number }

      const actual = config.minValue
      const expected = GEO_LON_INT_MIN

      assert.strictEqual(actual, expected)
    })

    it('should return property with maxValue GEO_LON_INT_MAX', () => {
      const prop = LonIntProperty()
      const config = prop.getConfig() as { maxValue?: number }

      const actual = config.maxValue
      const expected = GEO_LON_INT_MAX

      assert.strictEqual(actual, expected)
    })

    it('should return property with required true', () => {
      const prop = LonIntProperty()
      const config = prop.getConfig() as { required?: boolean }

      const actual = config.required
      const expected = true

      assert.strictEqual(actual, expected)
    })
  })
})
