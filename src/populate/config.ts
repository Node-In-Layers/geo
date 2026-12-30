import { z } from 'zod'
import { GeoNamespace } from '../types.js'
import type { PopulateConfigProps } from './types.js'

const populateConfigPropsSchema: z.ZodType<PopulateConfigProps> = z
  .object({
    countriesGeoJsonPath: z.string().min(1),
    zipcodeCsvPath: z.string().min(1).optional(),
    zipcodeCsvColumnMap: z.string().min(1).optional(),
  })
  .refine(
    val =>
      val.zipcodeCsvPath === undefined || val.zipcodeCsvColumnMap !== undefined,
    {
      message:
        'zipcodeCsvColumnMap is required when zipcodeCsvPath is provided',
      path: ['zipcodeCsvColumnMap'],
    }
  )

/**
 * Domain config schema for {@link GeoNamespace.Populate}.
 * Validates the post-globals system config against {@link PopulateDomainConfig}.
 */
export const schema = z.looseObject({
  [GeoNamespace.Populate]: populateConfigPropsSchema.optional(),
})
