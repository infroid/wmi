/** Serves the built web/ folder at app://wmi/, with a strict content security policy. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const APP_SCHEME = 'app'
export const APP_HOST = 'wmi'
export const STUDIO_URL = `${APP_SCHEME}://${APP_HOST}/studio.html`

/**
 * Only the app's own files run. The outside addresses are the Claude API, for the person's own key, and the
 * atelier's order service when this build has one.
 */
export const contentSecurityPolicy = (orderOrigin = ''): string =>
  [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    `connect-src 'self' data: blob: https://api.anthropic.com ${orderOrigin}`.trim(),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
}

export function isAppUrl(url: string): boolean {
  try {
    const { protocol, host } = new URL(url)
    return protocol === `${APP_SCHEME}:` && host === APP_HOST
  } catch {
    return false
  }
}

/** The file inside `root` that `url` names, or null when it is not ours or would leave the folder. */
export function fileFor(root: string, url: string): string | null {
  if (!isAppUrl(url)) return null
  let name: string
  try {
    name = decodeURIComponent(new URL(url).pathname)
  } catch {
    return null
  }
  if (name.includes('\0')) return null
  const file = path.join(root, name === '/' ? 'studio.html' : name)
  const inside = path.relative(root, file)
  return inside && !inside.startsWith('..') && !path.isAbsolute(inside) ? file : null
}

const headersFor = (file: string, policy: string): Record<string, string> => ({
  'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
  'content-security-policy': policy,
  'x-content-type-options': 'nosniff',
})

export async function serveApp(
  root: string, request: { url: string; method: string }, policy = contentSecurityPolicy(),
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
  const file = fileFor(root, request.url)
  if (!file) return new Response('Not found', { status: 404 })
  try {
    const body = await readFile(file)
    return new Response(request.method === 'HEAD' ? null : new Uint8Array(body), { headers: headersFor(file, policy) })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
