import { randomUUID } from 'node:crypto'
import { assertBundleTransition } from '../../../../shared/domain/stateMachines'
import { ITEM_LABEL } from '../../../../shared/domain/types'
import type { Bundle } from '../../../../shared/domain/types'
import type { BundleCreate } from '../../../../shared/schemas'
import type { Actor } from './auth'
import { requireCoordinator } from './auth'
import { mkEvent, transactionTrace } from './claims'
import type { ClaimResult } from './claims'
import { DomainError } from './errors'
import { bundleItem } from './keys'
import { eventOp } from './lifecycle'
import * as repo from './repo'
import { getStore } from './store'
import { TransactionCancelled } from './tx'
import type { TxOp } from './tx'

/** Labels look like B-101: the hundreds digit groups a collection point's bundles. */
function nextLabel(existing: Bundle[], attempt: number): string {
  const nums = existing
    .map((b) => Number(/^B-(\d+)$/.exec(b.label)?.[1]))
    .filter((n) => Number.isInteger(n))
  const base = nums.length ? Math.max(...nums) : 900 + Math.floor(Math.random() * 90)
  return `B-${base + 1 + attempt}`
}

export async function createBundle(actor: Actor, input: BundleCreate): Promise<ClaimResult> {
  requireCoordinator(actor)
  const point = await repo.getPoint(input.pointId)
  if (!point) throw new DomainError('NOT_FOUND', 'That collection point does not exist.')
  const existing = await repo.listBundlesAtPoint(point.pointId)

  for (let attempt = 0; attempt < 4; attempt++) {
    const now = new Date().toISOString()
    const bundle: Bundle = {
      bundleId: randomUUID(),
      label: nextLabel(existing, attempt),
      pointId: point.pointId,
      itemType: input.itemType,
      quantity: input.quantity,
      status: 'AVAILABLE',
      version: 1,
      createdAt: now,
      updatedAt: now,
    }
    const ops: TxOp[] = [
      // A label reservation keeps labels unique even if two coordinators add bundles at once.
      {
        kind: 'put',
        label: `label ${bundle.label}`,
        item: {
          PK: `LABEL#${bundle.label}`,
          SK: 'META',
          entityType: 'LABEL',
          bundleId: bundle.bundleId,
        },
        when: [{ attr: 'PK', op: 'notExists' }],
      },
      {
        kind: 'put',
        label: `bundle ${bundle.label} (new, AVAILABLE)`,
        item: bundleItem(bundle),
        when: [{ attr: 'PK', op: 'notExists' }],
      },
      eventOp(
        mkEvent(
          'BUNDLE_CREATED',
          actor,
          `${bundle.label} (${bundle.quantity} ${ITEM_LABEL[bundle.itemType]}) was packed at ${point.name}.`,
          { bundleId: bundle.bundleId },
          now,
        ),
      ),
    ]
    try {
      await getStore().transact(ops)
      return { status: 201, trace: transactionTrace(ops), data: { bundle } }
    } catch (err) {
      if (!(err instanceof TransactionCancelled) || err.failedIndex !== 0) throw err
      // Label taken: try the next number.
    }
  }
  throw new DomainError('VERSION_CONFLICT', 'Could not pick a free bundle label. Please try again.')
}

export async function retireBundle(
  actor: Actor,
  bundleId: string,
  expectedVersion: number,
): Promise<ClaimResult> {
  requireCoordinator(actor)
  const bundle = await repo.getBundle(bundleId)
  if (!bundle) throw new DomainError('NOT_FOUND', 'That bundle does not exist.')
  assertBundleTransition(bundle.status, 'RETIRED') // a reserved or moving bundle cannot be retired
  if (bundle.version !== expectedVersion) {
    throw new DomainError('VERSION_CONFLICT', undefined, { currentVersion: bundle.version })
  }
  const now = new Date().toISOString()
  const retired: Bundle = {
    ...bundle,
    status: 'RETIRED',
    version: bundle.version + 1,
    updatedAt: now,
  }
  const ops: TxOp[] = [
    {
      kind: 'put',
      label: `bundle ${bundle.label} -> RETIRED`,
      item: bundleItem(retired),
      when: [
        { attr: 'status', op: 'eq', value: 'AVAILABLE' },
        { attr: 'version', op: 'eq', value: bundle.version },
      ],
    },
    eventOp(mkEvent('BUNDLE_RETIRED', actor, `${bundle.label} was retired.`, { bundleId }, now)),
  ]
  try {
    await getStore().transact(ops)
  } catch (err) {
    if (!(err instanceof TransactionCancelled)) throw err
    const fresh = await repo.getBundle(bundleId)
    if (fresh && fresh.status !== 'AVAILABLE') assertBundleTransition(fresh.status, 'RETIRED')
    throw new DomainError('VERSION_CONFLICT', undefined, {
      trace: transactionTrace(ops, err.failedIndex),
    })
  }
  return { status: 200, trace: transactionTrace(ops), data: { bundle: retired } }
}
