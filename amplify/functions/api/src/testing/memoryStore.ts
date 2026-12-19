import { decodeCursor, encodeCursor } from '../store'
import type { Page, QueryOptions, Store } from '../store'
import type { Item } from '../keys'
import { TransactionCancelled, condsHold } from '../tx'
import type { TxOp } from '../tx'

/** In-memory stand-in for the table, honouring sparse-index membership and ordering. */
export class MemoryStore implements Store {
  readonly items = new Map<string, Item>()

  async get(pk: string): Promise<Item | undefined> {
    const found = this.items.get(pk)
    return found ? structuredClone(found) : undefined
  }

  async query(opts: QueryOptions): Promise<Page> {
    const pkAttr = `${opts.index}PK`
    const skAttr = `${opts.index}SK`
    let rows = [...this.items.values()]
      .filter((i) => i[pkAttr] === opts.partition && typeof i[skAttr] === 'string')
      .filter((i) => !opts.skPrefix || (i[skAttr] as string).startsWith(opts.skPrefix))
      .sort((a, b) => (a[skAttr] as string).localeCompare(b[skAttr] as string))
    const ascending = opts.ascending ?? true
    if (!ascending) rows.reverse()

    const after = decodeCursor(opts.cursor)
    if (after) {
      const marker = `${String(after.sk)}|${String(after.pk)}`
      const at = rows.findIndex((r) => `${String(r[skAttr])}|${String(r.PK)}` === marker)
      if (at >= 0) rows = rows.slice(at + 1)
    }
    const limit = Math.min(opts.limit ?? 100, 100)
    const page = rows.slice(0, limit)
    const last = page[page.length - 1]
    const more = rows.length > limit && last
    return {
      items: page.map((r) => structuredClone(r)),
      nextCursor: more ? encodeCursor({ sk: last[skAttr], pk: last.PK }) : undefined,
    }
  }

  /** Test hook: make the next N transactions fail as if another transaction held the item. */
  conflictNext = 0
  /** Test hook: runs before each transaction, to simulate a competing writer. */
  beforeTransact?: () => void
  transactCount = 0

  async transact(ops: TxOp[]): Promise<void> {
    this.transactCount++
    this.beforeTransact?.()
    if (this.conflictNext > 0) {
      this.conflictNext--
      throw new TransactionCancelled(0, 'conflict')
    }
    // Evaluate every condition against the current state first (all-or-nothing)...
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i]!
      const key = op.kind === 'put' ? String(op.item.PK) : op.pk
      if (!condsHold(this.items.get(key), op.when)) throw new TransactionCancelled(i, 'condition')
    }
    // ...then apply. Nothing awaits in between, so no other call can interleave.
    for (const op of ops) {
      if (op.kind === 'put') {
        this.items.set(String(op.item.PK), structuredClone(op.item))
        continue
      }
      const current = this.items.get(op.pk)
      if (!current) throw new TransactionCancelled(-1, 'other')
      for (const [attr, delta] of Object.entries(op.add ?? {})) {
        current[attr] = (typeof current[attr] === 'number' ? (current[attr] as number) : 0) + delta
      }
      for (const [attr, value] of Object.entries(op.set ?? {})) current[attr] = value
    }
  }

  async putMany(items: Item[]): Promise<void> {
    for (const item of items) this.items.set(String(item.PK), structuredClone(item))
  }

  async deleteAll(): Promise<number> {
    const n = this.items.size
    this.items.clear()
    return n
  }
}
