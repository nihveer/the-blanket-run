/** Stable error codes shared by the Lambda (which emits them) and the UI (which explains them). */
export const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  ITEM_TYPE_MISMATCH: 400,
  NEED_BELOW_DELIVERED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  BUNDLE_NOT_AVAILABLE: 409,
  NEED_CAPACITY_EXCEEDED: 409,
  NEED_NOT_ACTIVE: 409,
  INVALID_TRANSITION: 409,
  VERSION_CONFLICT: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const

export type ErrorCode = keyof typeof ERROR_STATUS

/** Default user-facing wording. Handlers may override `message` with specifics. */
export const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'Some of the details are not valid. Please check and try again.',
  ITEM_TYPE_MISMATCH: 'That bundle holds a different kind of item than the shelter asked for.',
  NEED_BELOW_DELIVERED: 'Some of those items were already delivered, so the need cannot go lower.',
  UNAUTHENTICATED: 'Please sign in to continue.',
  FORBIDDEN: 'Only coordinators can do that.',
  NOT_FOUND: 'We could not find that.',
  METHOD_NOT_ALLOWED: 'That method is not allowed here.',
  BUNDLE_NOT_AVAILABLE:
    'This bundle was just claimed by another volunteer. The list is refreshed, so pick another run.',
  NEED_CAPACITY_EXCEEDED: 'The shelter no longer needs that many. The list is refreshed.',
  NEED_NOT_ACTIVE: 'That shelter need was cancelled or is already fulfilled.',
  INVALID_TRANSITION: 'That step is not allowed from the run’s current state.',
  VERSION_CONFLICT: 'This changed while you were editing. The latest numbers are loaded.',
  IDEMPOTENCY_KEY_REUSED: 'That request key was already used for a different request.',
  RATE_LIMITED: 'Slow down for a moment, then try again.',
  INTERNAL: 'Something went wrong on our side. Please try again.',
}

/** A business-rule or transport error. Never carries raw AWS error text. */
export class RuleError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details?: Record<string, unknown>

  constructor(code: ErrorCode, message?: string, details?: Record<string, unknown>) {
    super(message ?? DEFAULT_MESSAGE[code])
    this.name = 'RuleError'
    this.code = code
    this.status = ERROR_STATUS[code]
    this.details = details
  }
}
