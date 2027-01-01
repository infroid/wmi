/** Let an AI app on this computer design with the person. Desktop only; off until they switch it on. */
import { useEffect, useState } from 'react'
import { desktop, type McpStatus } from '../shared/bridge'
import { Toggle } from './controls'
import { Dialog } from './Dialog'

function Snippet({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      (error) => console.warn('Could not copy', error),
    )
  return (
    <div className="st-snippet">
      <div className="st-row">
        <strong className="st-grow">{label}</strong>
        <button type="button" className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre>{text}</pre>
    </div>
  )
}

function snippets(status: McpStatus): { label: string; text: string }[] {
  const out: { label: string; text: string }[] = []
  if (status.stdio) {
    const server = { command: status.stdio.command, args: status.stdio.args, env: status.stdio.env }
    out.push({ label: 'Claude Desktop (claude_desktop_config.json)', text: JSON.stringify({ mcpServers: { 'wear-my-india': server } }, null, 2) })
  }
  if (status.url && status.token) {
    out.push({
      label: 'Claude Code',
      text: `claude mcp add --transport http wear-my-india ${status.url} --header "Authorization: Bearer ${status.token}"`,
    })
    out.push({ label: 'Codex (~/.codex/config.toml)', text: `[mcp_servers.wear-my-india]\nurl = "${status.url}"\nhttp_headers = { Authorization = "Bearer ${status.token}" }` })
  }
  return out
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
        A connected app can read and change the open design, and take pictures of it. It cannot change parts you lock,
        send an order, or reach anything else on your computer through this studio.
      </p>
      {status.error && <p role="alert">{status.error}</p>}
      {status.enabled && snippets(status).map((s) => <Snippet key={s.label} {...s} />)}
      {status.enabled && <p className="st-note">These settings hold a private key for this computer. Do not share them.</p>}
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
