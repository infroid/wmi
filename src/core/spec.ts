/**
 * The design in words: what the person reviews, what the atelier receives and what change cards show.
 * One list of rows feeds all three, so they can never disagree.
 */
import { fibre } from './catalog'
import { colourName, isZari } from './colour'
import { craftOf } from './crafts'
import type { Border, Design, PalluSection } from './design'
import { totalLengthCm } from './design'
import { motifName } from './motif-names'
import {
  BACK_NECKS, CUTS, DRAPES, FRONT_NECKS, LININGS, measureOf, OPENINGS, PADDING, PETTICOATS, SLEEVES, TASSELS, ZARI_OPTIONS,
  type Option,
} from './options'

export type Part = 'cloth' | 'body' | 'border' | 'pallu' | 'blouse' | 'finish' | 'names' | 'fit'

export const PARTS: readonly { id: Part; name: string }[] = [
  { id: 'cloth', name: 'Cloth and loom' },
  { id: 'body', name: 'Body' },
  { id: 'border', name: 'Border' },
  { id: 'pallu', name: 'Pallu' },
  { id: 'names', name: 'Names and dates' },
  { id: 'blouse', name: 'Blouse' },
  { id: 'finish', name: 'Finishing' },
  { id: 'fit', name: 'Drape and fit' },
]

export type Row = { key: string; part: Part; label: string; value: string }

const optionName = (options: readonly Option[], id: string) => options.find((o) => o.id === id)?.name ?? id
const shade = (hex: string) => (isZari(hex) ? colourName(hex) : `${colourName(hex)} (${hex.toUpperCase()})`)
const yes = (value: boolean) => (value ? 'Yes' : 'No')
const words = (id: string) => id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' ')

type Add = (part: Part, key: string, label: string, value: string) => void

function cloth(design: Design, add: Add): void {
  const craft = craftOf(design.craft)
  add('cloth', 'craft', 'Craft', `${craft.name}, ${craft.place}`)
  add('cloth', 'fibre', 'Yarn', fibre(design.cloth.fibre)?.name ?? design.cloth.fibre)
  add('cloth', 'weight', 'Drape weight', words(design.cloth.weight))
  add('cloth', 'length', 'Length', `${design.cloth.length === 'nine-yard' ? 'Nine yards' : 'Six yards'}, ${(totalLengthCm(design) / 100).toFixed(2)} m in all`)
  add('cloth', 'width', 'Width', `${design.cloth.widthCm} cm`)
  add('cloth', 'blousePiece', 'Blouse piece', yes(design.cloth.blousePiece))
  add('cloth', 'zari', 'Zari', optionName(ZARI_OPTIONS, design.zari))
}

function body(design: Design, add: Add): void {
  const b = design.body
  add('body', 'warp', 'Warp colour', shade(b.warp))
  add('body', 'weft', 'Weft colour', shade(b.weft))
  add('body', 'pattern', 'Pattern', words(b.pattern))
  if (b.pattern === 'butis' || b.pattern === 'jaal') {
    add('body', 'motif', 'Motif', motifName(design, b.motif))
    add('body', 'motifColour', 'Motif colour', shade(b.motifColour))
    add('body', 'accent', 'Motif accent', shade(b.accent))
    add('body', 'motifSize', 'Motif size', `${b.motifSizeCm} cm`)
    add('body', 'spacing', 'Spacing', `${b.spacingCm} cm`)
    add('body', 'arrangement', 'Arrangement', `${words(b.arrangement)}${b.mirror ? ', mirrored' : ''}`)
  }
  if (b.pattern === 'stripes' || b.pattern === 'checks' || b.pattern === 'bands' || b.pattern === 'leheriya') {
    add('body', 'stripe', 'Stripes', `${b.stripeWidthCm} cm wide, ${b.stripeGapCm} cm apart, ${shade(b.stripeColour)}`)
  }
}

function borderText(design: Design, border: Border): string {
  if (border.style === 'none') return 'No border'
  const motif = border.style === 'motif' || border.style === 'vine' ? `, ${motifName(design, border.motif)}` : ''
  const lines = border.lines.length ? `, ${border.lines.map((l) => `${l.widthMm} mm ${colourName(l.colour)}`).join(' and ')} line` : ''
  return `${words(border.style)}${motif}, ${border.widthCm} cm, ${shade(border.thread)} on ${shade(border.ground)}, accent ${shade(border.accent)}${lines}`
}

function sectionText(design: Design, s: PalluSection): string {
  const motif = s.kind === 'plain' || s.kind === 'stripes' || s.kind === 'temple' ? '' : ` of ${motifName(design, s.motif)}`
  return `${words(s.kind)}${motif}, ${s.heightCm} cm, ${colourName(s.thread)} and ${colourName(s.accent)}`
}

function borders(design: Design, add: Add): void {
  const { top, bottom, linked } = design.border
  if (linked) {
    add('border', 'border', 'Both borders', borderText(design, bottom))
    return
  }
  add('border', 'borderTop', 'Upper border', borderText(design, top))
  add('border', 'borderBottom', 'Lower border', borderText(design, bottom))
}

