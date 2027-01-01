/** Let an AI app on this computer design with the person. Desktop only; off until they switch it on. */
import { useEffect, useState } from 'react'
import { setUps, type SetUp } from '../shared/ai-setup'
import { desktop, type McpStatus } from '../shared/bridge'
import { Toggle } from './controls'
import { Dialog } from './Dialog'

function Snippet({ app, steps, text }: SetUp) {
  const [copied, setCopied] = useState(false)
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      (error) => console.warn('Could not copy', error),
    )
  return (
    <div className="st-snippet">
      <div className="st-row">
        <strong className="st-grow">{app}</strong>
        <button type="button" className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="st-note">{steps}</p>
      <pre>{text}</pre>
    </div>
  )
}

function SetUps({ status, onNewKey }: { status: McpStatus; onNewKey(): void }) {
  return (
    <>
      <p className="st-note">Keep this studio open while you use these apps.</p>
      {/* Keyed by the text, so a changed set-up no longer says it was copied. */}
      {setUps(status).map((s) => <Snippet key={s.text} {...s} />)}
      <p className="st-note">
        The Claude Code and Codex settings hold a private key for this computer. Do not share them. If one gets out,
        make a new key, then copy those two again.
      </p>
      <div className="st-row">
        <button type="button" className="btn" onClick={onNewKey}>Make a new key</button>
      </div>
    </>
  )
}

function DesktopPanel() {
  const [status, setStatus] = useState<McpStatus | null>(null)
  const [error, setError] = useState('')
  const bridge = desktop()
  const take = (request: Promise<McpStatus>) =>
    request.then(setStatus, (reason) => {
      console.error('AI control failed', reason)
      setError('AI control could not be reached. Restart the app and try again.')
    })
  useEffect(() => {
    if (bridge) take(bridge.mcp.status())
  }, [bridge])
  if (error) return <p role="alert">{error}</p>
  if (!bridge || !status) return <p className="st-note">Checking…</p>
  return (
    <>
      <Toggle label="Allow AI apps on this computer to design with me" checked={status.enabled} onChange={(on) => take(bridge.mcp.setEnabled(on))} />
      <p className="st-note">
        A connected app can read and change the open design, and take pictures of it. What it reads, including names,
        lettering and notes, goes to that app and the AI service it uses. It is told which measurements are filled in
        under Fit, not their values.
      </p>
      <p className="st-note">
        It cannot change parts you lock, send an order, or reach anything else on your computer through this studio.
      </p>
      {status.error && <p role="alert">{status.error}</p>}
      {status.moved && (
        <p role="alert">
          Another program was using the studio’s old address, so the address and key are new. Copy the Claude Code or
          Codex set-up again. Claude Desktop needs no change.
        </p>
      )}
      {status.enabled && <SetUps status={status} onNewKey={() => take(bridge.mcp.newKey())} />}
    </>
  )
}

export function AiConnect({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Design with your own AI" onClose={onClose}>
      {desktop() ? (
        <DesktopPanel />
      ) : (
        <>
          <p>
            The Wear My India desktop studio lets Claude Desktop, Claude Code, Codex and other apps that speak MCP design on
            your screen while you watch, undo and lock what you want kept.
          </p>
          <p className="st-note">The desktop studio is in preparation. In this browser, use the Assistant with your own Claude key.</p>
        </>
      )}
    </Dialog>
  )
}
