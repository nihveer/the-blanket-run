import type { APIGatewayProxyEvent } from 'aws-lambda'
import { DomainError } from './errors'

export interface Actor {
  volunteerId: string
  name: string
  isCoordinator: boolean
}

/** The groups claim arrives as "A,B", "[A B]" or a JSON-ish list depending on the proxy. */
export function parseGroups(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String)
  if (typeof raw !== 'string') return []
  return raw
    .replace(/^\[|\]$/g, '')
    .split(/[,\s]+/)
    .map((g) => g.replace(/^"|"$/g, '').trim())
    .filter(Boolean)
}

/** Identity comes only from the verified Cognito token claims, never from the request body. */
export function getActor(event: Pick<APIGatewayProxyEvent, 'requestContext'>): Actor {
  const claims = event.requestContext?.authorizer?.claims as Record<string, unknown> | undefined
  const sub = claims?.sub
  if (typeof sub !== 'string' || !sub) {
    throw new DomainError('UNAUTHENTICATED', 'Please sign in to continue.')
  }
  const fullName = typeof claims?.name === 'string' ? claims.name : ''
  const firstName = fullName.trim().split(/\s+/)[0] || 'Volunteer'
  return {
    volunteerId: sub,
    name: firstName,
    isCoordinator: parseGroups(claims?.['cognito:groups']).includes('COORDINATORS'),
  }
}

export function requireCoordinator(actor: Actor): void {
  if (!actor.isCoordinator) {
    throw new DomainError('FORBIDDEN', 'Only coordinators can do this.')
  }
}
