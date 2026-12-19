import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/** Native <dialog>: focus trap and Esc come from the browser. */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onClose={onClose}
      className="m-auto w-[min(32rem,92vw)] rounded-lg border border-night-border bg-night-raised p-5"
    >
      <h2 id="dialog-title" className="m-0 mb-3 text-lg">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
