import { z } from 'zod'
import { claimCreateSchema } from '../../../../shared/schemas'
import { createClaim, releaseClaim } from './claims'
import type { Router } from './router'
import { validate } from './validate'

export function addClaimRoutes(router: Router): void {
  router.add('POST', '/claims', async ({ actor, body }) => {
    const input = validate(claimCreateSchema, body)
    const { data, status, trace } = await createClaim(actor, input)
    return { data, status, trace }
  })

  router.add('POST', '/claims/:id/release', async ({ actor, params }) => {
    const { data, status, trace } = await releaseClaim(actor, validate(z.uuid(), params.id))
    return { data, status, trace }
  })
}
