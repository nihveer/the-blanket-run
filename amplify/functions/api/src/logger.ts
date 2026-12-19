/** Structured JSON logs. Fields are whitelisted so tokens, emails and event bodies never leak. */
export interface LogFields {
  requestId: string
  route: string
  status: number
  durationMs: number
  actorId?: string
  code?: string
}

export function logRequest(fields: LogFields): void {
  console.log(JSON.stringify({ level: fields.status >= 500 ? 'error' : 'info', ...fields }))
}

export function logError(requestId: string, err: unknown): void {
  const e = err instanceof Error ? err : new Error(String(err))
  console.error(JSON.stringify({ level: 'error', requestId, name: e.name, message: e.message }))
}
