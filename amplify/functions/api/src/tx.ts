import type { Item } from './keys'

/**
 * A tiny, structured description of a DynamoDB transaction. The real store compiles it to
 * condition and update expressions; the in-memory store interprets it directly. Keeping it
 * structured lets unit tests exercise the exact same conditions that production uses.
 */
export type Cond =
  | { attr: string; op: 'eq'; value: string | number | boolean }
  | { attr: string; op: 'gte'; value: number }
  | { attr: string; op: 'notExists' }

export type TxOp =
  /** Replace an item, but only if the stored version still satisfies `when`. */
  | { kind: 'put'; label: string; item: Item; when: Cond[] }
  /** Atomic in-place change: `add` increments (or decrements) numbers, `set` overwrites. */
  | {
      kind: 'update'
      label: string
      pk: string
      when: Cond[]
      add?: Record<string, number>
      set?: Record<string, unknown>
    }

export type ConflictKind = 'condition' | 'conflict' | 'other'

/**
 * Thrown by `Store.transact` when DynamoDB cancels the transaction.
 * `failedIndex` is the first operation whose condition failed (or -1 if unknown);
 * `kind: 'conflict'` means another transaction was touching the same item and a retry may succeed.
 */
export class TransactionCancelled extends Error {
  readonly failedIndex: number
  readonly kind: ConflictKind
  constructor(failedIndex: number, kind: ConflictKind) {
    super(`Transaction cancelled at operation ${failedIndex} (${kind})`)
    this.name = 'TransactionCancelled'
    this.failedIndex = failedIndex
    this.kind = kind
  }
}

/** Human-readable condition text, shown in the "Under the hood" panel. */
export function describeCond(c: Cond): string {
  if (c.op === 'notExists') return `attribute_not_exists(${c.attr})`
  if (c.op === 'eq') return `${c.attr} = ${JSON.stringify(c.value)}`
  return `${c.attr} >= ${c.value}`
}

/** Evaluates conditions against a stored item (used by the in-memory store). */
export function condsHold(item: Item | undefined, when: Cond[]): boolean {
  return when.every((c) => {
    if (c.op === 'notExists') return item === undefined || item[c.attr] === undefined
    if (!item) return false
    const v = item[c.attr]
    if (c.op === 'eq') return v === c.value
    return typeof v === 'number' && v >= c.value
  })
}

/** Builds the DynamoDB ConditionExpression and its name/value maps. */
export function compileConditions(when: Cond[]) {
  const names: Record<string, string> = {}
  const values: Record<string, unknown> = {}
  const parts = when.map((c, i) => {
    names[`#c${i}`] = c.attr
    if (c.op === 'notExists') return `attribute_not_exists(#c${i})`
    values[`:c${i}`] = c.value
    return c.op === 'eq' ? `#c${i} = :c${i}` : `#c${i} >= :c${i}`
  })
  return { expression: parts.length ? parts.join(' AND ') : undefined, names, values }
}

/** Builds `SET ... ADD ...` for an update operation. */
export function compileUpdate(add: Record<string, number> = {}, set: Record<string, unknown> = {}) {
  const names: Record<string, string> = {}
  const values: Record<string, unknown> = {}
  const setParts = Object.entries(set).map(([attr, v], i) => {
    names[`#s${i}`] = attr
    values[`:s${i}`] = v
    return `#s${i} = :s${i}`
  })
  const addParts = Object.entries(add).map(([attr, v], i) => {
    names[`#a${i}`] = attr
    values[`:a${i}`] = v
    return `#a${i} :a${i}`
  })
  const expression = [
    setParts.length ? `SET ${setParts.join(', ')}` : '',
    addParts.length ? `ADD ${addParts.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  return { expression, names, values }
}
