import { z } from 'zod'
import {
  bundleCreateSchema,
  bundleRetireSchema,
  claimCreateSchema,
  needCreateSchema,
  needPatchSchema,
  raceLabSchema,
  redirectSchema,
} from '../../../../shared/schemas'
import { createBundle, retireBundle } from './bundles'
import { createClaim, releaseClaim } from './claims'
import { deliverClaim, pickupClaim, redirectClaim, redirectOptions, returnClaim } from './lifecycle'
import { createNeed, patchNeed } from './needs'
import { runRaceLab } from './raceLab'
import { requireCoordinator } from './auth'
import type { Router } from './router'
import { validate } from './validate'

const uuid = z.uuid()

/** Every write route. Each handler is one conditional DynamoDB transaction (plus retries). */
export function addClaimRoutes(router: Router): void {
  router.add('POST', '/claims', async ({ actor, body }) =>
    createClaim(actor, validate(claimCreateSchema, body)),
  )
  router.add('POST', '/claims/:id/release', async ({ actor, params }) =>
    releaseClaim(actor, validate(uuid, params.id)),
  )
  router.add('POST', '/claims/:id/pickup', async ({ actor, params }) =>
    pickupClaim(actor, validate(uuid, params.id)),
  )
  router.add('POST', '/claims/:id/deliver', async ({ actor, params }) =>
    deliverClaim(actor, validate(uuid, params.id)),
  )
  router.add('GET', '/claims/:id/redirect-options', async ({ actor, params }) =>
    redirectOptions(actor, validate(uuid, params.id)),
  )
  router.add('POST', '/claims/:id/redirect', async ({ actor, params, body }) =>
    redirectClaim(actor, validate(uuid, params.id), validate(redirectSchema, body).targetNeedId),
  )
  router.add('POST', '/claims/:id/return', async ({ actor, params }) =>
    returnClaim(actor, validate(uuid, params.id)),
  )

  router.add('POST', '/admin/race-lab', async ({ actor, body }) => {
    requireCoordinator(actor)
    return runRaceLab(actor, validate(raceLabSchema, body))
  })

  router.add('POST', '/needs', async ({ actor, body }) => {
    requireCoordinator(actor)
    return createNeed(actor, validate(needCreateSchema, body))
  })
  router.add('PATCH', '/needs/:id', async ({ actor, params, body }) => {
    requireCoordinator(actor)
    return patchNeed(actor, validate(uuid, params.id), validate(needPatchSchema, body))
  })

  router.add('POST', '/bundles', async ({ actor, body }) => {
    requireCoordinator(actor)
    return createBundle(actor, validate(bundleCreateSchema, body))
  })
  router.add('POST', '/bundles/:id/retire', async ({ actor, params, body }) =>
    retireBundle(
      actor,
      validate(uuid, params.id),
      validate(bundleRetireSchema, body).expectedVersion,
    ),
  )
}
