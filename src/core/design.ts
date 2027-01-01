/**
 * The saree design document. The studio, the renderer, the assistant, the desktop app and the atelier
 * dossier all read this one shape, so what a customer sees is what is ordered.
 *
 * Units are centimetres. On the flat cloth, x runs along the length and y across the width;
 * y = 0 is the waist (upper) selvedge, y = width is the floor (lower) selvedge.
 */
import type { Hex } from './colour'

export const SCHEMA = 'wmi.saree/1'

export type MotifRef = string // a library motif id, or `custom:<id>`

export type Arrangement = 'grid' | 'half-drop' | 'brick' | 'scatter' | 'diagonal'

export type BodyPattern = 'plain' | 'butis' | 'jaal' | 'stripes' | 'checks' | 'bands' | 'leheriya'

/** Pure: silver wire, often gold-plated, on a silk core. Imitation: plated copper wire. Metallic: film. */
export type ZariKind = 'pure' | 'imitation' | 'metallic' | 'none'

export type Fibre = string // a catalog fibre id

export type Cloth = {
  fibre: Fibre
  weight: 'light' | 'medium' | 'heavy'
  length: 'six-yard' | 'nine-yard'
  widthCm: number
  blousePiece: boolean
}

export type Body = {
  /** Warp and weft differ in "shot" cloth, which changes colour as it moves. */
  warp: Hex
  weft: Hex
  pattern: BodyPattern
  motif: MotifRef
  motifSizeCm: number
  spacingCm: number
  arrangement: Arrangement
  mirror: boolean
  motifColour: Hex
  accent: Hex
  stripeWidthCm: number
  stripeGapCm: number
  stripeColour: Hex
}

export type BorderStyle = 'none' | 'plain' | 'stripes' | 'temple' | 'vine' | 'motif' | 'rudraksha'

export type Line = { widthMm: number; colour: Hex }

export type Border = {
  style: BorderStyle
  widthCm: number
  ground: Hex
  thread: Hex
  accent: Hex
  motif: MotifRef
  /** Fine lines between the border and the body, outermost first. */
  lines: Line[]
}

export type PalluSectionKind = 'plain' | 'stripes' | 'motif-row' | 'panel' | 'jaal' | 'temple'

export type PalluSection = {
  id: string
  kind: PalluSectionKind
  heightCm: number // measured along the saree length
  motif: MotifRef
  thread: Hex
  accent: Hex
}

export type Pallu = {
  lengthCm: number
  ground: Hex
  sections: PalluSection[]
  corner: MotifRef | 'none'
  cornerSizeCm: number
}

export type TextPlacement = 'pallu-end' | 'pallu-corner' | 'inner-end' | 'blouse-back' | 'blouse-sleeve'

export type TextMark = {
  id: string
  text: string
  placement: TextPlacement
  heightCm: number
  colour: Hex
  technique: 'woven' | 'embroidered' | 'painted'
}

/** A motif drawn cell by cell, as a loom graph (naksha) is. `.` is ground, `m` motif, `a` accent, `z` zari. */
export type CustomMotif = { id: string; name: string; rows: string[] }

export type Finishing = {
  fall: boolean
  fallColour: Hex
  pico: boolean
  tassels: 'none' | 'knotted' | 'kuchu' | 'beaded'
  tasselColour: Hex
  tasselLengthCm: number
  petticoat: 'none' | 'six-panel' | 'eight-panel' | 'fish-cut' | 'shaping'
  petticoatColour: Hex
  preStitched: boolean
}

export type Blouse = {
  make: 'none' | 'unstitched' | 'stitched'
  colour: Hex
  motif: MotifRef | 'none'
  sleeveBorder: boolean
  frontNeck: string
  backNeck: string
  sleeve: string
  opening: string
  cut: 'darted' | 'princess' | 'katori'
  padding: 'none' | 'removable' | 'stitched'
  lining: 'none' | 'cotton' | 'shantoon' | 'crepe'
  piping: boolean
  pipingColour: Hex
  latkan: boolean
}

