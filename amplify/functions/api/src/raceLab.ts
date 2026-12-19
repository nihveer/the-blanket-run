import { randomUUID } from 'node:crypto'
import type { RaceLabInput } from '../../../../shared/schemas'
import type { Actor } from './auth'
import { createClaim, mkEvent, releaseClaim } from './claims'
import type { ClaimResult, TraceStep } from './claims'
import { getConfig } from './config'
import { DomainError } from './errors'
import { eventItem } from './keys'
import * as repo from './repo'
import { getStore } from './store'

export interface RaceOutcome {
  racer: string
  outcome: 'WON' | 'REJECTED'
  code: string
  latencyMs: number
}

/** The condition the transaction puts on the bundle, shown to the audience verbatim. */
export const RACE_CONDITION = "status = 'AVAILABLE' AND version = :readVersion"

const racerActor = (n: number): Actor => ({
  volunteerId: `racer-${n}`,
  name: `Racer ${n}`,
  isCoordinator: false,
})

/**
 * Fires `attempts` simultaneous claims for one bundle at the real table, reports who won, then
 * releases the winner so the demo data is exactly as it was. Coordinators only, demo mode only.
 */
export async function runRaceLab(actor: Actor, input: RaceLabInput): Promise<ClaimResult> {
  if (!getConfig().demoMode) {
    throw new DomainError('FORBIDDEN', 'The Race Lab is disabled in this environment.')
  }
  const [bundle, need] = await Promise.all([
    repo.getBundle(input.bundleId),
    repo.getNeed(input.needId),
  ])
  if (!bundle) throw new DomainError('NOT_FOUND', 'That bundle does not exist.')
  if (!need) throw new DomainError('NOT_FOUND', 'That shelter need does not exist.')
  if (bundle.status !== 'AVAILABLE') {
    throw new DomainError('BUNDLE_NOT_AVAILABLE', 'Pick a bundle that is still available.')
  }

  const started = Date.now()
  const racers = Array.from({ length: input.attempts }, (_, i) => racerActor(i + 1))
  const settled = await Promise.all(
    racers.map(async (racer) => {
      const t0 = Date.now()
      try {
        const res = await createClaim(
          racer,
          {
            bundleId: input.bundleId,
            needId: input.needId,
            idempotencyKey: `race-${randomUUID()}`,
          },
          { isSimulation: true },
        )
        return { racer, res, code: 'CLAIMED', trace: undefined, latencyMs: Date.now() - t0 }
      } catch (err) {
        const code = err instanceof DomainError ? err.code : 'INTERNAL'
        const trace =
          err instanceof DomainError ? (err.details?.trace as TraceStep[] | undefined) : undefined
        return { racer, res: undefined, code, trace, latencyMs: Date.now() - t0 }
      }
    }),
  )

  const results: RaceOutcome[] = settled.map((s) => ({
    racer: s.racer.name,
    outcome: s.res ? 'WON' : 'REJECTED',
    code: s.code,
    latencyMs: s.latencyMs,
  }))

  // Restore the demo: release every simulated claim that won (normally exactly one).
  const winners = settled.filter((s) => s.res)
  let released = 0
  for (const w of winners) {
    const claimId = String((w.res!.data.claim as { claimId: string }).claimId)
    try {
      await releaseClaim(w.racer, claimId, { isSimulation: true })
      released += 1
    } catch {
      // Leave it for the coordinator to release from the run board; report it below.
    }
  }

  const rejected = results.length - winners.length
  const now = new Date().toISOString()
  await getStore().putMany([
    eventItem(
      mkEvent(
        'RACE_LAB_RUN',
        actor,
        `🧪 Simulation · ${actor.name} fired ${input.attempts} simultaneous claims on ${bundle.label}: ${winners.length} won, ${rejected} rejected.${released === winners.length ? ' The winning claim was released.' : ' A simulated claim is still held; release it from the run board.'}`,
        { bundleId: bundle.bundleId, needId: need.needId },
        now,
      ),
    ),
  ])

  // One representative failure trace, so the "Under the hood" panel can show the failed item.
  const sample = settled.find((s) => !s.res && s.trace?.length)
  const trace: TraceStep[] = [
    {
      kind: 'outcome',
      title: `${input.attempts} concurrent claims → ${winners.length} won, ${rejected} rejected`,
      detail: `Each racer ran its own TransactWriteItems; the bundle write is guarded by ${RACE_CONDITION}.`,
      status: winners.length === 1 ? 'ok' : 'failed',
    },
    ...(sample?.trace ?? []),
  ]

  return {
    status: 200,
    trace,
    data: {
      bundleLabel: bundle.label,
      attempts: input.attempts,
      results,
      winners: winners.length,
      rejected,
      winnerReleased: released === winners.length,
      condition: RACE_CONDITION,
      totalMs: Date.now() - started,
    },
  }
}
