import { describe, expect, it } from 'vitest'
import worker, { type Env } from '../server/order-intake/worker'
import { blankDesign } from '../src/core/parse'

const SITE = 'https://wearmyindia.com'

function env(stored: unknown[][]): Env {
  return {
    ALLOWED_ORIGINS: SITE,
    DB: { prepare: () => ({ bind: (...values) => ({ run: async () => stored.push(values) }) }) },
  }
}

const post = (body: unknown, origin = SITE, path = '/commissions') =>
  new Request(`https://intake.example${path}`, { method: 'POST', headers: { origin }, body: JSON.stringify(body) })

const order = () => ({ design: blankDesign(), contact: { name: 'Meera', reach: 'meera@example.com', city: '', message: '' }, consent: true })

describe('order intake', () => {
  it('stores a complete order and returns a reference', async () => {
    const stored: unknown[][] = []
    const response = await worker.fetch(post(order()), env(stored))
    expect(response.status).toBe(201)
    expect(((await response.json()) as { reference: string }).reference).toMatch(/^WMI-[0-9A-F]{8}$/)
    expect(stored).toHaveLength(1)
  })

  it('refuses other sites, missing consent, bad designs and oversized bodies', async () => {
    const stored: unknown[][] = []
    const cases: [Request, number][] = [
      [post(order(), 'https://evil.example'), 403],
      [post({ ...order(), consent: false }), 400],
      [post({ ...order(), design: { craft: 'x' } }), 400],
      [post({ ...order(), design: { ...blankDesign(), motifs: [{ id: 'c1', name: 'x', rows: [] }] } }), 400],
      [post({ ...order(), contact: { name: '', reach: '' } }), 400],
      [post({ ...order(), padding: 'x'.repeat(300_000) }), 400],
      [post(order(), SITE, '/orders'), 404],
    ]
    for (const [request, status] of cases) expect((await worker.fetch(request, env(stored))).status).toBe(status)
    expect(stored).toHaveLength(0)
  })

  it('answers preflight only for the allowed site', async () => {
    const preflight = new Request('https://intake.example/commissions', { method: 'OPTIONS', headers: { origin: SITE } })
    const response = await worker.fetch(preflight, env([]))
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(SITE)
  })
})
