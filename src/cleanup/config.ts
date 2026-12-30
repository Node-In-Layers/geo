import { z } from 'zod'
import { GeoNamespace } from '../types.js'
import type { CleanupConfig } from './types.js'

const modelSpecSchema = z
  .string()
  .min(1)
  .refine(
    spec => {
      const dotIdx = spec.lastIndexOf('.')
      return dotIdx > 0 && dotIdx < spec.length - 1
    },
    {
      message:
        'Each additionalShapeCleanupModels entry must be formatted as "domain.PluralName"',
    }
  )

const cleanupConfigSchema: z.ZodType<CleanupConfig> = z.object({
  batchSize: z.number().int().positive().optional(),
  additionalShapeCleanupModels: z.array(modelSpecSchema).optional(),
})

/**
 * Domain config schema for {@link GeoNamespace.Cleanup}.
 * Validates the post-globals system config against {@link CleanupDomainConfig}.
 */
export const schema = z.looseObject({
  [GeoNamespace.Cleanup]: cleanupConfigSchema.optional(),
})
