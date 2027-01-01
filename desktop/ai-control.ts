/** The person's switch for AI control. It starts and stops the MCP server and keeps mcp.json true. */
import { randomBytes } from 'node:crypto'
import type { McpStatus } from '../src/shared/bridge'
import { readMcpConfig, writeMcpConfig } from './mcp-config'
import { startMcpServer, type Forward, type McpEndpoint } from './mcp-server'

export type AiControl = {
  status(): McpStatus
  setEnabled(enabled: boolean): Promise<McpStatus>
  /** Turn on again at start-up, if it was on when the app was last closed. */
  resume(): Promise<McpStatus>
  /** For quitting: forget the address, keep the person's choice. Synchronous on purpose. */
  quit(): void
}

export function createAiControl(options: { configFile: string; version: string; stdio: McpStatus['stdio']; forward: Forward }): AiControl {
  const { configFile, version, forward } = options
  let running: (McpEndpoint & { token: string }) | null = null
  let error: string | null = null
  let queue: Promise<unknown> = Promise.resolve()

  const status = (): McpStatus => ({
    enabled: running !== null,
    url: running?.url ?? null,
    token: running?.token ?? null,
    stdio: options.stdio,
    error,
  })

  async function start(): Promise<void> {
    if (running) return
    const saved = readMcpConfig(configFile)
    const token = saved?.token ?? randomBytes(32).toString('base64url')
    const listen = (port: number) => startMcpServer({ token, port, version, forward })
    // The same address as last time keeps set-up clients working; any free port will do if it is taken.
    const endpoint = await listen(saved?.port ?? 0).catch(() => listen(0))
    try {
      writeMcpConfig(configFile, { enabled: true, port: endpoint.port, token, url: endpoint.url })
    } catch (error) {
      // Without the file no client can find the server, so it is not left running.
      await endpoint.close()
      throw error
    }
    running = { ...endpoint, token }
  }

  async function stop(): Promise<void> {
    const endpoint = running
    running = null
    const saved = readMcpConfig(configFile)
    if (saved) writeMcpConfig(configFile, { ...saved, enabled: false, url: null })
    await endpoint?.close()
  }

  function setEnabled(enabled: boolean): Promise<McpStatus> {
    const next = queue.then(async () => {
      error = null
      try {
        await (enabled ? start() : stop())
      } catch (cause) {
        console.error('AI control failed', cause)
        error = `AI control could not be turned ${enabled ? 'on' : 'off'}: ${(cause as Error).message}`
      }
      return status()
    })
    queue = next
    return next
  }

  return {
    status,
    setEnabled,
    resume: () => (readMcpConfig(configFile)?.enabled ? setEnabled(true) : Promise.resolve(status())),
    quit() {
      const saved = running && readMcpConfig(configFile)
      if (saved) writeMcpConfig(configFile, { ...saved, url: null })
    },
  }
}
