/**
 * Every way of changing a saree, in one list. The studio's controls, the in-app assistant and outside AI
 * clients (over MCP) all call these, so they share one set of limits, one undo history and one set of locks.
 *
 * Nothing here places an order. `prepare_order` only opens the review for the person.
 */
import { FIBRES, fibre } from './catalog'
import { DYES, toHex, type Hex } from './colour'
import { canLetter, CRAFTS, craftOf, startFrom, techniqueFor } from './crafts'
import type {
  Blouse, Border, Body, CustomMotif, Design, Finishing, MotifRef, PalluSection, PalluSectionKind, TextMark, TextPlacement,
} from './design'
import { CUSTOM_MAX, CUSTOM_MIN, MOTIFS } from './motifs'
import {
  BACK_NECKS, CUTS, DRAPES, FRONT_NECKS, LININGS, MEASURES, measureOf, OPENINGS, PADDING, PETTICOATS, SLEEVES, TASSELS,
  ZARI_OPTIONS, type Option,
} from './options'
import type { ObjectSchema, Schema } from './schema'
import { specRows } from './spec'

export class ActionError extends Error {}

export type Args = Record<string, unknown>

export type Change = { design: Design; label: string; note?: string }

export type ViewTarget = 'saree' | 'flat' | 'drape' | 'pallu' | 'border' | 'body' | 'blouse' | 'review'

type Base = { name: string; title: string; description: string; input: ObjectSchema }

export type Action = Base &
  (
    | { level: 'read'; read: (design: Design, args: Args) => unknown }
    | { level: 'change'; change: (design: Design, args: Args) => Change }
    /** Handled by the screen: showing a part, taking a picture, opening the review. */
    | { level: 'view' }
    | { level: 'history' }
  )

/* ---------- schema helpers ---------- */

const object = (properties: Record<string, Schema>, required: string[] = []): ObjectSchema => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const text = (description: string, maxLength = 200): Schema => ({ type: 'string', description, maxLength })
const pick = (values: readonly string[], description?: string): Schema => ({ type: 'string', enum: values, description })
const ids = (options: readonly Option[], description?: string): Schema => pick(options.map((o) => o.id), description)
const num = (minimum: number, maximum: number, description?: string): Schema => ({ type: 'number', minimum, maximum, description })
const flag = (description?: string): Schema => ({ type: 'boolean', description })
const colour = (what: string): Schema => text(`${what}: a dye name from list_options, or #RRGGBB.`, 40)
const motif = (what: string): Schema => text(`${what}: a motif id from list_options, or custom:<id> for one drawn with draw_motif.`, 60)

/* ---------- argument readers ---------- */

function hexArg(args: Args, key: string, fallback: Hex, allowed?: string[]): Hex {
  const value = args[key]
  if (value === undefined) return fallback
  const hex = toHex(String(value))
  if (!hex) throw new ActionError(`"${String(value)}" is not a colour. Use a dye name such as "panna", or #RRGGBB.`)
  if (allowed && !allowed.includes(hex)) {
    const names = DYES.filter((d) => allowed.includes(d.hex.toUpperCase())).map((d) => d.name)
    throw new ActionError(`This craft keeps its ground to: ${names.join(', ')}.`)
  }
  return hex
}

function motifArg<T extends string>(design: Design, args: Args, key: string, fallback: T): MotifRef | T {
  const value = args[key]
  if (value === undefined) return fallback
  const ref = String(value)
  const known = ref.startsWith('custom:') ? design.motifs.some((m) => `custom:${m.id}` === ref) : MOTIFS.some((m) => m.id === ref)
  if (!known) throw new ActionError(`There is no motif "${ref}". Motifs: ${MOTIFS.map((m) => m.id).join(', ')}, or draw one with draw_motif.`)
  return ref
}

const given = <T extends object>(args: Args, keys: (keyof T & string)[]): Partial<T> =>
  Object.fromEntries(keys.filter((k) => args[k] !== undefined).map((k) => [k, args[k]])) as Partial<T>

function requireOneOf<T extends string>(value: T, allowed: readonly T[], what: string, craftName: string): T {
  if (!allowed.includes(value)) throw new ActionError(`This studio offers ${craftName} with these ${what}s: ${allowed.join(', ')}.`)
  return value
}

function nextId(prefix: string, used: readonly string[]): string {
  let n = used.length + 1
  while (used.includes(`${prefix}${n}`)) n += 1
  return `${prefix}${n}`
}

/* ---------- craft ---------- */

