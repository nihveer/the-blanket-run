import type { z } from 'zod'
import { DomainError } from './errors'

/** Parses untrusted input; any failure becomes a 400 with a safe, readable message. */
export function validate<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const issue = result.error.issues[0]
  const where = issue?.path.length ? ` (${issue.path.join('.')})` : ''
  throw new DomainError('VALIDATION_FAILED', `${issue?.message ?? 'Invalid input'}${where}`)
}
