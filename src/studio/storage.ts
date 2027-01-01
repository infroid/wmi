/** Designs kept on this device, and designs carried in a link. Everything read back is validated. */
import { CRAFTS, startFrom } from '../core/crafts'
import { newDesign, type Design } from '../core/design'
import { freshId, fromJson, parseDesign } from '../core/parse'
import { PARTS, type Part } from '../core/spec'

const CURRENT = 'wmi.current'
const SAVED = 'wmi.saved'
const LOCKS = 'wmi.locks'
const LIMIT = 24 // saves the person made
const AUTO_LIMIT = 8 // designs set aside for them
const SUFFIX = ' (unsaved changes)'
const MAX_LINK_BYTES = 200_000

/** `auto` marks a design set aside when another took its place: only those are cleared to make room. */
export type Saved = { design: Design; savedAt: number; auto?: boolean }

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
    if (!Array.isArray(list)) return []
    return list.flatMap((s) => {
      const design = parseDesign(s?.design)
      return design && typeof s.savedAt === 'number' ? [{ ...s, design }] : []
    })
  } catch (error) {
    console.warn('Saved designs could not be read', error)
    return []
  }
}

/** Newest first: every save the person made, and only the latest of the automatic ones. */
function writeSaved(list: Saved[]): boolean {
  const spare = list.filter((s) => s.auto).slice(0, AUTO_LIMIT)
  return write(SAVED, JSON.stringify(list.filter((s) => !s.auto || spare.includes(s))))
}

/* Each change starts from what is stored now, so that another tab's saves are not written over. */

/** The person saves a design: a new entry, or the one with the same id replaced. */
export function keep(design: Design): 'kept' | 'full' | 'failed' {
  const others = loadSaved().filter((s) => s.design.id !== design.id)
  if (others.filter((s) => !s.auto).length >= LIMIT) return 'full'
  return writeSaved([{ design, savedAt: Date.now() }, ...others]) ? 'kept' : 'failed'
}

const content = (design: Design): string =>
  JSON.stringify({ ...design, id: '' }, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort()) : value,
  )

/** A blank saree or an untouched craft look can be made again; a saved one is already safe. */
function nothingToLose(design: Design, saved: Saved[]): boolean {
  const blank = newDesign(design.id)
  // A craft look keeps the lettering of the saree under it, so a look laid over a save is safe too.
  const under = [blank, ...saved.map((s) => s.design)]
  const safe = [...under, ...under.flatMap((d) => CRAFTS.map((c) => startFrom(c.id, d)))]
  const mine = content(design)
  return safe.some((d) => content(d) === mine)
}

/**
 * Keeps a design that is about to leave the screen. It never writes over a save: a changed copy gets an id of
 * its own. `failed` means the browser would not keep it, so replacing it would lose it.
 */
export function setAside(design: Design): 'aside' | 'nothing' | 'failed' {
  const saved = loadSaved()
  if (nothingToLose(design, saved)) return 'nothing'
  const taken = saved.some((s) => s.design.id === design.id)
  const name = design.name.endsWith(SUFFIX) ? design.name : `${design.name.slice(0, 60 - SUFFIX.length)}${SUFFIX}`
  const copy = taken ? { ...design, id: freshId(), name } : design
  return writeSaved([{ design: copy, savedAt: Date.now(), auto: true }, ...saved]) ? 'aside' : 'failed'
}

export const forget = (id: string): boolean => writeSaved(loadSaved().filter((s) => s.design.id !== id))

/* ---------- locks ---------- */

/** The parts locked against AI changes, kept so that a reload does not open them. */
export function loadLocks(): Part[] {
  try {
    const list: unknown = JSON.parse(read(LOCKS) ?? '[]')
    return PARTS.map((p) => p.id).filter((id) => Array.isArray(list) && list.includes(id))
  } catch (error) {
    console.warn('Locks could not be read', error)
    return []
  }
}

export const saveLocks = (locks: ReadonlySet<Part>): boolean => write(LOCKS, JSON.stringify([...locks]))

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

/** Body measurements, the occasion and notes are private, so a link neither carries them nor brings them in. */
export const withoutPrivate = (design: Design): Design => ({
  ...design,
  occasion: '',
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
    const design = fromJson(new TextDecoder().decode(bytes))
    return design && withoutPrivate(design)
  } catch (error) {
    console.warn('Could not open the shared design', error)
    return null
  }
}
