/**
 * Designs arrive from share links, saved files and storage, none of which can be trusted. Nothing reaches
 * the painter until it fits this shape.
 */
import { CRAFTS } from './crafts'
import { newDesign, SCHEMA, type Design } from './design'
import { CUSTOM_MIN } from './motifs'
import { MEASURES } from './options'
import { problem, type ObjectSchema, type Schema } from './schema'

const str = (maxLength = 60): Schema => ({ type: 'string', maxLength })
const one = (...values: string[]): Schema => ({ type: 'string', enum: values })
const hex: Schema = { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$', description: 'a colour' }
const num = (minimum: number, maximum: number): Schema => ({ type: 'number', minimum, maximum })
const bool: Schema = { type: 'boolean' }
const obj = (properties: Record<string, Schema>): ObjectSchema => ({ type: 'object', properties, required: Object.keys(properties) })
const arr = (items: Schema, maxItems: number, minItems = 0): Schema => ({ type: 'array', items, maxItems, minItems })

const border = obj({
  style: one('none', 'plain', 'stripes', 'temple', 'vine', 'motif', 'rudraksha'),
  widthCm: num(1, 30), ground: hex, thread: hex, accent: hex, motif: str(),
  lines: arr(obj({ widthMm: num(0.5, 20), colour: hex }), 5),
})

const DESIGN: ObjectSchema = obj({
  schema: one(SCHEMA),
  id: str(),
  name: str(),
  craft: one(...CRAFTS.map((c) => c.id)),
  cloth: obj({ fibre: str(), weight: one('light', 'medium', 'heavy'), length: one('six-yard', 'nine-yard'), widthCm: num(100, 125), blousePiece: bool }),
  body: obj({
    warp: hex, weft: hex, pattern: one('plain', 'butis', 'jaal', 'stripes', 'checks', 'bands', 'leheriya'), motif: str(),
    motifSizeCm: num(0.8, 20), spacingCm: num(2, 40), arrangement: one('grid', 'half-drop', 'brick', 'scatter', 'diagonal'), mirror: bool,
    motifColour: hex, accent: hex, stripeWidthCm: num(0.2, 20), stripeGapCm: num(0.2, 40), stripeColour: hex,
  }),
  zari: one('pure', 'imitation', 'metallic', 'none'),
  border: obj({ top: border, bottom: border, linked: bool }),
  pallu: obj({
    lengthCm: num(30, 120), ground: hex, corner: str(), cornerSizeCm: num(5, 30),
    sections: arr(obj({
      id: str(20), kind: one('plain', 'stripes', 'motif-row', 'panel', 'jaal', 'temple'), heightCm: num(1, 100), motif: str(), thread: hex, accent: hex,
    }), 12, 1),
  }),
  motifs: arr(obj({ id: str(20), name: str(30), rows: arr({ type: 'string', pattern: '^[.maz]{8,48}$' }, 48, CUSTOM_MIN) }), 8),
  texts: arr(obj({
    id: str(20), text: str(40), placement: one('pallu-end', 'pallu-corner', 'inner-end', 'blouse-back', 'blouse-sleeve'),
    heightCm: num(0.8, 15), colour: hex, technique: one('woven', 'embroidered', 'painted'),
  }), 6),
  finishing: obj({
    fall: bool, fallColour: hex, pico: bool, tassels: one('none', 'knotted', 'kuchu', 'beaded'), tasselColour: hex, tasselLengthCm: num(2, 20),
    petticoat: one('none', 'six-panel', 'eight-panel', 'fish-cut', 'shaping'), petticoatColour: hex, preStitched: bool,
  }),
  blouse: obj({
    make: one('none', 'unstitched', 'stitched'), colour: hex, motif: str(), sleeveBorder: bool, frontNeck: str(), backNeck: str(), sleeve: str(),
    opening: str(), cut: one('darted', 'princess', 'katori'), padding: one('none', 'removable', 'stitched'),
    lining: one('none', 'cotton', 'shantoon', 'crepe'), piping: bool, pipingColour: hex, latkan: bool,
  }),
  // `heightCm` may be null, which the small schema cannot say, so it is taken out first and checked on its own.
  fit: obj({
    // 'video' and 'sample-blouse' are no longer offered; older saved designs still carry them.
    method: one('measurements', 'video', 'sample-blouse', 'later'), drape: str(),
    measurements: { type: 'object', properties: Object.fromEntries(MEASURES.map((m) => [m.id, num(0, 250)])) },
  }),
  occasion: str(120),
  notes: str(2000),
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const repeatsAnId = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size !== items.length

/** What the shape alone cannot say. */
function sound(design: Design): boolean {
  if ([design.pallu.sections, design.motifs, design.texts].some(repeatsAnId)) return false
  return design.motifs.every((m) => m.rows.every((r) => r.length === m.rows[0].length))
}

/** A usable design, or null with the reason logged. */
export function parseDesign(value: unknown): Design | null {
  const fit = isRecord(value) && isRecord(value.fit) ? value.fit : null
  const { heightCm, ...rest } = fit ?? {}
  const bad = problem(fit ? { ...(value as object), fit: rest } : value, DESIGN, 'design')
  if (bad) {
    console.warn(`Rejected a design: ${bad}`)
    return null
  }
  const design = value as Design
  if (heightCm !== null && !(typeof heightCm === 'number' && heightCm >= 100 && heightCm <= 230)) return null
  if (!sound(design)) return null
  const method: string = design.fit.method
  return method === 'measurements' || method === 'later' ? design : { ...design, fit: { ...design.fit, method: 'later' } }
}

export function fromJson(json: string): Design | null {
  try {
    return parseDesign(JSON.parse(json))
  } catch (error) {
    console.warn('Rejected a design that is not JSON', error)
    return null
  }
}

/** Not `randomUUID`: that exists only on https and localhost. */
export const freshId = (): string =>
  `wmi-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')}`

export const blankDesign = (): Design => newDesign(freshId())
