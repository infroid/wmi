/** The studio's MCP endpoint: Streamable HTTP on this computer only, behind a bearer token. */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingHttpHeaders, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { NodeStreamableHTTPServerTransport, toNodeHandler, toWebRequest } from '@modelcontextprotocol/node'
import { createMcpHandler, isInitializeRequest, isLegacyRequest, validateHostHeader } from '@modelcontextprotocol/server'
import type { Reply } from '../src/core/session'
import type { ToolCall } from '../src/shared/bridge'
import { studioServer, toResult } from './mcp-tools'

export type Forward = (call: ToolCall) => Promise<Reply>

export type McpEndpoint = { url: string; port: number; close(): Promise<void> }

export const MAX_BODY = 1024 * 1024
const MAX_SESSIONS = 16

const digest = (text: string) => createHash('sha256').update(text).digest()

/** Why a request is turned away before it reaches MCP, or null when it may pass. */
export function refusal(headers: IncomingHttpHeaders, token: string): { status: 401 | 403; message: string } | null {
  if (!validateHostHeader(headers.host, ['127.0.0.1', 'localhost']).ok) {
    return { status: 403, message: 'The studio answers only on this computer.' }
  }
  // Programs send no Origin; web pages do. Refusing all of them also stops DNS rebinding.
  if (headers.origin !== undefined) return { status: 403, message: 'Web pages may not connect to the studio.' }
  if (!timingSafeEqual(digest(headers.authorization ?? ''), digest(`Bearer ${token}`))) {
    return { status: 401, message: 'A valid bearer token is required.' }
  }
  return null
}

function answer(res: ServerResponse, status: number, message: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, { 'content-type': 'application/json', connection: 'close', ...headers })
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }))
}

/** The whole body, or null when it is over the limit. */
function readBody(req: IncomingMessage): Promise<Buffer | null> {
  if (Number(req.headers['content-length'] ?? 0) > MAX_BODY) return Promise.resolve(null)
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size <= MAX_BODY) chunks.push(chunk)
    })
    req.on('end', () => resolve(size > MAX_BODY ? null : Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/** Clients on the 2025 protocol open a session, which is how their name stays with their later calls. */
function sessionHandler(factory: () => ReturnType<typeof studioServer>) {
  const sessions = new Map<string, NodeStreamableHTTPServerTransport>()

  async function open(): Promise<NodeStreamableHTTPServerTransport> {
    const transport: NodeStreamableHTTPServerTransport = new NodeStreamableHTTPServerTransport({
      sessionIdGenerator: randomUUID,
      onsessioninitialized: (id) => {
        sessions.set(id, transport)
        const [oldest] = sessions.keys()
        if (sessions.size > MAX_SESSIONS) {
          void sessions.get(oldest)?.close()
          sessions.delete(oldest)
        }
      },
      onsessionclosed: (id) => void sessions.delete(id),
    })
    await factory().connect(transport)
    return transport
  }

  return {
    async handle(req: IncomingMessage, res: ServerResponse, body: unknown): Promise<void> {
      const id = req.headers['mcp-session-id']
      if (typeof id === 'string') {
        const transport = sessions.get(id)
        // 404 tells the client to initialize again, for example after the app restarted.
        return transport ? transport.handleRequest(req, res, body) : answer(res, 404, 'Session not found.')
      }
      if (req.method !== 'POST' || !isInitializeRequest(body)) return answer(res, 400, 'Start with an initialize request.')
      await (await open()).handleRequest(req, res, body)
    },
    async close(): Promise<void> {
      await Promise.all([...sessions.values()].map((t) => t.close()))
      sessions.clear()
    },
  }
}

const listen = (server: Server, port: number) =>
  new Promise<number>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      resolve((server.address() as AddressInfo).port)
    })
  })

export async function startMcpServer(options: { token: string; port?: number; version: string; forward: Forward }): Promise<McpEndpoint> {
  const factory = () =>
    studioServer(options.version, async (name, args, client) => toResult(await options.forward({ name, args, client })))
  const handler = createMcpHandler(factory, { legacy: 'reject' })
  const modern = toNodeHandler(handler)
  const sessions = sessionHandler(factory)

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const refused = refusal(req.headers, options.token)
    if (refused) return answer(res, refused.status, refused.message, refused.status === 401 ? { 'www-authenticate': 'Bearer' } : {})
    if (new URL(req.url ?? '/', 'http://127.0.0.1').pathname !== '/mcp') return answer(res, 404, 'Not found.')
    const raw = await readBody(req)
    if (!raw) return answer(res, 413, 'The request is too large.')
    let body: unknown
    try {
      body = raw.length ? JSON.parse(raw.toString('utf8')) : undefined
    } catch {
      return answer(res, 400, 'The request is not JSON.')
    }
    if (await isLegacyRequest(await toWebRequest(req, body), body)) return sessions.handle(req, res, body)
    await modern(req, res, body)
  }

  const server = createServer((req, res) => {
    route(req, res).catch((error: unknown) => {
      console.error('MCP request failed', error)
      if (!res.headersSent) answer(res, 500, 'The studio could not handle that request.')
      else res.end()
    })
  })
  const port = await listen(server, options.port ?? 0)

  return {
    port,
    url: `http://127.0.0.1:${port}/mcp`,
    async close() {
      await sessions.close()
      await handler.close()
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
