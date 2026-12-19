import type { APIGatewayProxyResult } from 'aws-lambda'
import { DomainError } from './errors'

export interface Meta {
  requestId: string
  durationMs: number
  trace?: unknown[]
}

/** Echo the Origin only when it is on the allow-list. Never `*`. */
export function corsHeaders(origin: string | undefined, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Vary: 'Origin',
  }
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Headers'] = 'Authorization,Content-Type,Idempotency-Key'
    headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,DELETE,OPTIONS'
  }
  return headers
}

export function ok(
  data: unknown,
  meta: Meta,
  headers: Record<string, string>,
  status = 200,
): APIGatewayProxyResult {
  return { statusCode: status, headers, body: JSON.stringify({ data, meta }) }
}

export function fail(
  err: DomainError,
  meta: Pick<Meta, 'requestId'> & Partial<Meta>,
  headers: Record<string, string>,
): APIGatewayProxyResult {
  return {
    statusCode: err.status,
    headers,
    body: JSON.stringify({
      error: { code: err.code, message: err.message, details: err.details ?? {} },
      meta,
    }),
  }
}

export function parseJsonBody(raw: string | null | undefined): unknown {
  if (!raw) return {}
  if (raw.length > 4096) {
    throw new DomainError('VALIDATION_FAILED', 'Request body is too large.')
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new DomainError('VALIDATION_FAILED', 'Request body is not valid JSON.')
  }
}
