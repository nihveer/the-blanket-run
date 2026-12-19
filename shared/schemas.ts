import { z } from 'zod'
import { ITEM_TYPES, PRIORITIES } from './domain/types'

/**
 * Request schemas. Used by the Lambda for authority and by the UI forms for usability.
 * Every object is strict: unknown keys are rejected rather than ignored.
 */
const id = z.uuid()
const itemType = z.enum(ITEM_TYPES)
const priority = z.enum(PRIORITIES)
const note = z
  .string()
  .trim()
  .max(140, 'Keep the note under 140 characters.')
  .refine((s) => !/[<>]/.test(s), 'Notes are plain text.')

export const claimCreateSchema = z.strictObject({
  bundleId: id,
  needId: id,
  idempotencyKey: z.string().min(8).max(64),
})

export const needCreateSchema = z.strictObject({
  shelterId: id,
  itemType,
  priority,
  requested: z.int().min(1).max(500),
  note: note.optional(),
})

export const needPatchSchema = z
  .strictObject({
    expectedVersion: z.int().min(1),
    requested: z.int().min(0).max(500).optional(),
    priority: priority.optional(),
    cancel: z.boolean().optional(),
    dryRun: z.boolean().optional(),
  })
  .refine((v) => v.requested !== undefined || v.priority !== undefined || v.cancel === true, {
    message: 'Change the quantity, the priority, or cancel the need.',
  })

export const bundleCreateSchema = z.strictObject({
  pointId: id,
  itemType,
  quantity: z.int().min(1).max(20),
})

export const bundleRetireSchema = z.strictObject({ expectedVersion: z.int().min(1) })

export const redirectSchema = z.strictObject({ targetNeedId: id })

export const resetDemoSchema = z.strictObject({ confirm: z.literal('RESET DEMO DATA') })

export const raceLabSchema = z.strictObject({
  bundleId: id,
  needId: id,
  attempts: z.int().min(2).max(10),
})

export const pageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(25),
  cursor: z.string().max(2048).optional(),
})

export type ClaimCreate = z.infer<typeof claimCreateSchema>
export type NeedCreate = z.infer<typeof needCreateSchema>
export type NeedPatch = z.infer<typeof needPatchSchema>
export type BundleCreate = z.infer<typeof bundleCreateSchema>
export type RaceLabInput = z.infer<typeof raceLabSchema>
