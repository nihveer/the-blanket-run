import { decodeCursor, encodeCursor } from '../store'
import type { Page, QueryOptions, Store } from '../store'
import type { Item } from '../keys'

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

  async putMany(items: Item[]): Promise<void> {
    for (const item of items) this.items.set(String(item.PK), structuredClone(item))
  }

  async deleteAll(): Promise<number> {
    const n = this.items.size
    this.items.clear()
    return n
  }
}
