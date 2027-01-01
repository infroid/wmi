import { useId, useState, type FormEvent } from 'react'
import { desktop } from '../shared/bridge'
import { WHAT_IS_SENT } from './conversation'
import { keyStore } from './key'

type Props = { warning: string | null; forgotten: boolean; onSaved(): void }

function keptWhere(onDesktop: boolean, remember: boolean): string {
  if (onDesktop) return 'Your key is stored on this computer, encrypted by your operating system, and sent only to Anthropic.'
  if (remember) return 'Your key is stored in this browser on this device, and sent only to Anthropic.'
  return 'Your key stays on this device until you close or reload this page, and is sent only to Anthropic.'
}

/** Ask for the person's own key, saying plainly where it goes. */
export function KeyForm({ warning, forgotten, onSaved }: Props) {
  const onDesktop = desktop() !== null
  const id = useId()
  const [value, setValue] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const key = value.trim()
    if (!key.startsWith('sk-ant-')) {
      setError('That does not look like a Claude API key. They begin with sk-ant-.')
      return
    }
    void keyStore.save(key, remember)
    onSaved()
  }

  return (
    <form className="as-scroll as-key" onSubmit={submit}>
      <h3 className="as-lead">Design with Claude</h3>
      <p>Describe the saree you have in mind and Claude sets it up in the studio with you. It uses your own Claude API key, and usage is billed to your Claude account.</p>
      <p>{WHAT_IS_SENT}</p>
      {forgotten && <p role="status">Your key has been removed from this device.</p>}
      {warning && <p className="as-note as-error" role="alert">{warning}</p>}
      <label className="as-label" htmlFor={id}>Claude API key</label>
      <input
        id={id} className="as-input" type="password" value={value} placeholder="sk-ant-…" autoComplete="off" spellCheck={false}
        autoFocus={forgotten} aria-describedby={`${id}-kept`} aria-invalid={error !== ''}
        onChange={(e) => { setValue(e.target.value); setError('') }}
      />
      {error && <p className="as-note as-error" role="alert">{error}</p>}
      {!onDesktop && (
        <label className="as-check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>Remember on this device <small>Only on a device you trust.</small></span>
        </label>
      )}
      <p className="as-fine" id={`${id}-kept`}>{keptWhere(onDesktop, remember)}</p>
      <button className="btn btn-primary" disabled={!value.trim()}>Use this key</button>
      <p className="as-fine">
        <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">Get a key from the Claude Console</a>
      </p>
      <p className="as-fine">Claude can change your design. It cannot order or send anything.</p>
    </form>
  )
}