/** Move a design to another craft, keeping every choice that craft can honestly make. */
export function adaptToCraft(design: Design, craftId: string): { design: Design; adjusted: string[] } {
  const craft = craftOf(craftId)
  const reference = craft.look(design)
  const adjusted: string[] = []
  const keep = <T,>(value: T, ok: boolean, otherwise: T, what: string): T => {
    if (ok) return value
    adjusted.push(what)
    return otherwise
  }
  const border = (side: Border, other: Border): Border => ({
    ...side,
    style: keep(side.style, craft.borders.includes(side.style), other.style, 'border style'),
  })
  const ground = (hex: Hex, otherwise: Hex) => keep(hex, !craft.ground || craft.ground.includes(hex.toUpperCase()), otherwise, 'ground colour')
  const next: Design = {
    ...design,
    craft: craft.id,
    cloth: { ...design.cloth, fibre: keep(design.cloth.fibre, craft.fibres.includes(design.cloth.fibre), reference.cloth.fibre, 'yarn') },
    body: {
      ...design.body,
      pattern: keep(design.body.pattern, craft.patterns.includes(design.body.pattern), reference.body.pattern, 'body pattern'),
      warp: ground(design.body.warp, reference.body.warp),
      weft: ground(design.body.weft, reference.body.weft),
    },
    zari: keep(design.zari, design.zari === 'none' ? !craft.zariRequired : craft.zari, reference.zari, 'zari'),
    border: { ...design.border, top: border(design.border.top, reference.border.top), bottom: border(design.border.bottom, reference.border.bottom) },
    pallu: {
      ...design.pallu,
      sections: design.pallu.sections.map((s) => ({ ...s, kind: keep(s.kind, craft.pallu.includes(s.kind), 'stripes', 'pallu sections') })),
    },
    texts: design.texts.map((t) => ({
      ...t,
      technique: keep(t.technique, canLetter(craft, t.technique), techniqueFor(craft), 'lettering technique'),
    })),
  }
  return { design: next, adjusted: [...new Set(adjusted)] }
}

const craftIds = CRAFTS.map((c) => c.id)

const CRAFT_ACTIONS: Action[] = [
  {
    name: 'start_from', title: 'Start from a craft look', level: 'change',
    description: 'Replace the colours, patterns, borders and pallu with the starting look of a craft. Keeps names, fit, own motifs and notes.',
    input: object({ craft: pick(craftIds) }, ['craft']),
    change: (design, args) => {
      const next = startFrom(String(args.craft), design)
      return { design: next, label: `Started from ${craftOf(next.craft).name}` }
    },
  },
  {
    name: 'set_craft', title: 'Change the craft', level: 'change',
    description: 'Keep the current design but have it made in another craft. Choices that craft cannot make are changed and reported.',
    input: object({ craft: pick(craftIds) }, ['craft']),
    change: (design, args) => {
      const { design: next, adjusted } = adaptToCraft(design, String(args.craft))
      const note = adjusted.length ? `To suit ${craftOf(next.craft).name}, changed: ${adjusted.join(', ')}.` : undefined
      return { design: next, label: `Craft: ${craftOf(next.craft).name}`, note }
    },
  },
]

/* ---------- cloth and colour ---------- */

const CLOTH_ACTIONS: Action[] = [
  {
    name: 'set_cloth', title: 'Yarn, length and width', level: 'change',
    description: 'Yarn, drape weight, six or nine yards, width in cm and whether a blouse piece is woven in.',
    input: object({
      fibre: pick(FIBRES.map((f) => f.id)), weight: pick(['light', 'medium', 'heavy']), length: pick(['six-yard', 'nine-yard']),
      widthCm: num(100, 125), blousePiece: flag(),
    }),
    change: (design, args) => {
      const craft = craftOf(design.craft)
      if (args.fibre !== undefined && !craft.fibres.includes(String(args.fibre))) {
        throw new ActionError(`This studio offers ${craft.name} on: ${craft.fibres.map((f) => fibre(f)?.name ?? f).join(', ')}.`)
      }
      const cloth = { ...design.cloth, ...given<Design['cloth']>(args, ['fibre', 'weight', 'length', 'widthCm', 'blousePiece']) }
      return { design: { ...design, cloth }, label: 'Cloth' }
    },
  },
  {
    name: 'set_zari', title: 'Zari', level: 'change',
    description: 'What the gold and silver threads are: pure, imitation, metallic or none.',
    input: object({ zari: ids(ZARI_OPTIONS) }, ['zari']),
    change: (design, args) => {
      const craft = craftOf(design.craft)
      const zari = args.zari as Design['zari']
      if (zari !== 'none' && !craft.zari) throw new ActionError(`This studio does not offer ${craft.name} with zari.`)
      if (zari === 'none' && craft.zariRequired) throw new ActionError(`This studio offers ${craft.name} only with zari.`)
      return { design: { ...design, zari }, label: 'Zari' }
    },
  },
  {
    name: 'set_colours', title: 'Colour the whole saree', level: 'change',
    description: 'Set several colours at once: body (warp and weft), motif, accent, border ground, border thread, pallu ground, blouse. Give only what should change.',
    input: object({
      body: colour('Body ground'), motif: colour('Body motif'), accent: colour('Accent'), border: colour('Border ground'),
      thread: colour('Border and pallu thread'), pallu: colour('Pallu ground'), blouse: colour('Blouse'),
    }),
    change: (design, args) => ({ design: recolour(design, args), label: 'Colours' }),
  },
]

