// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { getActor, parseGroups, requireCoordinator } from './auth'
import { getConfig } from './config'
import { DomainError } from './errors'
import { corsHeaders, parseJsonBody } from './http'
import { Router } from './router'

const eventWith = (claims?: Record<string, unknown>) =>
  ({ requestContext: { authorizer: claims ? { claims } : undefined } }) as never

describe('router', () => {
  const router = new Router()
    .add('GET', '/claims/:id', () => ({ data: 'get' }))
    .add('POST', '/claims/:id/pickup', () => ({ data: 'pickup' }))

  it('matches params', () => {
    expect(router.match('GET', '/claims/abc').params).toEqual({ id: 'abc' })
    expect(router.match('POST', '/claims/abc/pickup').params).toEqual({ id: 'abc' })
  })

  it('404s on unknown paths and 405s on wrong methods', () => {
    expect(() => router.match('GET', '/nope')).toThrowError(DomainError)
    try {
      router.match('DELETE', '/claims/abc')
    } catch (e) {
      expect((e as DomainError).status).toBe(405)
    }
    try {
      router.match('GET', '/nope')
    } catch (e) {
      expect((e as DomainError).status).toBe(404)
    }
  })
})

describe('auth', () => {
  it('parses group claims in every shape', () => {
    expect(parseGroups('COORDINATORS')).toEqual(['COORDINATORS'])
    expect(parseGroups('[COORDINATORS OTHER]')).toEqual(['COORDINATORS', 'OTHER'])
    expect(parseGroups('["A","B"]')).toEqual(['A', 'B'])
    expect(parseGroups(['A'])).toEqual(['A'])
    expect(parseGroups(undefined)).toEqual([])
  })

  it('derives identity only from token claims and uses the first name', () => {
    const actor = getActor(
      eventWith({ sub: 'u-1', name: 'Priya Sharma', 'cognito:groups': '[COORDINATORS]' }),
    )
    expect(actor).toEqual({ volunteerId: 'u-1', name: 'Priya', isCoordinator: true })
  })

  it('rejects missing claims with UNAUTHENTICATED', () => {
    expect(() => getActor(eventWith())).toThrowError(/sign in/i)
  })

  it('403s a volunteer on coordinator-only actions', () => {
    const volunteer = getActor(eventWith({ sub: 'u-2', name: 'Asha' }))
    expect(volunteer.isCoordinator).toBe(false)
    expect(() => requireCoordinator(volunteer)).toThrowError(DomainError)
  })
})

describe('http', () => {
  it('echoes only allow-listed origins and never uses a wildcard', () => {
    const allowed = ['http://localhost:5173']
    expect(corsHeaders('http://localhost:5173', allowed)['Access-Control-Allow-Origin']).toBe(
      'http://localhost:5173',
    )
    expect(
      corsHeaders('https://evil.example', allowed)['Access-Control-Allow-Origin'],
    ).toBeUndefined()
    expect(corsHeaders(undefined, allowed)['Access-Control-Allow-Origin']).toBeUndefined()
  })

  it('rejects malformed and oversized JSON bodies with a 400', () => {
    expect(() => parseJsonBody('{not json')).toThrowError(/not valid JSON/)
    expect(() => parseJsonBody('x'.repeat(5000))).toThrowError(/too large/)
    expect(parseJsonBody('')).toEqual({})
  })
})

describe('config', () => {
  it('requires TABLE_NAME and parses origins', () => {
    expect(() => getConfig({})).toThrowError(/TABLE_NAME/)
    const cfg = getConfig({ TABLE_NAME: 't', ALLOWED_ORIGINS: 'a, b', DEMO_MODE: 'true' })
    expect(cfg).toEqual({ tableName: 't', allowedOrigins: ['a', 'b'], demoMode: true })
  })
})
