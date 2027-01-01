/** The person's switch for AI control. It starts and stops the MCP server and keeps mcp.json true. */
import { randomBytes } from 'node:crypto'
import type { McpStatus } from '../src/shared/bridge'
import { readMcpConfig, writeMcpConfig } from './mcp-config'
import { startMcpServer, type Forward, type McpEndpoint } from './mcp-server'

export type AiControl = {
  status(): McpStatus
  setEnabled(enabled: boolean): Promise<McpStatus>
  /** Replace the key while AI control is on, so that set-ups copied earlier stop working. */
  newKey(): Promise<McpStatus>
  /** Turn on again at start-up, if it was on when the app was last closed. */
  resume(): Promise<McpStatus>
  /** For quitting: forget the address, keep the person's choice. Synchronous on purpose. */
  quit(): void
}

const freshToken = () => randomBytes(32).toString('base64url')

export function createAiControl(options: { configFile: string; version: string; stdio: McpStatus['stdio']; forward: Forward }): AiControl {
  const { configFile, version, forward } = options
  let running: (McpEndpoint & { token: string }) | null = null
  let moved = false
  let error: string | null = null
  let queue: Promise<unknown> = Promise.resolve()

  const status = (): McpStatus => ({
    enabled: running !== null,
    url: running?.url ?? null,
    token: running?.token ?? null,
    stdio: options.stdio,
    moved: running !== null && moved,
    error,
  })

  async function start(): Promise<void> {
    if (running) return
    const saved = readMcpConfig(configFile)
    const listen = async (port: number, token: string) => ({ ...(await startMcpServer({ token, port, version, forward })), token })
    // The same address as last time keeps set-up clients working. If another program holds it, any free port
    // will do, with a new key: clients set up for the old address are sending that program the old one.
    const endpoint = await listen(saved?.port ?? 0, saved?.token ?? freshToken()).catch(() => listen(0, freshToken()))
    try {
      writeMcpConfig(configFile, { enabled: true, port: endpoint.port, token: endpoint.token, url: endpoint.url })
    } catch (error) {
      // Without the file no client can find the server, so it is not left running.
      await endpoint.close()
      throw error
    }
    moved = saved !== null && endpoint.port !== saved.port
    running = endpoint
  }

  async function stop(): Promise<void> {
    const endpoint = running
    running = null
    const saved = readMcpConfig(configFile)
    if (saved) writeMcpConfig(configFile, { ...saved, enabled: false, url: null })
    await endpoint?.close()
  }

  async function rekey(): Promise<void> {
    if (!running) return
    await stop()
    const saved = readMcpConfig(configFile)
    if (saved) writeMcpConfig(configFile, { ...saved, token: freshToken() })
    await start()
  }

  /** One change at a time, and a failure is reported in the status rather than thrown. */
  function inTurn(change: () => Promise<void>, failed: string): Promise<McpStatus> {
    const next = queue.then(async () => {
      error = null
      try {
        await change()
      } catch (cause) {
        console.error('AI control failed', cause)
        error = `${failed}: ${(cause as Error).message}`
      }
      return status()
    })
    queue = next
    return next
  }

  const setEnabled = (enabled: boolean) =>
    inTurn(enabled ? start : stop, `AI control could not be turned ${enabled ? 'on' : 'off'}`)

  return {
    status,
    setEnabled,
    newKey: () => inTurn(rekey, 'A new key could not be made'),
    resume: () => (readMcpConfig(configFile)?.enabled ? setEnabled(true) : Promise.resolve(status())),
    quit() {
      const saved = running && readMcpConfig(configFile)
      if (saved) writeMcpConfig(configFile, { ...saved, url: null })
    },
  }
}
