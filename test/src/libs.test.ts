import { describe, it } from 'mocha'
import { assert } from 'chai'
import {
  getForeignKeyProperty,
  getModelIdProperty,
} from '../../src/libs-internal.js'
import {
  LatProperty,
  LonProperty,
  LatIntProperty,
  LonIntProperty,
} from '../../src/libs.js'
import { GeoConfig, GeoNamespace, ForeignKeyDataType } from '../../src/types.js'
import {
  PropertyType,
  IntegerProperty,
  TextProperty,
  PrimaryKeyUuidProperty,
  type ModelType,
} from 'functional-models'
import type { CommonContext } from '@node-in-layers/core'
import {
  GEO_LAT_INT_MIN,
  GEO_LAT_INT_MAX,
  GEO_LON_INT_MIN,
  GEO_LON_INT_MAX,
} from '../../src/core/types.js'

describe('/src/libs.ts', () => {
  describe('#getModelIdProperty()', () => {
    it('should return IntegerProperty when context config modelIdPropertyType is Integer', () => {
      const input: CommonContext<GeoConfig> = {
        config: {
          [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.Integer },
        } as unknown as GeoConfig,
      } as CommonContext<GeoConfig>

      const actual = getModelIdProperty(input)
      const expected = IntegerProperty

      assert.strictEqual(actual, expected)
    })

    it('should return TextProperty when context config modelIdPropertyType is Text', () => {
      const input: CommonContext<GeoConfig> = {
        config: {
          [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.Text },
        } as unknown as GeoConfig,
      } as CommonContext<GeoConfig>

      const actual = getModelIdProperty(input)
      const expected = TextProperty

      assert.strictEqual(actual, expected)
    })

    it('should return PrimaryKeyUuidProperty when context config modelIdPropertyType is UniqueId', () => {
      const input: CommonContext<GeoConfig> = {
        config: {
          [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.UniqueId },
        } as unknown as GeoConfig,
      } as CommonContext<GeoConfig>

      const actual = getModelIdProperty(input)
      const expected = PrimaryKeyUuidProperty

      assert.strictEqual(actual, expected)
    })

    it('should return PrimaryKeyUuidProperty when context config modelIdPropertyType is undefined', () => {
      const input: CommonContext<GeoConfig> = {
        config: { [GeoNamespace.Core]: {} } as unknown as GeoConfig,
      } as CommonContext<GeoConfig>

      const actual = getModelIdProperty(input)
      const expected = PrimaryKeyUuidProperty

      assert.strictEqual(actual, expected)
    })

    it('should throw when context config modelIdPropertyType is invalid', () => {
      const input = {
        config: {
          [GeoNamespace.Core]: { modelIdPropertyType: 'invalid' },
        },
      } as unknown as CommonContext<GeoConfig>

      assert.throws(
        () => getModelIdProperty(input),
        Error,
        'Invalid model id property type'
      )
    })
  })

  describe('#getForeignKeyProperty()', () => {
    it('should return property with dataType Uuid when config modelIdPropertyType is UniqueId', () => {
      const input = {
        context: {
          config: {
            [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.UniqueId },
          } as unknown as GeoConfig,
        } as CommonContext<GeoConfig>,
        model: (() => ({})) as unknown as ModelType<any>,
      }

      const actual = getForeignKeyProperty(input.context, input.model)
      const config = actual.getConfig() as { dataType: ForeignKeyDataType }

      assert.strictEqual(config.dataType, ForeignKeyDataType.Uuid)
    })

    it('should return property with dataType String when config modelIdPropertyType is Text', () => {
      const input = {
        context: {
          config: {
            [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.Text },
          } as unknown as GeoConfig,
        } as CommonContext<GeoConfig>,
        model: (() => ({})) as unknown as ModelType<any>,
      }

      const actual = getForeignKeyProperty(input.context, input.model)
      const config = actual.getConfig() as { dataType: ForeignKeyDataType }

      assert.strictEqual(config.dataType, ForeignKeyDataType.String)
    })

    it('should return property with dataType Integer when config modelIdPropertyType is Integer', () => {
      const input = {
        context: {
          config: {
            [GeoNamespace.Core]: { modelIdPropertyType: PropertyType.Integer },
          } as unknown as GeoConfig,
        } as CommonContext<GeoConfig>,
        model: (() => ({})) as unknown as ModelType<any>,
      }

      const actual = getForeignKeyProperty(input.context, input.model)
      const config = actual.getConfig() as { dataType: ForeignKeyDataType }

      assert.strictEqual(config.dataType, ForeignKeyDataType.Integer)
    })

    it('should merge optional config with dataType when config is provided', () => {
      const input = {
        context: {
          config: { [GeoNamespace.Core]: {} } as unknown as GeoConfig,
        } as CommonContext<GeoConfig>,
        model: (() => ({})) as unknown as ModelType<any>,
        config: { required: false },
      }

      const actual = getForeignKeyProperty(
        input.context,
        input.model,
        input.config
      )
      const cfg = actual.getConfig() as {
        dataType: ForeignKeyDataType
        required?: boolean
      }

      assert.strictEqual(cfg.dataType, ForeignKeyDataType.Uuid)
      assert.strictEqual(cfg.required, false)
    })

    it('should throw when context config modelIdPropertyType is invalid', () => {
      const input = {
        context: {
          config: {
            [GeoNamespace.Core]: { modelIdPropertyType: 'invalid' },
          } as unknown as GeoConfig,
        } as CommonContext<GeoConfig>,
        model: (() => ({})) as unknown as ModelType<any>,
      }

      assert.throws(
        () => getForeignKeyProperty(input.context, input.model),
        Error,
        'Invalid model id property type'
      )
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
