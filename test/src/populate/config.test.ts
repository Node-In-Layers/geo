import { assert } from 'chai'
import { GeoNamespace } from '../../../src/types.js'
import { schema } from '../../../src/populate/config.js'

describe('/src/populate/config.ts', () => {
  describe('#schema', () => {
    it('should pass when populate config slice is omitted', () => {
      const actual = schema.safeParse({
        environment: 'test',
        systemName: 'test-system',
      })
      assert.isTrue(actual.success)
    })

    it('should pass when countriesGeoJsonPath is provided', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Populate]: {
          countriesGeoJsonPath: '~/data/countries.geojson',
        },
      })
      assert.isTrue(actual.success)
    })

    it('should pass when zipcodeCsvPath and zipcodeCsvColumnMap are both provided', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Populate]: {
          countriesGeoJsonPath: '~/data/countries.geojson',
          zipcodeCsvPath: '~/data/us-zipcodes.csv',
          zipcodeCsvColumnMap: JSON.stringify({
            zip: 'zipcode',
            city: 'city',
            state: 'state',
          }),
        },
      })
      assert.isTrue(actual.success)
    })

    it('should fail when countriesGeoJsonPath is empty', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Populate]: {
          countriesGeoJsonPath: '',
        },
      })
      assert.isFalse(actual.success)
    })

    it('should fail when zipcodeCsvPath is set without zipcodeCsvColumnMap', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Populate]: {
          countriesGeoJsonPath: '~/data/countries.geojson',
          zipcodeCsvPath: '~/data/us-zipcodes.csv',
        },
      })
      assert.isFalse(actual.success)
    })
  })
})