function recolour(design: Design, args: Args): Design {
  const { body, border, pallu } = design
  const ground = craftOf(design.craft).ground
  const warp = hexArg(args, 'body', body.warp, ground)
  const side = (b: Border): Border => ({
    ...b,
    ground: hexArg(args, 'border', b.ground),
    thread: hexArg(args, 'thread', b.thread),
    accent: hexArg(args, 'accent', b.accent),
  })
  return {
    ...design,
    body: {
      ...body,
      warp,
      weft: args.body === undefined ? body.weft : warp,
      motifColour: hexArg(args, 'motif', body.motifColour),
      accent: hexArg(args, 'accent', body.accent),
    },
    border: { ...border, top: side(border.top), bottom: side(border.bottom) },
    pallu: {
      ...pallu,
      ground: hexArg(args, 'pallu', pallu.ground),
      sections: pallu.sections.map((s) => ({ ...s, thread: hexArg(args, 'thread', s.thread), accent: hexArg(args, 'accent', s.accent) })),
    },
    blouse: { ...design.blouse, colour: hexArg(args, 'blouse', design.blouse.colour) },
  }
}

/* ---------- body ---------- */

function setBody(design: Design, args: Args): Change {
  const craft = craftOf(design.craft)
  const b = design.body
  const pattern = (args.pattern ?? b.pattern) as Body['pattern']
  if (args.pattern !== undefined) requireOneOf(pattern, craft.patterns, 'body pattern', craft.name)
  const body: Body = {
    ...b,
    ...given<Body>(args, ['motifSizeCm', 'spacingCm', 'arrangement', 'mirror', 'stripeWidthCm', 'stripeGapCm']),
    pattern,
    motif: motifArg(design, args, 'motif', b.motif),
    warp: hexArg(args, 'warp', b.warp, craft.ground),
    weft: hexArg(args, 'weft', b.weft, craft.ground),
    motifColour: hexArg(args, 'motifColour', b.motifColour),
    accent: hexArg(args, 'accent', b.accent),
    stripeColour: hexArg(args, 'stripeColour', b.stripeColour),
  }
  return { design: { ...design, body }, label: 'Body' }
}

const BODY_ACTIONS: Action[] = [
  {
    name: 'set_body', title: 'Body', level: 'change',
    description: 'The main field: warp and weft colour (different colours give a shot effect), pattern, motif, its size, spacing and arrangement, and stripes.',
    input: object({
      warp: colour('Warp'), weft: colour('Weft'),
      pattern: pick(['plain', 'butis', 'jaal', 'stripes', 'checks', 'bands', 'leheriya']),
      motif: motif('Motif'), motifSizeCm: num(0.8, 20), spacingCm: num(2, 40),
      arrangement: pick(['grid', 'half-drop', 'brick', 'scatter', 'diagonal']), mirror: flag('Alternate motifs face each other.'),
      motifColour: colour('Motif'), accent: colour('Accent'),
      stripeWidthCm: num(0.2, 20), stripeGapCm: num(0.2, 40), stripeColour: colour('Stripe'),
    }),
    change: setBody,
  },
]

/* ---------- borders ---------- */

const SIDE = pick(['top', 'bottom', 'both'], 'top is the waist edge, bottom is the floor edge.')

type SideName = 'top' | 'bottom' | 'both'

function withSides(design: Design, side: SideName, edit: (b: Border) => Border): Design {
  const { border } = design
  const linked = border.linked && side === 'both'
  return {
    ...design,
    border: {
      top: side === 'bottom' ? border.top : edit(border.top),
      bottom: side === 'top' ? border.bottom : edit(border.bottom),
      linked: side === 'both' ? border.linked : linked,
    },
  }
}

