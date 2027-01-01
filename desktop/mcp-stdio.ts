/**
 * For AI clients that start a program: speaks MCP over stdin and stdout and passes each call to the running
 * app. It runs on the app's own binary with ELECTRON_RUN_AS_NODE=1, so no separate Node.js is needed.
 * The tools are listed even when the app is closed, and each call then says what the person has to do.
 */
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { readMcpConfig } from './mcp-config'
import { failure, studioServer, type CallTool } from './mcp-tools'

declare const APP_VERSION: string

const OFF = 'AI control is off. Ask the person to open Wear My India Studio and turn on AI control, then try again.'
const CLOSED = 'Wear My India Studio is not open. Ask the person to open it, then try again.'

const callApp: CallTool = async (name, args, client) => {
  const file = process.env.WMI_MCP_CONFIG
  if (!file) return failure('WMI_MCP_CONFIG is not set. Copy the set-up shown in Wear My India Studio.')
  // Read on every call, so the app can be opened, closed or switched while this program keeps running.
  const config = readMcpConfig(file)
  if (!config?.enabled) return failure(OFF)
  if (!config.url) return failure(CLOSED)
  // The 2026 protocol is stateless, so an app restart leaves no stale session behind.
  const app = new Client({ name: client, version: APP_VERSION }, { versionNegotiation: { mode: { pin: '2026-07-28' } } })
  const headers = { authorization: `Bearer ${config.token}` }
  try {
    await app.connect(new StreamableHTTPClientTransport(new URL(config.url), { requestInit: { headers } }))
  } catch (error) {
    console.error(`could not reach the studio: ${(error as Error).message}`)
    return failure(CLOSED)
  }
  try {
    return await app.callTool({ name, arguments: args }, { timeout: 45_000 })
  } catch (error) {
    return failure(`The studio did not complete that: ${(error as Error).message}`)
  } finally {
    await app.close()
  }
}

serveStdio(() => studioServer(APP_VERSION, callApp), { onerror: (error) => console.error(error) })
