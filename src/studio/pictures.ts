/** Which stretch of cloth each part lives on, and pictures of it. */
import type { ViewTarget } from '../core/actions'
import { hintsFor } from '../core/crafts'
import type { Design } from '../core/design'
import { layoutOf, type Rect } from '../core/layout'
import type { Part } from '../core/spec'
import { renderCloth, textSpot } from '../render/cloth'

/** The stretch of the flat cloth that shows a part well. */
export function regionFor(design: Design, part: Part | 'saree'): Rect {
  const l = layoutOf(design)
  const whole = { x: 0, y: 0, w: l.length, h: l.width }
  const middle = l.body.x + l.body.w * 0.45
  switch (part) {
    case 'body':
      return { x: middle, y: l.body.y + l.body.h * 0.18, w: 62, h: Math.min(62, l.body.h * 0.7) }
    case 'border': {
      const h = Math.min(l.width, Math.max(34, l.borderBottom.h * 2.4))
      return { x: middle, y: l.width - h, w: h * 1.5, h }
    }
    case 'pallu':
      return { x: l.pallu.x - 8, y: 0, w: l.pallu.w + 8, h: l.width }
    case 'blouse':
      return l.blouse ?? { x: 0, y: 0, w: 80, h: l.width }
    case 'names': {
      const mark = design.texts.at(-1)
      const spot = mark ? textSpot(l, mark) : null
      if (!spot) return regionFor(design, 'pallu')
      const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max))
      return { x: clamp(spot.x - 30, l.length - 60), y: clamp(spot.y - 30, l.width - 60), w: 60, h: 60 }
    }
    default:
      return whole
  }
}

const LONG_EDGE = 1100

const pictureOfCloth = (design: Design, region: Rect): string =>
  renderCloth(design, hintsFor(design), Math.min(9, LONG_EDGE / Math.max(region.w, region.h)), 'colour', region).toDataURL('image/png')

/** A drape drawn off screen, for when the 3D view is not open. */
async function pictureOfDrape(design: Design, focus: ViewTarget): Promise<string> {
  const { createDrape } = await import('../render/drape')
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:720px;height:960px'
  document.body.append(holder)
  try {
    const drape = createDrape(holder, { reducedMotion: true })
    drape.update(design, hintsFor(design))
    if (focus !== 'drape' && focus !== 'saree' && focus !== 'flat' && focus !== 'review') drape.focus(focus)
    const image = drape.picture()
    drape.dispose()
    return image
  } finally {
    holder.remove()
  }
}

/** The flat cloth, framed on a part. Needs no 3D. */
export function clothPicture(design: Design, view: ViewTarget): string {
  const part = view === 'pallu' || view === 'border' || view === 'body' || view === 'blouse' ? view : 'saree'
  return pictureOfCloth(design, regionFor(design, part))
}

export async function pictureOf(design: Design, view: ViewTarget): Promise<string> {
  if (view === 'drape' || view === 'saree') {
    try {
      return await pictureOfDrape(design, view)
    } catch (error) {
      console.warn('The 3D view is unavailable; showing the flat cloth instead', error)
    }
  }
  return clothPicture(design, view)
}