const sideOf = (design: Design, args: Args): SideName => (args.side as SideName | undefined) ?? (design.border.linked ? 'both' : 'bottom')

function editBorder(design: Design, args: Args, border: Border): Border {
  const craft = craftOf(design.craft)
  if (args.style !== undefined) requireOneOf(args.style as Border['style'], craft.borders, 'border', craft.name)
  return {
    ...border,
    ...given<Border>(args, ['style', 'widthCm']),
    ground: hexArg(args, 'ground', border.ground),
    thread: hexArg(args, 'thread', border.thread),
    accent: hexArg(args, 'accent', border.accent),
    motif: motifArg(design, args, 'motif', border.motif),
  }
}

const BORDER_ACTIONS: Action[] = [
  {
    name: 'set_border', title: 'Border', level: 'change',
    description: 'Style, width in cm, colours and motif of one or both borders. Choosing one side unlinks the two.',
    input: object({
      side: SIDE, style: pick(['none', 'plain', 'stripes', 'temple', 'vine', 'motif', 'rudraksha']), widthCm: num(1, 30),
      ground: colour('Ground'), thread: colour('Thread'), accent: colour('Accent'), motif: motif('Motif'),
    }),
    change: (design, args) => {
      const side = sideOf(design, args)
      return { design: withSides(design, side, (b) => editBorder(design, args, b)), label: side === 'both' ? 'Borders' : `${side === 'top' ? 'Upper' : 'Lower'} border` }
    },
  },
  {
    name: 'set_border_lines', title: 'Fine lines beside the border', level: 'change',
    description: 'The narrow lines between border and body, outermost first. An empty list removes them.',
    input: object({
      side: SIDE,
      lines: { type: 'array', maxItems: 5, items: object({ widthMm: num(0.5, 20), colour: colour('Line') }, ['widthMm', 'colour']) },
    }, ['lines']),
    change: (design, args) => {
      const lines = (args.lines as { widthMm: number; colour: string }[]).map((l) => ({ widthMm: l.widthMm, colour: hexArg(l, 'colour', '#000000') }))
      return { design: withSides(design, sideOf(design, args), (b) => ({ ...b, lines })), label: 'Border lines' }
    },
  },
  {
    name: 'link_borders', title: 'Match the two borders', level: 'change',
    description: 'linked=true copies the lower border to the upper one and edits them together from then on.',
    input: object({ linked: flag() }, ['linked']),
    change: (design, args) => {
      const linked = Boolean(args.linked)
      const { top, bottom } = design.border
      return { design: { ...design, border: { top: linked ? { ...bottom } : top, bottom, linked } }, label: linked ? 'Matched borders' : 'Separate borders' }
    },
  },
]

/* ---------- pallu ---------- */

const KINDS = ['plain', 'stripes', 'motif-row', 'panel', 'jaal', 'temple'] as const
const sectionFields = {
  kind: pick(KINDS), heightCm: num(1, 100, 'Measured along the saree. Sections are scaled to fill the pallu.'),
  motif: motif('Motif'), thread: colour('Thread'), accent: colour('Accent'),
}

function sectionIndex(design: Design, id: unknown): number {
  const index = design.pallu.sections.findIndex((s) => s.id === id)
  if (index < 0) throw new ActionError(`There is no pallu section "${String(id)}". Sections: ${design.pallu.sections.map((s) => s.id).join(', ')}.`)
  return index
}

function editSection(design: Design, args: Args, section: PalluSection): PalluSection {
  const craft = craftOf(design.craft)
  const kind = (args.kind ?? section.kind) as PalluSectionKind
  if (args.kind !== undefined) requireOneOf(kind, craft.pallu, 'pallu section', craft.name)
  return {
    ...section,
    ...given<PalluSection>(args, ['heightCm']),
    kind,
    motif: motifArg(design, args, 'motif', section.motif),
    thread: hexArg(args, 'thread', section.thread),
    accent: hexArg(args, 'accent', section.accent),
  }
}

const withSections = (design: Design, sections: PalluSection[]): Design => ({ ...design, pallu: { ...design.pallu, sections } })

