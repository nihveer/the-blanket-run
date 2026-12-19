import { useSyncExternalStore } from 'react'
import { onApiCall } from '../api/client'

/** One line of what the server reports it asked DynamoDB (see TraceStep in the Lambda). */
export interface TraceLine {
  kind: 'read' | 'write' | 'outcome'
  title: string
  detail?: string
  status: 'ok' | 'failed' | 'rolled_back'
}

export interface TracedCall {
  id: number
  at: number
  method: string
  path: string
  status: number
  requestId?: string
  durationMs?: number
  trace: TraceLine[]
}

const MAX_CALLS = 10
const STORAGE_KEY = 'blanket-run.trace-panel'

let calls: TracedCall[] = []
let enabled = readEnabled()
let nextId = 1
const subscribers = new Set<() => void>()
const emit = () => subscribers.forEach((fn) => fn())

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

function isTraceLine(x: unknown): x is TraceLine {
  return typeof x === 'object' && x !== null && typeof (x as TraceLine).title === 'string'
}

/** Only the last 10 calls are kept, in memory only: nothing about them is stored or sent anywhere. */
onApiCall((call) => {
  calls = [
    {
      id: nextId++,
      at: Date.now(),
      method: call.method,
      path: call.path,
      status: call.status,
      requestId: call.meta?.requestId,
      durationMs: call.meta?.durationMs,
      trace: (call.meta?.trace ?? []).filter(isTraceLine),
    },
    ...calls,
  ].slice(0, MAX_CALLS)
  emit()
})

const subscribe = (fn: () => void) => {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

export const useTraceCalls = () =>
  useSyncExternalStore(
    subscribe,
    () => calls,
    () => calls,
  )

export const useTraceEnabled = () =>
  useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  )

export function setTraceEnabled(on: boolean): void {
  enabled = on
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Private mode: the toggle still works for this visit.
  }
  emit()
}

export function clearTrace(): void {
  calls = []
  emit()
}
