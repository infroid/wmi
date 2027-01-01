/** What the desktop app adds to the studio. In a browser `window.wmiDesktop` is absent. */
import type { Reply } from '../core/session'

/** A tool call from an outside AI client, such as Claude Desktop, arriving over MCP. */
export type ToolCall = { name: string; args: Record<string, unknown>; client: string }

export type McpStatus = {
  enabled: boolean
  /** Streamable HTTP endpoint on this computer only, and the bearer token it requires. */
  url: string | null
  token: string | null
  /** For clients that start a local program (stdio). */
  stdio: { command: string; args: string[]; env: Record<string, string> } | null
  /** Another program held the address used last time, so the address and the token are new. */
  moved: boolean
  error: string | null
}

export type DesktopBridge = {
  /** Answer tool calls from outside AI clients. Returns a function that stops answering. */
  onToolCall(handler: (call: ToolCall) => Promise<Reply>): () => void
  mcp: {
    status(): Promise<McpStatus>
    setEnabled(enabled: boolean): Promise<McpStatus>
    /** Replace the token while AI control is on. */
    newKey(): Promise<McpStatus>
  }
  /** The person's own Claude API key, encrypted by the operating system. */
  apiKey: {
    load(): Promise<string | null>
    save(key: string | null): Promise<void>
  }
  /** Ask where to save, then write. False when the person cancels. */
  saveFile(suggestedName: string, data: Uint8Array | string): Promise<boolean>
}

declare global {
  interface Window {
    wmiDesktop?: DesktopBridge
  }
}

export const desktop = (): DesktopBridge | null => (typeof window === 'undefined' ? null : (window.wmiDesktop ?? null))