const PALLU_ACTIONS: Action[] = [
  {
    name: 'set_pallu', title: 'Pallu', level: 'change',
    description: 'Pallu length in cm, ground colour and the corner motif ("none" removes it).',
    input: object({ lengthCm: num(30, 120), ground: colour('Ground'), corner: motif('Corner motif, or "none"'), cornerSizeCm: num(5, 30) }),
    change: (design, args) => {
      const p = design.pallu
      const corner = args.corner === 'none' ? 'none' : motifArg(design, args, 'corner', p.corner)
      const pallu = { ...p, ...given<Design['pallu']>(args, ['lengthCm', 'cornerSizeCm']), ground: hexArg(args, 'ground', p.ground), corner }
      return { design: { ...design, pallu }, label: 'Pallu' }
    },
  },
  {
    name: 'add_pallu_section', title: 'Add a pallu band', level: 'change',
    description: 'Add a band to the pallu. Bands are listed from the body towards the outer end; position 0 is next to the body.',
    input: object({ ...sectionFields, position: { type: 'integer', minimum: 0, maximum: 12 } }, ['kind']),
    change: (design, args) => {
      const { sections } = design.pallu
      if (sections.length >= 12) throw new ActionError('A pallu takes up to 12 bands. Remove one first.')
      const base: PalluSection = {
        id: nextId('s', sections.map((s) => s.id)), kind: 'plain', heightCm: 10,
        motif: craftOf(design.craft).motifs[0], thread: design.border.bottom.thread, accent: design.border.bottom.accent,
      }
      const position = Math.min(Number(args.position ?? sections.length), sections.length)
      return { design: withSections(design, sections.toSpliced(position, 0, editSection(design, args, base))), label: 'Added a pallu band' }
    },
  },
  {
    name: 'update_pallu_section', title: 'Change a pallu band', level: 'change',
    description: 'Change one pallu band by its id (see get_design).',
    input: object({ id: text('Band id, such as s2.', 20), ...sectionFields }, ['id']),
    change: (design, args) => {
      const index = sectionIndex(design, args.id)
      const { sections } = design.pallu
      return { design: withSections(design, sections.with(index, editSection(design, args, sections[index]))), label: 'Pallu band' }
    },
  },
  {
    name: 'remove_pallu_section', title: 'Remove a pallu band', level: 'change', description: 'Remove one pallu band by its id.',
    input: object({ id: text('Band id.', 20) }, ['id']),
    change: (design, args) => {
      const index = sectionIndex(design, args.id)
      if (design.pallu.sections.length === 1) throw new ActionError('The pallu keeps at least one band. Make it plain instead.')
      return { design: withSections(design, design.pallu.sections.toSpliced(index, 1)), label: 'Removed a pallu band' }
    },
  },
  {
    name: 'move_pallu_section', title: 'Reorder pallu bands', level: 'change', description: 'Move a band to another position. 0 is next to the body.',
    input: object({ id: text('Band id.', 20), position: { type: 'integer', minimum: 0, maximum: 12 } }, ['id', 'position']),
    change: (design, args) => {
      const index = sectionIndex(design, args.id)
      const section = design.pallu.sections[index]
      const rest = design.pallu.sections.toSpliced(index, 1)
      return { design: withSections(design, rest.toSpliced(Math.min(Number(args.position), rest.length), 0, section)), label: 'Reordered the pallu' }
    },
  },
]

/* ---------- names, dates and own motifs ---------- */

const PLACEMENTS: TextPlacement[] = ['pallu-end', 'pallu-corner', 'inner-end', 'blouse-back', 'blouse-sleeve']
const textFields = {
  text: { type: 'string', minLength: 1, maxLength: 40, description: 'A name, date or short line, in any script.' } as Schema,
  placement: pick(PLACEMENTS), heightCm: num(0.8, 15), colour: colour('Lettering'), technique: pick(['woven', 'embroidered', 'painted']),
}

function editText(design: Design, args: Args, mark: TextMark): TextMark {
  const technique = (args.technique ?? mark.technique) as TextMark['technique']
  const craft = craftOf(design.craft)
  if (technique === 'woven' && craft.ownDrawing !== 'woven') throw new ActionError(`This studio does not offer woven lettering on ${craft.name}. ${craft.ownDrawingNote}`)
  if (technique === 'painted' && craft.ownDrawing !== 'painted') throw new ActionError(`Lettering is painted only on a hand-painted saree. Use ${techniqueFor(craft)}.`)
  return { ...mark, ...given<TextMark>(args, ['text', 'placement', 'heightCm']), technique, colour: hexArg(args, 'colour', mark.colour) }
}

