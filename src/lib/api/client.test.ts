import { apiRequest } from './client'
import { ApiError, friendlyMessage } from './errors'

vi.mock('../amplify', () => ({
  apiConfig: { endpoint: 'https://api.example/prod/', region: 'ap-south-1', apiName: 'x' },
}))
vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { idToken: { toString: () => 'id-token' } } }),
}))

const respond = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

afterEach(() => vi.restoreAllMocks())

describe('apiRequest', () => {
  it('sends the ID token and unwraps the data envelope', async () => {
    const spy = respond(200, { data: { ok: true }, meta: { requestId: 'r1' } })
    const res = await apiRequest<{ ok: boolean }>('GET', '/health')
    expect(res.data.ok).toBe(true)
    expect(res.meta.requestId).toBe('r1')
    const [url, init] = spy.mock.calls[0]!
    expect(String(url)).toBe('https://api.example/prod/health')
    expect((init as RequestInit).headers).toMatchObject({ Authorization: 'id-token' })
  })

  it('maps a 409 to a typed conflict error with the server message', async () => {
    respond(409, {
      error: { code: 'BUNDLE_NOT_AVAILABLE', message: 'Asha just claimed B-301.' },
      meta: { requestId: 'r2' },
    })
    const err = await apiRequest('POST', '/claims', { body: {} }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).isConflict).toBe(true)
    expect((err as ApiError).code).toBe('BUNDLE_NOT_AVAILABLE')
    expect((err as ApiError).requestId).toBe('r2')
    expect(friendlyMessage(err)).toBe('Asha just claimed B-301.')
  })

  it('reports network failures without leaking details', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const err = await apiRequest('GET', '/me').catch((e: unknown) => e)
    expect((err as ApiError).code).toBe('NETWORK')
    expect(friendlyMessage(new Error('boom'))).toMatch(/could not reach the server/i)
  })

  it('uses distinct wording for 403 and 5xx', () => {
    expect(friendlyMessage(new ApiError('FORBIDDEN', 'x', 403))).toBe(
      'Only coordinators can do that.',
    )
    expect(friendlyMessage(new ApiError('INTERNAL', 'x', 500))).toMatch(/our side/i)
  })
})
