import { assert } from 'chai'
import { GeoNamespace } from '../../../src/types.js'
import { schema } from '../../../src/cleanup/config.js'

describe('/src/cleanup/config.ts', () => {
  describe('#schema', () => {
    it('should pass when cleanup config slice is omitted', () => {
      const actual = schema.safeParse({
        environment: 'test',
        systemName: 'test-system',
      })
      assert.isTrue(actual.success)
    })

    it('should pass when batchSize and additionalShapeCleanupModels are valid', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Cleanup]: {
          batchSize: 50,
          additionalShapeCleanupModels: [
            'myDomain.ServiceAreas',
            '@org/pkg.CustomShapes',
          ],
        },
      })
      assert.isTrue(actual.success)
    })

    it('should fail when batchSize is not a positive integer', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Cleanup]: {
          batchSize: 0,
        },
      })
      assert.isFalse(actual.success)
    })

    it('should fail when additionalShapeCleanupModels entry is missing domain.PluralName separator', () => {
      const actual = schema.safeParse({
        [GeoNamespace.Cleanup]: {
          additionalShapeCleanupModels: ['InvalidModelWithoutDot'],
        },
      })
      assert.isFalse(actual.success)
    })
  })
})
