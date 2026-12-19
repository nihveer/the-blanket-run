import { Check, Layers, RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { clearTrace, setTraceEnabled, useTraceCalls, useTraceEnabled } from '@/lib/trace/traceStore'
import type { TraceLine } from '@/lib/trace/traceStore'

const LINE_STYLE: Record<TraceLine['status'], string> = {
  ok: 'text-pine-light',
  failed: 'text-danger-text',
  rolled_back: 'text-ice-muted',
}
const LINE_MARK: Record<TraceLine['status'], string> = {
  ok: 'OK',
  failed: 'FAILED',
  rolled_back: 'ROLLED BACK',
}

/** Number the writes of the transaction (0-based, the order DynamoDB reports cancellations in). */
function withItemNumbers(lines: TraceLine[]) {
  let n = 0
  return lines.map((line) => ({ line, item: line.kind === 'write' ? n++ : undefined }))
}

/** Header switch. Off by default; the panel itself only exists while this is on. */
export function TraceToggle() {
  const on = useTraceEnabled()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setTraceEnabled(!on)}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-night-border px-3 py-1 text-xs whitespace-nowrap text-ice-muted hover:text-ice"
    >
      <Layers size={14} aria-hidden="true" />
      <span className="hidden sm:inline">Under the hood:</span>
      <span className="sm:hidden">Trace:</span> {on ? 'on' : 'off'}
    </button>
  )
}

/** The last 10 API calls and what the server did in DynamoDB for each. */
export function TracePanel() {
  const on = useTraceEnabled()
  const calls = useTraceCalls()
  if (!on) return null
  return (
    <aside
      aria-label="Under the hood: recent API calls"
      className="fixed inset-x-0 bottom-14 z-40 max-h-[55dvh] overflow-y-auto border-t-2 border-lantern bg-night-deep p-4 shadow-2xl md:inset-x-auto md:right-4 md:bottom-4 md:w-[34rem] md:max-w-[calc(100vw-2rem)] md:rounded-lg md:border-2"
    >
      <div className="mb-2 flex items-center gap-2">
        <h2 className="m-0 flex-1 text-base text-ice">Under the hood</h2>
        <Button size="sm" variant="ghost" onClick={clearTrace}>
          <RotateCcw size={14} aria-hidden="true" />
          Clear
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setTraceEnabled(false)} aria-label="Close">
          <X size={14} aria-hidden="true" />
        </Button>
      </div>
      <p className="m-0 mb-3 text-xs text-ice-muted">
        The last {calls.length || 10} calls from this browser to API Gateway, Lambda and DynamoDB.
      </p>
      {calls.length === 0 ? (
        <p className="m-0 text-sm text-ice-muted">
          Nothing yet. Use the app and calls appear here.
        </p>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0">
          {calls.map((c) => (
            <li key={c.id} className="rounded-md bg-night-raised p-3">
              <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm text-ice">
                <code className="font-mono">
                  {c.method} {c.path}
                </code>
                <span className={c.status < 400 ? 'text-pine-light' : 'text-danger-text'}>
                  {c.status < 400 ? (
                    <Check size={12} className="inline" aria-hidden="true" />
                  ) : null}{' '}
                  {c.status}
                </span>
                {c.durationMs !== undefined ? (
                  <span className="text-ice-muted">{c.durationMs} ms</span>
                ) : null}
              </p>
              {c.requestId ? (
                <p className="m-0 font-mono text-[0.7rem] break-all text-ice-muted">
                  requestId {c.requestId}
                </p>
              ) : null}
              {c.trace.length ? (
                <ul className="m-0 mt-2 grid list-none gap-1 p-0 font-mono text-xs">
                  {withItemNumbers(c.trace).map(({ line: t, item }, i) => (
                    <li key={i} className={LINE_STYLE[t.status]}>
                      <span className="font-semibold">[{LINE_MARK[t.status]}]</span>{' '}
                      {item !== undefined ? `item ${item} · ` : ''}
                      {t.title}
                      {t.status === 'failed' && item !== undefined ? (
                        <strong> · ConditionalCheckFailed at item {item}</strong>
                      ) : null}
                      {t.detail ? <span className="text-ice-muted"> · {t.detail}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}