function textIndex(design: Design, id: unknown): number {
  const index = design.texts.findIndex((t) => t.id === id)
  if (index < 0) throw new ActionError(`There is no lettering "${String(id)}".`)
  return index
}

function drawMotif(design: Design, args: Args): Change {
  const rows = args.rows as string[]
  const width = rows[0].length
  if (width < CUSTOM_MIN || width > CUSTOM_MAX || rows.some((r) => r.length !== width || !/^[.maz]+$/.test(r))) {
    throw new ActionError(`Every row needs the same length, ${CUSTOM_MIN} to ${CUSTOM_MAX}, using only . (ground) m (motif) a (accent) z (zari).`)
  }
  if (!rows.some((r) => /[maz]/.test(r))) throw new ActionError('The motif is empty. Mark some cells with m, a or z.')
  const existing = design.motifs.findIndex((m) => m.id === args.id)
  if (args.id !== undefined && existing < 0) throw new ActionError(`There is no own motif "${String(args.id)}". Leave id out to draw a new one.`)
  if (existing < 0 && design.motifs.length >= 8) throw new ActionError('A saree keeps up to 8 own motifs. Delete one first.')
  const id = existing >= 0 ? design.motifs[existing].id : nextId('c', design.motifs.map((m) => m.id))
  const drawn: CustomMotif = { id, name: String(args.name), rows }
  const motifs = existing >= 0 ? design.motifs.with(existing, drawn) : [...design.motifs, drawn]
  return { design: { ...design, motifs }, label: `Drew "${drawn.name}"`, note: `Use it anywhere as custom:${id}.` }
}

function deleteMotif(design: Design, args: Args): Change {
  const ref = `custom:${String(args.id)}`
  if (!design.motifs.some((m) => m.id === args.id)) throw new ActionError(`There is no own motif "${String(args.id)}".`)
  const fallback = craftOf(design.craft).motifs[0]
  const swap = <T extends string>(m: T): T | string => (m === ref ? fallback : m)
  return {
    label: 'Deleted an own motif',
    design: {
      ...design,
      motifs: design.motifs.filter((m) => m.id !== args.id),
      body: { ...design.body, motif: swap(design.body.motif) },
      border: {
        ...design.border,
        top: { ...design.border.top, motif: swap(design.border.top.motif) },
        bottom: { ...design.border.bottom, motif: swap(design.border.bottom.motif) },
      },
      pallu: {
        ...design.pallu,
        corner: design.pallu.corner === ref ? 'none' : design.pallu.corner,
        sections: design.pallu.sections.map((s) => ({ ...s, motif: swap(s.motif) })),
      },
      blouse: { ...design.blouse, motif: design.blouse.motif === ref ? 'none' : design.blouse.motif },
    },
  }
}

const NAME_ACTIONS: Action[] = [
  {
    name: 'add_text', title: 'Add a name or date', level: 'change',
    description: 'Put a name, date or short line on the saree or blouse.',
    input: object(textFields, ['text', 'placement']),
    change: (design, args) => {
      if (design.texts.length >= 6) throw new ActionError('Up to 6 pieces of lettering. Remove one first.')
      const base: TextMark = {
        id: nextId('t', design.texts.map((t) => t.id)), text: '', placement: 'pallu-end', heightCm: 3,
        colour: design.border.bottom.thread, technique: techniqueFor(craftOf(design.craft)),
      }
      return { design: { ...design, texts: [...design.texts, editText(design, args, base)] }, label: 'Added lettering' }
    },
  },
  {
    name: 'update_text', title: 'Change lettering', level: 'change', description: 'Change one piece of lettering by its id.',
    input: object({ id: text('Lettering id, such as t1.', 20), ...textFields }, ['id']),
    change: (design, args) => {
      const index = textIndex(design, args.id)
      return { design: { ...design, texts: design.texts.with(index, editText(design, args, design.texts[index])) }, label: 'Lettering' }
    },
  },
  {
    name: 'remove_text', title: 'Remove lettering', level: 'change', description: 'Remove one piece of lettering by its id.',
    input: object({ id: text('Lettering id.', 20) }, ['id']),
    change: (design, args) => ({ design: { ...design, texts: design.texts.toSpliced(textIndex(design, args.id), 1) }, label: 'Removed lettering' }),
  },
  {
    name: 'draw_motif', title: 'Draw your own motif', level: 'change',
    description: 'Draw a motif as a loom graph: a list of equal-length rows of . (ground), m (motif colour), a (accent), z (zari). Give id to redraw one.',
    input: object({
      name: { type: 'string', minLength: 1, maxLength: 30 },
      rows: { type: 'array', minItems: CUSTOM_MIN, maxItems: CUSTOM_MAX, items: text('One row of the graph.', CUSTOM_MAX) },
      id: text('Existing own-motif id to redraw.', 20),
    }, ['name', 'rows']),
    change: drawMotif,
  },
  {
    name: 'delete_motif', title: 'Delete your own motif', level: 'change', description: 'Delete an own motif. Places that used it fall back to a library motif.',
    input: object({ id: text('Own-motif id, such as c1.', 20) }, ['id']),
    change: deleteMotif,
  },
]

