import { z } from 'zod'
import { EntityBaseSchema } from './base'

export const InfrastructureSchema = EntityBaseSchema.extend({
  entityType: z.literal('infrastructure'),
  builtBy: z.string().optional(),
  builtYear: z.number().optional(),
  infraType: z.string().optional(),
  /** where to look at it: the Wall and the Appian Way lie in no city */
  coordinates: z.object({ lat: z.number(), lng: z.number() }).optional(),
})
