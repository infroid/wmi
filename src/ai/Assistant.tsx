import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { Session } from '../core/session'
import { chatFor } from './chat'
import { Composer } from './Composer'
import { createClient, MODELS, type ModelId } from './conversation'
import { keyStore } from './key'
import { KeyForm } from './KeyForm'
import { Transcript } from './Transcript'
import './assistant.css'

const MODEL_SLOT = 'wmi.assistant.model'

function savedModel(): ModelId {
  try {
    const saved = localStorage.getItem(MODEL_SLOT)
    return MODELS.find((m) => m.id === saved)?.id ?? MODELS[0].id
  } catch {
    return MODELS[0].id // storage is switched off
  }
}

function useModel(): [ModelId, (id: ModelId) => void] {
  const [model, setModel] = useState(savedModel)
  const choose = (id: ModelId) => {
    setModel(id)
    try {
      localStorage.setItem(MODEL_SLOT, id)
    } catch {
      // The choice then lasts only until the page is closed.
    }
  }
  return [model, choose]
}

type HeadProps = {
  model: ModelId
  busy: boolean
  hasKey: boolean
  hasChat: boolean
  onModel(id: ModelId): void
  onNew(): void
  onForget(): void
}

function Head({ model, busy, hasKey, hasChat, onModel, onNew, onForget }: HeadProps) {
  return (
    <header className="as-head">
      <h2 className="as-title">Design assistant</h2>
      {hasKey && (
        <>
          <div className="as-actions">
            <button type="button" className="btn btn-quiet as-small" disabled={busy || !hasChat} onClick={onNew}>New chat</button>
            <button type="button" className="btn btn-quiet as-small" onClick={onForget}>Forget key</button>
          </div>
          <label className="as-model">
            <span>Model</span>
            <select value={model} disabled={busy} onChange={(e) => onModel(e.target.value as ModelId)}>
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.about}</option>)}
            </select>
          </label>
        </>
      )}
    </header>
  )
}

/** The in-app design assistant: the person's own Claude key, acting through the same actions as the screen. */
export function Assistant({ session }: { session: Session }) {
  const chat = chatFor(session)
  const state = useSyncExternalStore(chat.subscribe, chat.getState)
  const history = useSyncExternalStore(session.history.subscribe, session.history.getSnapshot)
  const { ready, key, warning } = useSyncExternalStore(keyStore.subscribe, keyStore.getState)
  const client = useMemo(() => (key ? createClient(key) : null), [key])
  const [model, setModel] = useModel()
  const [draft, setDraft] = useState('')
  // After the person enters or removes a key, focus moves to what comes next.
  const [changedKey, setChangedKey] = useState<'entered' | 'forgotten' | null>(null)

  useEffect(() => void keyStore.load(), [])

  const send = (text: string) => {
    if (!client || state.busy) return
    setDraft('')
    void chat.send(text, client, model)
  }
  const forget = () => {
    chat.stop()
    setChangedKey('forgotten')
    void keyStore.forget()
  }

  return (
    <section className="as-panel" aria-label="Design assistant">
      <Head
        model={model} onModel={setModel} busy={state.busy} hasKey={client !== null} hasChat={state.items.length > 0}
        onNew={() => chat.clear()} onForget={forget}
      />
      {ready && !client && <KeyForm warning={warning} forgotten={changedKey === 'forgotten'} onSaved={() => setChangedKey('entered')} />}
      {client && (
        <>
          {warning && <p className="as-note as-error as-banner" role="alert">{warning}</p>}
          <Transcript
            state={state} canUndo={history.undo !== null && state.turn.has(history.undo)}
            onUndo={() => void chat.undoTurn()} onExample={send} onKey={forget}
            onRetry={(item) => void chat.retry(item, client, model)}
          />
          <Composer draft={draft} onDraft={setDraft} onSend={send} onStop={() => chat.stop()} busy={state.busy} focusOnMount={changedKey === 'entered'} />
        </>
      )}
      <p className="sr-only" role="status">{state.announcement}</p>
    </section>
  )
}