/* ---------- blouse, finishing, fit, notes ---------- */

function setFit(design: Design, args: Args): Change {
  const measurements = { ...design.fit.measurements }
  const asked = (args.measurements ?? {}) as Record<string, number>
  for (const [id, value] of Object.entries(asked)) {
    const measure = measureOf(id)
    if (!measure) throw new ActionError(`Unknown measurement "${id}". See list_options with what="measurements".`)
    if (value === 0 && id !== 'heel_height') delete measurements[id]
    else if (value < measure.min || value > measure.max) throw new ActionError(`${measure.name} of ${value} cm looks wrong; expected ${measure.min} to ${measure.max} cm.`)
    else measurements[id] = value
  }
  const heightCm = 'height' in asked ? (measurements.height ?? null) : design.fit.heightCm
  const method = (args.method ?? (args.measurements ? 'measurements' : design.fit.method)) as Design['fit']['method']
  const fit = { ...design.fit, ...given<Design['fit']>(args, ['drape']), method, measurements, heightCm }
  return { design: { ...design, fit }, label: 'Fit' }
}

const FIT_ACTIONS: Action[] = [
  {
    name: 'set_blouse', title: 'Blouse', level: 'change',
    description: 'Whether a blouse is wanted, unstitched or stitched to measure, and its colour, motif, necks, sleeves, opening, cut, padding, lining, piping and tassels.',
    input: object({
      make: pick(['none', 'unstitched', 'stitched']), colour: colour('Blouse'), motif: motif('Motif, or "none"'), sleeveBorder: flag(),
      frontNeck: ids(FRONT_NECKS), backNeck: ids(BACK_NECKS), sleeve: ids(SLEEVES), opening: ids(OPENINGS), cut: ids(CUTS),
      padding: ids(PADDING), lining: ids(LININGS), piping: flag(), pipingColour: colour('Piping'), latkan: flag(),
    }),
    change: (design, args) => {
      const b = design.blouse
      const blouse: Blouse = {
        ...b,
        ...given<Blouse>(args, ['make', 'sleeveBorder', 'frontNeck', 'backNeck', 'sleeve', 'opening', 'cut', 'padding', 'lining', 'piping', 'latkan']),
        colour: hexArg(args, 'colour', b.colour),
        pipingColour: hexArg(args, 'pipingColour', b.pipingColour),
        motif: args.motif === 'none' ? 'none' : motifArg(design, args, 'motif', b.motif),
      }
      return { design: { ...design, blouse }, label: 'Blouse' }
    },
  },
  {
    name: 'set_finishing', title: 'Finishing', level: 'change',
    description: 'Fall, pico hem, pallu tassels, petticoat and pre-stitching.',
    input: object({
      fall: flag(), fallColour: colour('Fall'), pico: flag(), tassels: ids(TASSELS), tasselColour: colour('Tassel'), tasselLengthCm: num(2, 20),
      petticoat: ids(PETTICOATS), petticoatColour: colour('Petticoat'), preStitched: flag(),
    }),
    change: (design, args) => {
      const f = design.finishing
      const finishing: Finishing = {
        ...f,
        ...given<Finishing>(args, ['fall', 'pico', 'tassels', 'tasselLengthCm', 'petticoat', 'preStitched']),
        fallColour: hexArg(args, 'fallColour', f.fallColour),
        tasselColour: hexArg(args, 'tasselColour', f.tasselColour),
        petticoatColour: hexArg(args, 'petticoatColour', f.petticoatColour),
      }
      return { design: { ...design, finishing }, label: 'Finishing' }
    },
  },
  {
    name: 'set_fit', title: 'Drape and measurements', level: 'change',
    description: 'Drape style, whether the fit is from measurements or decided later, and measurements in cm by id (0 clears one). Only enter measurements the person gave you.',
    input: object({
      drape: ids(DRAPES), method: pick(['measurements', 'later']),
      measurements: { type: 'object', properties: {}, additionalProperties: { type: 'number', minimum: 0, maximum: 250 } },
    }),
    change: setFit,
  },
  {
    name: 'set_notes', title: 'Name the saree and add notes', level: 'change',
    description: 'The name of the design, the occasion, and notes to the atelier.',
    input: object({ name: { type: 'string', minLength: 1, maxLength: 60 }, occasion: text('Occasion.', 120), notes: text('Notes to the atelier.', 2000) }),
    change: (design, args) => ({ design: { ...design, ...given<Design>(args, ['name', 'occasion', 'notes']) }, label: 'Name and notes' }),
  },
]

