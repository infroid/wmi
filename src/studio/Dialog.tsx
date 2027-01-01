import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * A modal built on the browser's own dialog. Every way of dismissing it goes through `close()`, so that focus
 * returns to where it came from, and `mayClose` can keep it open while there is unsaved work.
 */
export function Dialog({ title, wide, done, mayClose, onClose, children }: {
  title: string
  wide?: boolean
  /** Closes the dialog once its work is finished, without asking `mayClose`. */
  done?: boolean
  mayClose?: () => boolean
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressed = useRef<EventTarget | null>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  useEffect(() => {
    if (done) ref.current?.close()
  }, [done])
  const dismiss = () => {
    if (!mayClose || mayClose()) ref.current?.close()
  }
  return (
    <dialog
      ref={ref} className={`st-dialog${wide ? ' is-wide' : ''}`} aria-labelledby={id} onClose={onClose}
      // A file picker's own "cancel" event also reaches here, and is not ours.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        dismiss()
      }}
      // Stopped at the key: a browser may refuse to let a second Escape's "cancel" be prevented.
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
        e.preventDefault()
        dismiss()
      }}
      // Only a click that also began on the backdrop: selecting text may end outside the dialog.
      onPointerDown={(e) => (pressed.current = e.target)}
      onClick={(e) => e.target === e.currentTarget && pressed.current === e.currentTarget && dismiss()}
    >
      <div className="st-dialog-inner">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="btn btn-quiet" onClick={dismiss}>Close</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
