/** Types for the atelier's catalogue. The facts live in `crafts.ts`, each with its source. */
import type { BodyPattern, BorderStyle, Design, PalluSectionKind } from './design'

export type Process = 'weave' | 'ikat' | 'tie-dye' | 'print' | 'paint' | 'embroidery'

export type Hints = { process: Process; sheer: number; sheen: number; threadsPerCm: number }

export type CraftKind = 'Handloom weave' | 'Ikat' | 'Tie-and-dye' | 'Block print' | 'Hand painting' | 'Hand embroidery'

export type Source = { claim: string; url: string }

export type Craft = {
  id: string
  name: string
  kind: CraftKind
  place: string
  /** The registered Geographical Indication this craft would be made under, if any. */
  gi: string | null
  /** One plain, checkable sentence about how it is made. */
  technique: string
  hints: Hints
  fibres: string[]
  patterns: BodyPattern[]
  borders: BorderStyle[]
  pallu: PalluSectionKind[]
  /** Motifs this craft is known for; the first is used when switching to it. */
  motifs: string[]
  /** How a drawing or lettering of the customer's own can be made on this craft. */
  ownDrawing: 'woven' | 'embroidery' | 'painted'
  ownDrawingNote: string
  zari: boolean
  /** Metal thread is part of what it is, so this studio does not offer it without zari. */
  zariRequired?: boolean
  /** Colours fixed by the tradition itself, e.g. the off-white ground of Kerala kasavu. */
  ground?: string[]
  /** Limits the customer should know. */
  notes: string[]
  sources: Source[]
  /** The starting look when a customer begins from this craft. */
  look: (design: Design) => Design
}

export type FibreInfo = {
  id: string
  name: string
  about: string
  sheen: number
  sheer: number
  /** A weave made in silk or in synthetic yarn: its name alone does not say which. */
  fibreOpen?: boolean
}

export const FIBRES: readonly FibreInfo[] = [
  { id: 'katan-silk', name: 'Katan silk', about: 'Tightly twisted mulberry silk. Smooth, firm and lustrous.', sheen: 0.85, sheer: 0 },
  { id: 'mulberry-silk', name: 'Mulberry silk', about: 'The classic reeled silk, with an even sheen.', sheen: 0.8, sheer: 0 },
  { id: 'kora-silk', name: 'Kora silk (organza)', about: 'Silk woven with its natural gum left in. Crisp and sheer.', sheen: 0.5, sheer: 0.45 },
  { id: 'tissue-silk', name: 'Tissue silk', about: 'Silk woven with metallic yarn through the ground. Light-catching.', sheen: 1, sheer: 0.15 },
  { id: 'tussar-silk', name: 'Tussar silk', about: 'Wild silk with a natural gold tone and gentle texture.', sheen: 0.4, sheer: 0 },
  { id: 'silk-cotton', name: 'Silk and cotton', about: 'A silk glow with the breathability of cotton.', sheen: 0.45, sheer: 0.1 },
  { id: 'fine-cotton', name: 'Fine cotton', about: 'Soft, light and made for warm days.', sheen: 0.1, sheer: 0.15 },
  { id: 'handloom-cotton', name: 'Handloom cotton', about: 'A sturdier cotton that softens with washing.', sheen: 0.08, sheer: 0 },
  { id: 'georgette', name: 'Georgette', about: 'Fine twisted yarns with a fluid, grainy drape.', sheen: 0.25, sheer: 0.3, fibreOpen: true },
  { id: 'chiffon', name: 'Chiffon', about: 'Very light and sheer, with a soft fall.', sheen: 0.2, sheer: 0.45, fibreOpen: true },
]

export const fibre = (id: string): FibreInfo | undefined => FIBRES.find((f) => f.id === id)