function pallu(design: Design, add: Add): void {
  const p = design.pallu
  add('pallu', 'palluLength', 'Length', `${p.lengthCm} cm`)
  add('pallu', 'palluGround', 'Ground colour', shade(p.ground))
  p.sections.forEach((s, i) => add('pallu', `section-${s.id}`, `Section ${i + 1}`, sectionText(design, s)))
  add('pallu', 'corner', 'Corner motif', p.corner === 'none' ? 'None' : `${motifName(design, p.corner)}, ${p.cornerSizeCm} cm`)
}

function names(design: Design, add: Add): void {
  for (const t of design.texts) {
    add('names', `text-${t.id}`, words(t.placement), `"${t.text}", ${t.technique}, ${t.heightCm} cm high, ${colourName(t.colour)}`)
  }
  for (const m of design.motifs) {
    add('names', `motif-${m.id}`, 'Own motif', `${m.name}, ${m.rows[0].length} by ${m.rows.length} graph`)
  }
}

function blouse(design: Design, add: Add): void {
  const b = design.blouse
  add('blouse', 'make', 'Blouse', b.make === 'none' ? 'Not wanted' : b.make === 'stitched' ? 'Stitched to measure' : 'Unstitched cloth')
  if (b.make === 'none') return
  add('blouse', 'blouseColour', 'Colour', shade(b.colour))
  add('blouse', 'blouseMotif', 'Motif', b.motif === 'none' ? 'Plain' : motifName(design, b.motif))
  add('blouse', 'sleeveBorder', 'Sleeve border', yes(b.sleeveBorder))
  if (b.make !== 'stitched') return
  add('blouse', 'frontNeck', 'Front neck', optionName(FRONT_NECKS, b.frontNeck))
  add('blouse', 'backNeck', 'Back neck', optionName(BACK_NECKS, b.backNeck))
  add('blouse', 'sleeve', 'Sleeve', optionName(SLEEVES, b.sleeve))
  add('blouse', 'opening', 'Opening', optionName(OPENINGS, b.opening))
  add('blouse', 'cut', 'Cut', optionName(CUTS, b.cut))
  add('blouse', 'padding', 'Padding', optionName(PADDING, b.padding))
  add('blouse', 'lining', 'Lining', optionName(LININGS, b.lining))
  add('blouse', 'piping', 'Piping', b.piping ? shade(b.pipingColour) : 'No')
  add('blouse', 'latkan', 'Latkan tassels', yes(b.latkan))
}

function finish(design: Design, add: Add): void {
  const f = design.finishing
  add('finish', 'fall', 'Fall', f.fall ? shade(f.fallColour) : 'No')
  add('finish', 'pico', 'Pico hem', yes(f.pico))
  add('finish', 'tassels', 'Pallu tassels', f.tassels === 'none' ? 'None' : `${optionName(TASSELS, f.tassels)}, ${f.tasselLengthCm} cm, ${shade(f.tasselColour)}`)
  add('finish', 'petticoat', 'Petticoat', f.petticoat === 'none' ? 'None' : `${optionName(PETTICOATS, f.petticoat)}, ${shade(f.petticoatColour)}`)
  add('finish', 'preStitched', 'Pre-stitched', yes(f.preStitched))
}

function fit(design: Design, add: Add): void {
  const f = design.fit
  const method = { measurements: 'My measurements', video: 'Video fitting', 'sample-blouse': 'I will send a blouse that fits', later: 'Decide with the atelier' }
  add('fit', 'drape', 'Drape', optionName(DRAPES, f.drape))
  add('fit', 'method', 'Fit from', method[f.method])
  if (f.heightCm !== null) add('fit', 'height', 'Height', `${f.heightCm} cm`)
  for (const [id, value] of Object.entries(f.measurements)) add('fit', `m-${id}`, measureOf(id)?.name ?? id, `${value} cm`)
}

export function specRows(design: Design): Row[] {
  const rows: Row[] = []
  const add: Add = (part, key, label, value) => rows.push({ part, key, label, value })
  for (const section of [cloth, body, borders, pallu, names, blouse, finish, fit]) section(design, add)
  return rows
}

export type Difference = { key: string; part: Part; label: string; from: string | null; to: string | null }

export function differences(before: Design, after: Design): Difference[] {
  const a = new Map(specRows(before).map((r) => [r.key, r]))
  const b = new Map(specRows(after).map((r) => [r.key, r]))
  const out: Difference[] = []
  for (const [key, row] of b) {
    const old = a.get(key)
    if (old?.value !== row.value) out.push({ key, part: row.part, label: row.label, from: old?.value ?? null, to: row.value })
  }
  for (const [key, row] of a) if (!b.has(key)) out.push({ key, part: row.part, label: row.label, from: row.value, to: null })
  return out
}

export function describe(d: Difference): string {
  const part = PARTS.find((p) => p.id === d.part)?.name ?? d.part
  if (d.from === null) return `${part}, ${d.label.toLowerCase()}: added ${d.to}`
  if (d.to === null) return `${part}, ${d.label.toLowerCase()}: removed`
  return `${part}, ${d.label.toLowerCase()}: ${d.from} → ${d.to}`
}

/** Who decided each row, read from the history: the look, the person or an assistant. */
export function chosenBy(log: readonly { design: Design; label: string; by: string }[]): Map<string, string> {
  const who = new Map<string, string>()
  for (let i = 1; i < log.length; i += 1) {
    const step = log[i]
    if (step.label.startsWith('Started from')) {
      who.clear()
      continue
    }
    for (const d of differences(log[i - 1].design, step.design)) who.set(d.key, step.by)
  }
  return who
}