/* ---------- reading, looking, history ---------- */

const LISTS = ['crafts', 'colours', 'motifs', 'fibres', 'zari', 'drapes', 'blouse', 'finishing', 'measurements'] as const

function listOptions(design: Design, args: Args): unknown {
  switch (args.what as (typeof LISTS)[number]) {
    case 'crafts':
      return CRAFTS.map((c) => ({
        id: c.id, name: c.name, kind: c.kind, place: c.place, technique: c.technique, ownDrawing: c.ownDrawingNote,
        fibres: c.fibres, patterns: c.patterns, borders: c.borders, palluBands: c.pallu, motifs: c.motifs, zari: c.zari, zariRequired: c.zariRequired ?? false, limits: c.notes,
      }))
    case 'colours': return DYES
    case 'motifs': return MOTIFS.map((m) => ({ id: m.id, name: m.name, usualForCraft: craftOf(design.craft).motifs.includes(m.id) }))
    case 'fibres': return FIBRES.map((f) => ({ ...f, offeredForCraft: craftOf(design.craft).fibres.includes(f.id) }))
    case 'zari': return ZARI_OPTIONS
    case 'drapes': return DRAPES
    case 'blouse': return { frontNecks: FRONT_NECKS, backNecks: BACK_NECKS, sleeves: SLEEVES, openings: OPENINGS, cuts: CUTS, padding: PADDING, linings: LININGS }
    case 'finishing': return { tassels: TASSELS, petticoats: PETTICOATS }
    case 'measurements': return MEASURES
  }
}

const VIEWS = ['saree', 'flat', 'drape', 'pallu', 'border', 'body', 'blouse'] as const

const OTHER_ACTIONS: Action[] = [
  {
    name: 'get_design', title: 'Read the design', level: 'read',
    description: 'The saree as it is now: every choice in words, the raw values with ids, what the atelier must confirm and what the person has locked. Body measurements are not shown to you, only which ids are filled. Call this before changing anything.',
    input: object({}),
    read: (design) => ({ design, spec: specRows(design).map((r) => `${r.part} | ${r.label}: ${r.value}`) }),
  },
  {
    name: 'list_options', title: 'List the choices', level: 'read', description: 'The crafts, colours, motifs, yarns and other choices on offer.',
    input: object({ what: pick(LISTS) }, ['what']), read: listOptions,
  },
  {
    name: 'show_part', title: 'Show a part to the person', level: 'view', description: 'Turn the screen to the whole saree, the drape or one part.',
    input: object({ view: pick(VIEWS) }, ['view']),
  },
  {
    name: 'render_preview', title: 'Look at the design', level: 'view',
    description: 'Get a picture of the design as it is now: the flat cloth, the drape, or a close view of one part.',
    input: object({ view: pick(VIEWS) }, ['view']),
  },
  {
    name: 'prepare_order', title: 'Open the review', level: 'view',
    description: 'Open the review sheet so the person can check everything and send it to the atelier themselves. This does not send or order anything.',
    input: object({}),
  },
  { name: 'undo', title: 'Undo', level: 'history', description: 'Take back your last change.', input: object({}) },
  { name: 'redo', title: 'Redo', level: 'history', description: 'Put back what undo removed.', input: object({}) },
]

export const ACTIONS: readonly Action[] = [
  ...OTHER_ACTIONS, ...CRAFT_ACTIONS, ...CLOTH_ACTIONS, ...BODY_ACTIONS, ...BORDER_ACTIONS, ...PALLU_ACTIONS, ...NAME_ACTIONS, ...FIT_ACTIONS,
]

export const actionNamed = (name: string): Action | undefined => ACTIONS.find((a) => a.name === name)

/** The actions as tool definitions, for the assistant and for MCP. */
export const toolDefs = () =>
  ACTIONS.map(({ name, title, description, input, level }) => ({ name, title, description, inputSchema: input, level }))
