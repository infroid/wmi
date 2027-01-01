/**
 * Materials whose textures are the customer's own cloth. Mesh coordinates are centimetres on the flat cloth,
 * and each texture covers a stretch of its length, so borders, motifs and lettering land at true scale.
 */
import { CanvasTexture, Color, DoubleSide, MeshPhysicalMaterial, SRGBColorSpace, type Texture } from 'three'
import type { Hints } from '../core/catalog'
import { mix } from '../core/colour'
import type { Design } from '../core/design'
import { layoutOf, type Rect } from '../core/layout'
import { renderCloth } from './cloth'

/** The stretch of cloth, along its length, that one texture covers. */
export type Span = { x: number; w: number }

const MAX_PX = 4096

export function clothMaterial(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ side: DoubleSide, vertexColors: true, sheenRoughness: 0.5 })
}

/** Silk catches light and cotton does not; zari is the metal in it. */
export function finish(material: MeshPhysicalMaterial, design: Design, hints: Hints): void {
  material.roughness = 0.88 - 0.34 * hints.sheen
  material.metalness = material.metalnessMap ? 0.8 : 0
  material.sheen = 0.05 + 0.4 * hints.sheen
  // Shot cloth glances back the colour of its weft.
  material.sheenColor = new Color(mix(design.body.weft, '#FFF4E2', 0.35))
}

function pixels(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; image: ImageData } {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('The 3D view could not paint the cloth.')
  return { ctx, image: ctx.getImageData(0, 0, canvas.width, canvas.height) }
}

/** Sheer cloth lets the light through, except where it is denser: zari, borders and the blouse piece. */
function thin(colour: HTMLCanvasElement, zari: ImageData, design: Design, sheer: number, span: Span): void {
  const mask = document.createElement('canvas')
  mask.width = zari.width
  mask.height = zari.height
  const ctx = mask.getContext('2d')
  const target = colour.getContext('2d')
  if (!ctx || !target) return
  const opacity = 1 - sheer * 0.5
  const alpha = ctx.createImageData(zari.width, zari.height)
  for (let i = 0; i < zari.data.length; i += 4) alpha.data[i + 3] = (opacity + (1 - opacity) * (zari.data[i] / 255)) * 255
  ctx.putImageData(alpha, 0, 0)

  const layout = layoutOf(design)
  const scale = zari.width / span.w
  const dense: (Rect | null)[] = [layout.borderTop, layout.borderBottom, layout.blouse]
  for (const r of dense) if (r) ctx.fillRect((r.x - span.x) * scale, r.y * scale, r.w * scale, r.h * scale)
  target.globalCompositeOperation = 'destination-in'
  target.drawImage(mask, 0, 0, colour.width, colour.height)
  target.globalCompositeOperation = 'source-over'
}

/** Pack the zari pass as three reads it: roughness in green, metalness in blue. */
function surfaceMap(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, zari: ImageData): HTMLCanvasElement {
  const out = ctx.createImageData(zari.width, zari.height)
  for (let i = 0; i < zari.data.length; i += 4) {
    const metal = zari.data[i]
    out.data[i + 1] = 255 - metal * 0.5
    out.data[i + 2] = metal
    out.data[i + 3] = 255
  }
  ctx.putImageData(out, 0, 0)
  return canvas
}

function texture(canvas: HTMLCanvasElement, design: Design, span: Span, anisotropy: number): CanvasTexture {
  const map = new CanvasTexture(canvas)
  map.anisotropy = anisotropy
  map.repeat.set(1 / span.w, -1 / design.cloth.widthCm)
  map.offset.set(-span.x / span.w, 1)
  return map
}

/** Paint one stretch of the cloth onto a material, replacing whatever it showed before. */
export function paint(material: MeshPhysicalMaterial, design: Design, hints: Hints, span: Span, pxPerCm: number, anisotropy: number): void {
  const scale = Math.min(pxPerCm, MAX_PX / span.w, MAX_PX / design.cloth.widthCm)
  const region = { x: span.x, y: 0, w: span.w, h: design.cloth.widthCm }
  // The flat view paints bands of sheen; in 3D the lights do that work.
  const matte = { ...hints, sheen: 0 }
  const colour = renderCloth(design, matte, scale, 'colour', region)
  const zariCanvas = renderCloth(design, matte, scale / 2, 'zari', region)
  const { ctx, image } = pixels(zariCanvas)
  if (hints.sheer > 0) thin(colour, image, design, hints.sheer, span)

  release(material)
  const map = texture(colour, design, span, anisotropy)
  map.colorSpace = SRGBColorSpace
  const surface = texture(surfaceMap(zariCanvas, ctx, image), design, span, anisotropy)
  material.map = map
  material.roughnessMap = surface
  material.metalnessMap = surface
  material.transparent = hints.sheer > 0
  finish(material, design, hints)
  material.needsUpdate = true
}

export function release(material: MeshPhysicalMaterial): void {
  const maps: (Texture | null)[] = [material.map, material.roughnessMap]
  for (const map of maps) map?.dispose()
}
