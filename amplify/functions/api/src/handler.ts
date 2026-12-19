import type { APIGatewayProxyHandler } from 'aws-lambda'
import { getActor } from './auth'
import { getConfig } from './config'
import { DomainError } from './errors'
import { corsHeaders, fail, ok, parseJsonBody } from './http'
import { logError, logRequest } from './logger'
import { buildRouter } from './routes'

const router = buildRouter()

export const handler: APIGatewayProxyHandler = async (event, context) => {
  const started = Date.now()
  const requestId = context.awsRequestId
  const route = `${event.httpMethod} ${event.path}`
  let headers: Record<string, string> = { 'Content-Type': 'application/json' }
  let actorId: string | undefined

  try {
    const config = getConfig()
    headers = corsHeaders(event.headers?.origin ?? event.headers?.Origin, config.allowedOrigins)

    const { handler: routeHandler, params } = router.match(event.httpMethod, event.path)
    const actor = getActor(event)
    actorId = actor.volunteerId

    const result = await routeHandler({
      actor,
      params,
      query: (event.queryStringParameters ?? {}) as Record<string, string>,
      body: event.httpMethod === 'GET' ? {} : parseJsonBody(event.body),
    })

    const durationMs = Date.now() - started
    logRequest({ requestId, route, status: result.status ?? 200, durationMs, actorId })
    return ok(result.data, { requestId, durationMs, trace: result.trace }, headers, result.status)
  } catch (err) {
    const durationMs = Date.now() - started
    if (err instanceof DomainError) {
      logRequest({ requestId, route, status: err.status, durationMs, actorId, code: err.code })
      const trace = Array.isArray(err.details?.trace) ? err.details.trace : undefined
      return fail(err, { requestId, durationMs, trace }, headers)
    }
    // Unexpected: full detail goes to CloudWatch only; the browser gets a generic message.
    logError(requestId, err)
    logRequest({ requestId, route, status: 500, durationMs, actorId, code: 'INTERNAL' })
    return fail(
      new DomainError('INTERNAL', 'Something went wrong on our side. Please try again.'),
      { requestId },
      headers,
    )
  }
}
