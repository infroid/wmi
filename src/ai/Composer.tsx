import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent } from 'react'

type Props = {
  draft: string
  busy: boolean
  focusOnMount: boolean
  onDraft(text: string): void
  onSend(text: string): void
  onStop(): void
}

export function Composer({ draft, busy, focusOnMount, onDraft, onSend, onStop }: Props) {
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (focusOnMount) box.current?.focus()
  }, [focusOnMount])

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (busy || !draft.trim()) return
    onSend(draft.trim())
    box.current?.focus()
  }

  const stop = () => {
    onStop()
    box.current?.focus()
  }

  const keys = (event: KeyboardEvent) => {
    // Enter that only finishes an input method's word (Devanagari and others) must not send.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
    else if (event.key === 'Escape' && busy) {
      event.stopPropagation()
      stop()
    }
  }

  return (
    <form className="as-composer" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>Message to Claude</label>
      <textarea
        ref={box} id={id} className="as-input" rows={1} value={draft} placeholder="Describe a change" enterKeyHint="send"
        onChange={(e) => onDraft(e.target.value)} onKeyDown={keys}
      />
      {busy
        ? <button key="stop" type="button" className="btn" onClick={stop}>Stop</button>
        : <button key="send" className="btn btn-primary" disabled={!draft.trim()}>Send</button>}
    </form>
  )
}
