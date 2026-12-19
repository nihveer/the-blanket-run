/** Typed error for every non-2xx or network failure from the API. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly requestId?: string
  readonly details?: Record<string, unknown>

  constructor(
    code: string,
    message: string,
    status: number,
    requestId?: string,
    details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.requestId = requestId
    this.details = details
  }

  get isConflict(): boolean {
    return this.status === 409
  }
  get isUnauthenticated(): boolean {
    return this.status === 401
  }
  get isForbidden(): boolean {
    return this.status === 403
  }
}

/** Human wording for the status classes the UI treats distinctly. */
export function friendlyMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return 'Only coordinators can do that.'
    if (err.status === 429) return 'Slow down for a moment, then try again.'
    if (err.status >= 500) return 'Something went wrong on our side. Please try again.'
    return err.message
  }
  return 'Could not reach the server. Check your connection and try again.'
}
