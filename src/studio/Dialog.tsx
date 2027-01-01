import { useEffect, useId, useRef, type ReactNode } from 'react'

/** A modal built on the browser's own dialog, so focus and Escape behave. */
export function Dialog({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref} className={`st-dialog${wide ? ' is-wide' : ''}`} aria-labelledby={id}
      onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="st-dialog-inner">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
