import { DomainError } from './errors'
import type { Actor } from './auth'

export interface RouteContext {
  actor: Actor
  params: Record<string, string>
  query: Record<string, string>
  body: unknown
}

export interface RouteResult {
  data: unknown
  status?: number
  trace?: unknown[]
}

export type RouteHandler = (ctx: RouteContext) => Promise<RouteResult> | RouteResult

interface Route {
  method: string
  pattern: string[]
  handler: RouteHandler
}

/** A deliberately tiny matcher: `/claims/:id/pickup` style paths, exact method match. */
export class Router {
  private routes: Route[] = []

  add(method: string, path: string, handler: RouteHandler): this {
    this.routes.push({ method, pattern: split(path), handler })
    return this
  }

  match(method: string, path: string): { handler: RouteHandler; params: Record<string, string> } {
    const parts = split(path)
    let pathMatched = false
    for (const route of this.routes) {
      const params = matchParts(route.pattern, parts)
      if (!params) continue
      pathMatched = true
      if (route.method === method) return { handler: route.handler, params }
    }
    if (pathMatched) throw new DomainError('METHOD_NOT_ALLOWED', 'That method is not allowed here.')
    throw new DomainError('NOT_FOUND', 'That route does not exist.')
  }
}

function split(path: string): string[] {
  return path.split('/').filter(Boolean)
}

function matchParts(pattern: string[], parts: string[]): Record<string, string> | null {
  if (pattern.length !== parts.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i]!
    const part = parts[i]!
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(part)
    else if (p !== part) return null
  }
  return params
}