export type Fit = {
  /** 'video' and 'sample-blouse' are no longer offered: `parseDesign` reads them as 'later'. */
  method: 'measurements' | 'video' | 'sample-blouse' | 'later'
  drape: string
  heightCm: number | null
  measurements: Record<string, number>
}

export type Design = {
  schema: typeof SCHEMA
  id: string
  name: string
  craft: string // a catalog craft id
  cloth: Cloth
  body: Body
  zari: ZariKind
  border: { top: Border; bottom: Border; linked: boolean }
  pallu: Pallu
  motifs: CustomMotif[]
  texts: TextMark[]
  finishing: Finishing
  blouse: Blouse
  fit: Fit
  occasion: string
  notes: string
}

export const LENGTH_CM = { 'six-yard': 550, 'nine-yard': 820 } as const
export const BLOUSE_PIECE_CM = 80

export function totalLengthCm(design: Design): number {
  return LENGTH_CM[design.cloth.length] + (design.cloth.blousePiece ? BLOUSE_PIECE_CM : 0)
}

const border = (over: Partial<Border> = {}): Border => ({
  style: 'temple',
  widthCm: 9,
  ground: '#3A1420',
  thread: '#D2A862',
  accent: '#0F6B52',
  motif: 'paisley',
  lines: [
    { widthMm: 4, colour: '#D2A862' },
    { widthMm: 2, colour: '#0F6B52' },
  ],
  ...over,
})

/** The starting cloth: a lac Banarasi with an ivory pallu, feasible for every field. */
export function newDesign(id: string): Design {
  return {
    schema: SCHEMA,
    id,
    name: 'Untitled saree',
    craft: 'banarasi-kadhwa',
    cloth: { fibre: 'katan-silk', weight: 'medium', length: 'six-yard', widthCm: 117, blousePiece: true },
    body: {
      warp: '#6B1E33',
      weft: '#6B1E33',
      pattern: 'butis',
      motif: 'ashrafi',
      motifSizeCm: 3.5,
      spacingCm: 9,
      arrangement: 'half-drop',
      mirror: false,
      motifColour: '#D2A862',
      accent: '#0F6B52',
      stripeWidthCm: 1,
      stripeGapCm: 5,
      stripeColour: '#D2A862',
    },
    zari: 'pure',
    border: { top: border(), bottom: border(), linked: true },
    pallu: {
      lengthCm: 90,
      ground: '#3A1420',
      sections: [
        { id: 's1', kind: 'stripes', heightCm: 10, motif: 'paisley', thread: '#D2A862', accent: '#0F6B52' },
        { id: 's2', kind: 'motif-row', heightCm: 14, motif: 'paisley', thread: '#D2A862', accent: '#0F6B52' },
        { id: 's3', kind: 'jaal', heightCm: 52, motif: 'lotus', thread: '#D2A862', accent: '#0F6B52' },
        { id: 's4', kind: 'temple', heightCm: 14, motif: 'paisley', thread: '#D2A862', accent: '#0F6B52' },
      ],
      corner: 'paisley',
      cornerSizeCm: 14,
    },
    motifs: [],
    texts: [],
    finishing: {
      fall: true,
      fallColour: '#6B1E33',
      pico: true,
      tassels: 'kuchu',
      tasselColour: '#D2A862',
      tasselLengthCm: 6,
      petticoat: 'none',
      petticoatColour: '#6B1E33',
      preStitched: false,
    },
    blouse: {
      make: 'unstitched',
      colour: '#3A1420',
      motif: 'ashrafi',
      sleeveBorder: true,
      frontNeck: 'round',
      backNeck: 'deep-u',
      sleeve: 'elbow',
      opening: 'front-hooks',
      cut: 'princess',
      padding: 'none',
      lining: 'cotton',
      piping: false,
      pipingColour: '#D2A862',
      latkan: false,
    },
    fit: { method: 'later', drape: 'nivi', heightCm: null, measurements: {} },
    occasion: '',
    notes: '',
  }
}
