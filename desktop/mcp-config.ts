/** mcp.json in the app's data folder: whether AI control is on, and where and how to reach it. */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export type McpConfig = {
  enabled: boolean
  port: number
  token: string
  /** Set only while the app is running with AI control on. */
  url: string | null
}

export function readMcpConfig(file: string): McpConfig | null {
  try {
    const { enabled, port, token, url } = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    if (typeof enabled !== 'boolean' || typeof port !== 'number' || typeof token !== 'string' || token.length < 32) return null
    const local = typeof url === 'string' && url.startsWith('http://127.0.0.1:')
    return { enabled, port, token, url: local ? url : null }
  } catch {
    return null
  }
}

/** Written whole, readable by this user only. */
export function writeMcpConfig(file: string, config: McpConfig): void {
  const temporary = `${file}.tmp`
  mkdirSync(path.dirname(file), { recursive: true })
  rmSync(temporary, { force: true })
  writeFileSync(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 })
  renameSync(temporary, file)
}
