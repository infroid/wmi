/** Designs kept on this device, and designs carried in a link. Everything read back is validated. */
import type { Design } from '../core/design'
import { fromJson, parseDesign } from '../core/parse'

const CURRENT = 'wmi.current'
const SAVED = 'wmi.saved'
const LIMIT = 24
const MAX_LINK_BYTES = 200_000

export type Saved = { design: Design; savedAt: number }

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch (error) {
    console.warn('Saved designs are unavailable', error)
    return null
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch (error) {
    console.warn('Could not save on this device', error)
    return false
  }
}

export function loadCurrent(): Design | null {
  const json = read(CURRENT)
  return json ? fromJson(json) : null
}

export const saveCurrent = (design: Design): boolean => write(CURRENT, JSON.stringify(design))

export function loadSaved(): Saved[] {
  try {
    const list = JSON.parse(read(SAVED) ?? '[]') as Saved[]
    return Array.isArray(list) ? list.filter((s) => parseDesign(s?.design) && typeof s.savedAt === 'number') : []
  } catch (error) {
    console.warn('Saved designs could not be read', error)
    return []
  }
}

/** Add or replace by id, newest first. */
export function keep(list: Saved[], design: Design): Saved[] {
  const next = [{ design, savedAt: Date.now() }, ...list.filter((s) => s.design.id !== design.id)].slice(0, LIMIT)
  write(SAVED, JSON.stringify(next))
  return next
}

export function forget(list: Saved[], id: string): Saved[] {
  const next = list.filter((s) => s.design.id !== id)
  write(SAVED, JSON.stringify(next))
  return next
}

/* ---------- links ---------- */

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_LINK_BYTES) throw new Error('The link is too large to be a design.')
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}

/** Body measurements and notes are private, so a shared link never carries them. */
export const withoutPrivate = (design: Design): Design => ({
  ...design,
  notes: '',
  fit: { ...design.fit, method: 'later', heightCm: null, measurements: {} },
})

export async function encodeLink(design: Design): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(withoutPrivate(design)))
  return toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))
}

export async function decodeLink(text: string): Promise<Design | null> {
  try {
    const bytes = await pipe(fromBase64Url(text), new DecompressionStream('deflate-raw'))
    return fromJson(new TextDecoder().decode(bytes))
  } catch (error) {
    console.warn('Could not open the shared design', error)
    return null
  }
}
