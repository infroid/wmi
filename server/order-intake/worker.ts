/**
 * Receives commissions from the studio and stores them for the atelier. Write-only by design: there is no
 * route that reads orders back, so the owner reads them from the database, not over the web.
 * Not deployed. See README.md before switching it on.
 */
import { parseDesign } from '../../src/core/parse'

type Statement = { bind(...values: unknown[]): { run(): Promise<unknown> } }

export type Env = {
  DB: { prepare(sql: string): Statement }
  /** Comma-separated web origins allowed to send, e.g. https://wearmyindia.com,app://wmi */
  ALLOWED_ORIGINS: string
  /** Optional Cloudflare rate limiting binding. */
  LIMITER?: { limit(key: { key: string }): Promise<{ success: boolean }> }
}

const MAX_BYTES = 200_000
const FIELDS = { name: 120, reach: 120, city: 120, message: 500 } as const

type Contact = Record<keyof typeof FIELDS, string>

function readContact(value: unknown): Contact | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const out = {} as Contact
  for (const [key, max] of Object.entries(FIELDS) as [keyof Contact, number][]) {
    const text = record[key] ?? ''
    if (typeof text !== 'string' || text.length > max) return null
    out[key] = text.trim()
  }
  return out.name && out.reach ? out : null
}

async function readBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return null
  const text = await request.text()
  if (text.length > MAX_BYTES) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function accept(request: Request, env: Env): Promise<{ status: number; body: object }> {
  const payload = (await readBody(request)) as { design?: unknown; contact?: unknown; consent?: unknown } | null
  const contact = readContact(payload?.contact)
  const design = payload ? parseDesign(payload.design) : null
  if (!contact || !design || payload?.consent !== true) return { status: 400, body: { error: 'The order is incomplete.' } }
  const reference = `WMI-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  await env.DB.prepare('INSERT INTO commissions (reference, created_at, name, reach, city, message, design) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(reference, new Date().toISOString(), contact.name, contact.reach, contact.city, contact.message, JSON.stringify(design))
    .run()
  return { status: 201, body: { reference } }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('origin') ?? ''
    const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin)
    const headers: Record<string, string> = { 'content-type': 'application/json', vary: 'origin' }
    const reply = (status: number, body: object | null) => new Response(body ? JSON.stringify(body) : null, { status, headers })
    if (!allowed) return reply(403, { error: 'This site may not send orders.' })
    headers['access-control-allow-origin'] = origin
    headers['access-control-allow-headers'] = 'content-type'
    headers['access-control-allow-methods'] = 'POST'
    if (request.method === 'OPTIONS') return reply(204, null)
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/commissions') return reply(404, { error: 'Not found.' })
    const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
    if (env.LIMITER && !(await env.LIMITER.limit({ key })).success) return reply(429, { error: 'Please try again in a minute.' })
    try {
      const { status, body } = await accept(request, env)
      return reply(status, body)
    } catch (error) {
      console.error('could not store a commission', error)
      return reply(500, { error: 'We could not take the order just now.' })
    }
  },
}
