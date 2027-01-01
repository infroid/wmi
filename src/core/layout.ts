/** Where each part lies on the flat cloth, in centimetres. Painting and tapping both read this. */
import { BLOUSE_PIECE_CM, LENGTH_CM, totalLengthCm, type Border, type Design } from './design'

export type Rect = { x: number; y: number; w: number; h: number }

export type PartId =
  | 'body'
  | 'border-top'
  | 'border-bottom'
  | 'pallu'
  | `pallu-section:${string}`
  | 'blouse'
  | `text:${string}`

export type Layout = {
  length: number
  width: number
  blouse: Rect | null
  body: Rect
  pallu: Rect
  /** Along the length, from the body towards the outer end. */
  sections: { id: string; rect: Rect }[]
  borderTop: Rect
  borderBottom: Rect
}

export function borderWidth(border: Border): number {
  if (border.style === 'none') return 0
  return border.widthCm + border.lines.reduce((sum, line) => sum + line.widthMm / 10, 0)
}

export function layoutOf(design: Design): Layout {
  const length = totalLengthCm(design)
  const width = design.cloth.widthCm
  const saree = LENGTH_CM[design.cloth.length]
  const blouseLength = design.cloth.blousePiece ? BLOUSE_PIECE_CM : 0
  const palluLength = Math.min(design.pallu.lengthCm, saree * 0.4)
  const topW = borderWidth(design.border.top)
  const bottomW = borderWidth(design.border.bottom)
  const pallu: Rect = { x: length - palluLength, y: topW, w: palluLength, h: width - topW - bottomW }

  // Sections are listed from the body outwards and scaled to fill the pallu exactly.
  const total = design.pallu.sections.reduce((sum, s) => sum + s.heightCm, 0)
  const scale = total > 0 ? palluLength / total : 0
  let x = pallu.x
  const sections = design.pallu.sections.map((section) => {
    const rect = { x, y: pallu.y, w: section.heightCm * scale, h: pallu.h }
    x += rect.w
    return { id: section.id, rect }
  })

  // Borders run the whole length: the warp carries them through the blouse piece too.
  return {
    length,
    width,
    blouse: blouseLength ? { x: 0, y: topW, w: blouseLength, h: width - topW - bottomW } : null,
    body: { x: blouseLength, y: topW, w: saree - palluLength, h: width - topW - bottomW },
    pallu,
    sections,
    borderTop: { x: 0, y: 0, w: length, h: topW },
    borderBottom: { x: 0, y: width - bottomW, w: length, h: bottomW },
  }
}

/** The height each pallu band is drawn at, to 0.1 cm: rounded edge to edge, so the figures add up to the pallu. */
export function bandHeights(design: Design): Map<string, number> {
  const { pallu, sections } = layoutOf(design)
  const tenth = (cm: number) => Math.round(cm * 10) / 10
  return new Map(sections.map(({ id, rect }) => [id, tenth(tenth(rect.x + rect.w - pallu.x) - tenth(rect.x - pallu.x))]))
}

const within = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h

/** The part under a point; borders get a generous reach so thin ones can still be tapped. */
export function partAt(design: Design, x: number, y: number, reachCm = 2): PartId | null {
  const layout = layoutOf(design)
  if (x < 0 || y < 0 || x > layout.length || y > layout.width) return null
  const topReach = { ...layout.borderTop, h: Math.max(layout.borderTop.h, reachCm) }
  const bottomH = Math.max(layout.borderBottom.h, reachCm)
  const bottomReach = { ...layout.borderBottom, y: layout.width - bottomH, h: bottomH + 0.01 }
  if (within(topReach, x, y)) return 'border-top'
  if (within(bottomReach, x, y)) return 'border-bottom'
  if (layout.blouse && within(layout.blouse, x, y)) return 'blouse'
  const section = layout.sections.find((s) => within(s.rect, x, y))
  if (section) return `pallu-section:${section.id}`
  if (within(layout.pallu, x, y)) return 'pallu'
  return 'body'
}
