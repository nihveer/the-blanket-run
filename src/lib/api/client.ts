import { fetchAuthSession } from 'aws-amplify/auth'
import { apiConfig } from '../amplify'
import { ApiError } from './errors'

export interface ApiMeta {
  requestId: string
  durationMs?: number
  trace?: unknown[]
}

export interface ApiResponse<T> {
  data: T
  meta: ApiMeta
}

interface Envelope<T> {
  data?: T
  error?: { code: string; message: string; details?: Record<string, unknown> }
  meta?: ApiMeta
}

/** Optional observer, used by the "Under the hood" panel in a later phase. */
type Listener = (call: { method: string; path: string; status: number; meta?: ApiMeta }) => void
const listeners = new Set<Listener>()
export function onApiCall(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  options: { body?: unknown; query?: Record<string, string | undefined> } = {},
): Promise<ApiResponse<T>> {
  if (!apiConfig) {
    throw new ApiError('NOT_CONFIGURED', 'The backend is not configured yet.', 0)
  }
  const session = await fetchAuthSession()
  const token = session.tokens?.idToken?.toString()
  if (!token) throw new ApiError('UNAUTHENTICATED', 'Please sign in to continue.', 401)

  const url = new URL(path.replace(/^\//, ''), apiConfig.endpoint)
  for (const [k, v] of Object.entries(options.query ?? {})) {
    if (v !== undefined && v !== '') url.searchParams.set(k, v)
  }

  let res: Response
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: token,
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('NETWORK', 'Could not reach the server. Check your connection.', 0)
  }

  let envelope: Envelope<T> | undefined
  try {
    envelope = (await res.json()) as Envelope<T>
  } catch {
    envelope = undefined
  }
  listeners.forEach((fn) => fn({ method, path, status: res.status, meta: envelope?.meta }))

  if (!res.ok || !envelope || envelope.data === undefined) {
    const e = envelope?.error
    throw new ApiError(
      e?.code ?? 'INTERNAL',
      e?.message ?? 'Unexpected response from the server.',
      res.status,
      envelope?.meta?.requestId,
      e?.details,
    )
  }
  return { data: envelope.data, meta: envelope.meta ?? { requestId: 'unknown' } }
}
