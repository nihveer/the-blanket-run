import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import {
  BatchWriteCommand,
  GetCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import { getConfig } from './config'
import { getDb } from './db'
import { DomainError } from './errors'
import type { IndexName, Item } from './keys'
import { TransactionCancelled, compileConditions, compileUpdate } from './tx'
import type { TxOp } from './tx'

export interface QueryOptions {
  index: IndexName
  partition: string
  /** Optional sort-key prefix, e.g. `NEEDS_REVIEW#`. */
  skPrefix?: string
  /** Newest-first when false. Default true (ascending). */
  ascending?: boolean
  limit?: number
  cursor?: string
}

export interface Page {
  items: Item[]
  nextCursor?: string
}

/** The small surface the repositories need. Phase 5 adds transactions on top of the raw client. */
export interface Store {
  get(pk: string): Promise<Item | undefined>
  query(opts: QueryOptions): Promise<Page>
  /** All-or-nothing write. Throws `TransactionCancelled` when a condition fails. */
  transact(ops: TxOp[]): Promise<void>
  putMany(items: Item[]): Promise<void>
  /** Bounded wipe used only by the guarded demo reset. */
  deleteAll(): Promise<number>
}

const PAGE_CAP = 100

export function encodeCursor(key: Record<string, unknown> | undefined): string | undefined {
  return key ? Buffer.from(JSON.stringify(key)).toString('base64url') : undefined
}

export function decodeCursor(cursor: string | undefined): Record<string, unknown> | undefined {
  if (!cursor) return undefined
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // fall through
  }
  throw new DomainError('VALIDATION_FAILED', 'That page cursor is not valid.')
}

/** DynamoDB rejects empty name/value maps, so omit them. */
function nonEmpty<T extends object>(map: T): T | undefined {
  return Object.keys(map).length > 0 ? map : undefined
}

export class DynamoStore implements Store {
  private get table() {
    return getConfig().tableName
  }

  async get(pk: string): Promise<Item | undefined> {
    const res = await getDb().send(
      new GetCommand({ TableName: this.table, Key: { PK: pk, SK: 'META' }, ConsistentRead: true }),
    )
    return res.Item as Item | undefined
  }

  async query(opts: QueryOptions): Promise<Page> {
    const pkAttr = `${opts.index}PK`
    const skAttr = `${opts.index}SK`
    const names: Record<string, string> = { '#pk': pkAttr }
    const values: Record<string, unknown> = { ':pk': opts.partition }
    let cond = '#pk = :pk'
    if (opts.skPrefix) {
      names['#sk'] = skAttr
      values[':sk'] = opts.skPrefix
      cond += ' AND begins_with(#sk, :sk)'
    }
    const res = await getDb().send(
      new QueryCommand({
        TableName: this.table,
        IndexName: opts.index,
        KeyConditionExpression: cond,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ScanIndexForward: opts.ascending ?? true,
        Limit: Math.min(opts.limit ?? PAGE_CAP, PAGE_CAP),
        ExclusiveStartKey: decodeCursor(opts.cursor),
      }),
    )
    return {
      items: (res.Items ?? []) as Item[],
      nextCursor: encodeCursor(res.LastEvaluatedKey),
    }
  }

  async transact(ops: TxOp[]): Promise<void> {
    const TableName = this.table
    const items = ops.map((op) => {
      const cond = compileConditions(op.when)
      if (op.kind === 'put') {
        return {
          Put: {
            TableName,
            Item: op.item,
            ConditionExpression: cond.expression,
            ExpressionAttributeNames: nonEmpty(cond.names),
            ExpressionAttributeValues: nonEmpty(cond.values),
          },
        }
      }
      const upd = compileUpdate(op.add, op.set)
      return {
        Update: {
          TableName,
          Key: { PK: op.pk, SK: 'META' },
          UpdateExpression: upd.expression,
          ConditionExpression: cond.expression,
          ExpressionAttributeNames: nonEmpty({ ...cond.names, ...upd.names }),
          ExpressionAttributeValues: nonEmpty({ ...cond.values, ...upd.values }),
        },
      }
    })
    try {
      await getDb().send(new TransactWriteCommand({ TransactItems: items }))
    } catch (err) {
      if (err instanceof TransactionCanceledException) {
        const reasons = err.CancellationReasons ?? []
        const failedIndex = reasons.findIndex((r) => r.Code && r.Code !== 'None')
        const code = reasons[failedIndex]?.Code
        // ConditionalCheckFailed is a real rule failure; TransactionConflict means another
        // transaction was touching the same item, so a retry can legitimately succeed.
        const kind = code === 'ConditionalCheckFailed' ? 'condition' : 'conflict'
        throw new TransactionCancelled(failedIndex, kind)
      }
      throw err
    }
  }

  async putMany(items: Item[]): Promise<void> {
    for (let i = 0; i < items.length; i += 25) {
      let pending: Item[] = items.slice(i, i + 25)
      for (let attempt = 0; pending.length > 0 && attempt < 5; attempt++) {
        const res = await getDb().send(
          new BatchWriteCommand({
            RequestItems: { [this.table]: pending.map((Item) => ({ PutRequest: { Item } })) },
          }),
        )
        pending = (res.UnprocessedItems?.[this.table] ?? []).map((r) => r.PutRequest!.Item as Item)
      }
      if (pending.length > 0) throw new Error('DynamoDB left items unprocessed after retries')
    }
  }

  async deleteAll(): Promise<number> {
    let deleted = 0
    let startKey: Record<string, unknown> | undefined
    do {
      const res = await getDb().send(
        new ScanCommand({
          TableName: this.table,
          ProjectionExpression: 'PK, SK',
          ExclusiveStartKey: startKey,
          Limit: 200,
        }),
      )
      const keys = (res.Items ?? []) as { PK: string; SK: string }[]
      for (let i = 0; i < keys.length; i += 25) {
        await getDb().send(
          new BatchWriteCommand({
            RequestItems: {
              [this.table]: keys
                .slice(i, i + 25)
                .map((Key) => ({ DeleteRequest: { Key: { PK: Key.PK, SK: Key.SK } } })),
            },
          }),
        )
      }
      deleted += keys.length
      startKey = res.LastEvaluatedKey
    } while (startKey)
    return deleted
  }
}

let store: Store | undefined
export function getStore(): Store {
  store ??= new DynamoStore()
  return store
}
/** Test seam: lets unit tests inject an in-memory store. */
export function setStore(s: Store | undefined): void {
  store = s
}
