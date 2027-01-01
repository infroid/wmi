/**
 * The blouse on the form: a front and a back panel cut from the blouse piece, with its necklines, sleeves,
 * piping and ties. Necklines are cut out with a mask so that every shape stays crisp.
 */
import {
  CanvasTexture, CatmullRomCurve3, Group, MeshStandardMaterial, TubeGeometry, Vector3,
  type Material, type MeshPhysicalMaterial,
} from 'three'
import type { Design } from '../core/design'
import { layoutOf } from '../core/layout'
import { grid, solid, type Vertex } from './drape-mesh'
import { bust, clamp, crest, depthAt, formPoint, lerp, NECK_Y, smooth, torso } from './drape-shape'
import { tassels } from './drape-tassels'

const HEM = 110.5
const OFF = 0.55

/** The mask spans this much of the form: 20 cm each side of the centre, from above the neck to below the hem. */
const MASK = { half: 20, top: 146, bottom: 108 }

/** Across the chest (as the viewer sees it) and down from the base of the neck. */
type Pt = [number, number]

const curveOf = (w: number, deep: number, power = 2): Pt[] =>
  Array.from({ length: 33 }, (_, i) => {
    const t = i / 16 - 1
    return [w * t, deep * Math.max(0, 1 - Math.abs(t) ** power) ** (1 / power)]
  })

const NECKS: Record<string, () => Pt[]> = {
  round: () => curveOf(8, 8),
  u: () => curveOf(7, 11.5, 3.6),
  'deep-u': () => curveOf(9.5, 22, 3),
  v: () => [[-8, 0], [0, 14], [8, 0]],
  square: () => [[-7.5, 0], [-7.5, 10], [7.5, 10], [7.5, 0]],
  sweetheart: () => curveOf(9, 11, 2.6).map(([x, y]) => [x, y - 4.5 * Math.max(0, 1 - Math.abs(x) / 3.6)]),
  scoop: () => curveOf(11, 11.5, 2.4),
  boat: () => curveOf(13, 4.5),
  paan: () => [[-8, 0], [-8.4, 5], [-6, 9], [-2.5, 10.5], [0, 14.5], [2.5, 10.5], [6, 9], [8.4, 5], [8, 0]],
  keyhole: () => curveOf(6, 1.8),
  high: () => curveOf(5.8, 1.4),
  'band-collar': () => curveOf(5.8, 1.6),
  matka: () => [[-4.5, 0], [-4, 4], [-8, 10], [-8.8, 15], [-6, 20], [0, 21.5], [6, 20], [8.8, 15], [8, 10], [4, 4], [4.5, 0]],
  window: () => curveOf(6, 3),
  dori: () => curveOf(10, 23, 3.4),
}

/** Openings below the neckline. */
const HOLES: Record<string, Pt[]> = {
  keyhole: [[0, 4], [1.6, 7.5], [2.4, 10], [1.4, 12], [0, 12.6], [-1.4, 12], [-2.4, 10], [-1.6, 7.5]],
  window: [[-5, 7], [5, 7], [6.5, 9], [6.5, 17], [5, 19], [-5, 19], [-6.5, 17], [-6.5, 9]],
}

const neckOf = (name: string): Pt[] => (NECKS[name] ?? NECKS.round)()

/** White keeps the cloth, black cuts it away: front panel on the left half, back panel on the right. */
function mask(design: Design): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000'
  const { frontNeck, backNeck, sleeve } = design.blouse
  ;[frontNeck, backNeck].forEach((name, half) => {
    const px = (x: number) => half * 512 + ((x + MASK.half) / (2 * MASK.half)) * 512
    const py = (down: number) => ((MASK.top - NECK_Y + down) / (MASK.top - MASK.bottom)) * 512
    const cut = (points: Pt[]) => {
      ctx.beginPath()
      for (const [x, down] of points) ctx.lineTo(px(x), py(down))
      ctx.fill()
    }
    const neck = neckOf(name)
    cut([[neck[0][0], -4], ...neck, [neck[neck.length - 1][0], -4]])
    if (HOLES[name]) cut(HOLES[name])
    if (sleeve !== 'sleeveless') return
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(px(side * 18.6), py(10), (4.6 / (2 * MASK.half)) * 512, (11 / (MASK.top - MASK.bottom)) * 512, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  return new CanvasTexture(canvas)
}

/** How far each point of a row lies from the centre of the panel, measured round the body. */
function fromCentre(row: Vector3[]): number[] {
  const middle = (row.length - 1) / 2
  const along = [0]
  for (let i = 1; i < row.length; i++) along.push(along[i - 1] + row[i].distanceTo(row[i - 1]))
  return along.map((a) => a - along[middle])
}

/** Points over the front or back of the form, in rows from the neck down to the hem. */
function panelPoints(back: boolean, cols: number, rows: number) {
  const turn = back ? Math.PI : 0
  return Array.from({ length: rows }, (_, j) => {
    const y = lerp(HEM, NECK_Y + 0.5, 1 - (j / (rows - 1)) ** 1.35)
    return Array.from({ length: cols }, (_, i) => {
      const [x, z] = formPoint(turn + (i / (cols - 1) - 0.5) * Math.PI, y, OFF)
      return new Vector3(x, y, z)
    })
  })
}

function panel(design: Design, back: boolean, material: Material) {
  const cols = 65
  const rows = 60
  const layout = layoutOf(design)
  // Lettering on the back of the blouse piece lands between the shoulder blades and the hem.
  const textY = layout.borderTop.h + (layout.blouse?.h ?? 90) * 0.3
  const hemRow = back ? textY + (116 - HEM) : 44 + (144 - HEM)
  const points = panelPoints(back, cols, rows)
  // Cloth is measured up from the hem over the surface, so the slope of the shoulder does not stretch it.
  const climbed = new Float32Array(cols)
  const cloth: number[][] = points.map(() => [])
  for (let j = rows - 1; j >= 0; j--) {
    for (let i = 0; i < cols; i++) {
      if (j < rows - 1) climbed[i] += points[j][i].distanceTo(points[j + 1][i])
      const row = hemRow - climbed[i]
      const least = layout.borderTop.h + 0.5
      // At the very top of the shoulder the cloth turns back rather than run into the border.
      cloth[j][i] = row < least ? 2 * least - row : row
    }
  }
  const across = points.map(fromCentre)
  const geometry = grid(
    cols,
    rows,
    (i, j): Vertex => {
      const { x, y, z } = points[j][i]
      return { x, y, z, u: 40 + across[j][i], v: cloth[j][i], shade: 0.9 + 0.1 * Math.min(1, (y - HEM) / 9) }
    },
    {
      uv1: (i, j) => {
        const p = points[j][i]
        const view = back ? -1 : 1
        return [(back ? 0.5 : 0) + ((view * p.x + MASK.half) / (2 * MASK.half)) * 0.5, (p.y - MASK.bottom) / (MASK.top - MASK.bottom)]
      },
    },
  )
  return solid(geometry, material, 1)
}

const SLEEVE: Record<string, { length: number; end: number }> = {
  cap: { length: 6, end: 5.2 }, short: { length: 11.5, end: 4.7 }, half: { length: 18, end: 4.4 },
  elbow: { length: 27, end: 4 }, 'three-quarter': { length: 37, end: 3.5 }, full: { length: 50, end: 3 },
  puff: { length: 13, end: 4.4 }, bell: { length: 27, end: 7.4 },
}

function sleeveRadius(style: string, t: number): number {
  const { end } = SLEEVE[style]
  if (style === 'puff') return lerp(5.4, end, t) + 2.8 * Math.sin(Math.PI * Math.min(1, t * 1.12))
  if (style === 'bell') return lerp(5.4, 3.8, t) + (end - 3.8) * t ** 2.4
  return lerp(5.5, end, t)
}

/** How far inside the shoulder a sleeve starts. */
const SET_IN = 5.5

/** The sleeve leaves the shoulder outwards and turns down: its centre line and direction after `s` cm. */
function sleeveAxis(side: 1 | -1, s: number): { at: Vector3; dip: number } {
  const dipAt = (cm: number) => lerp(0.3, 1.27, smooth(1, 11, cm))
  const at = new Vector3(side * 11.6, 135.2, -0.3)
  const steps = Math.ceil(s)
  for (let k = 0; k < steps; k++) {
    const dip = dipAt(((k + 0.5) / steps) * s)
    at.x += side * Math.cos(dip) * (s / steps)
    at.y -= Math.sin(dip) * (s / steps)
  }
  return { at, dip: dipAt(s) }
}

/** A tube of cloth from `from` to `to` centimetres down the sleeve. `uv` places it on the blouse piece. */
function sleeveTube(style: string, side: 1 | -1, from: number, to: number, uv: (arc: number, s: number) => [number, number]) {
  const { length } = SLEEVE[style]
  const forward = new Vector3(0, 0, -side)
  const rows = Array.from({ length: 25 }, (_, j) => {
    const s = lerp(from, to, j / 24)
    const { at, dip } = sleeveAxis(side, s)
    const r = sleeveRadius(style, clamp((s - SET_IN) / length, 0, 1)) * lerp(0.74, 1, smooth(0, 7, s))
    return { s, at, r, outward: new Vector3(side * Math.sin(dip), Math.cos(dip), 0) }
  })
  return grid(
    41,
    rows.length,
    (i, j): Vertex => {
      const { s, at, r, outward } = rows[j]
      const angle = (i / 40 - 0.5) * Math.PI * 2
      const p = at.clone().addScaledVector(outward, r * Math.cos(angle)).addScaledVector(forward, r * Math.sin(angle))
      const [u, v] = uv(angle * r, s)
      return { x: p.x, y: p.y, z: p.z, u, v, shade: 0.86 + 0.14 * Math.max(0, Math.cos(angle)) }
    },
    { closed: true },
  )
}

function sleeves(design: Design, material: Material): Group {
  const group = new Group()
  const style = design.blouse.sleeve === 'sleeveless' ? null : design.blouse.sleeve in SLEEVE ? design.blouse.sleeve : 'short'
  if (!style) return group
  const layout = layoutOf(design)
  const { length } = SLEEVE[style]
  const source = design.border.bottom
  const banded = design.blouse.sleeveBorder && source.style !== 'none'
  const band = banded ? Math.min(source.widthCm, 10, length * 0.6) : 0
  const textY = layout.borderTop.h + (layout.blouse?.h ?? 90) * 0.78
  const end = SET_IN + length
  // Lettering sits halfway down what shows of the sleeve, above its band.
  const middle = SET_IN + (length - band) / 2
  for (const side of [1, -1] as const) {
    const upper = sleeveTube(style, side, 0, end - band, (arc, s) => [40 + arc, textY + s - middle])
    group.add(solid(upper, material, 1))
    // The end of the sleeve is cut from the band woven across the blouse piece.
    if (band) group.add(solid(sleeveTube(style, side, end - band, end, (arc, s) => [4 + end - s, 44 + arc]), material, 1))
  }
  return group
}

/** A point on the panel's surface, for trims that follow a neckline. */
function onPanel([across, down]: Pt, back: boolean, off: number): Vector3 {
  const x = back ? -across : across
  const y = Math.min(NECK_Y - down, crest(x))
  const s = torso(y)
  const side = back ? 'b' : 'f'
  const depth = depthAt({ a: s.a + off, f: s.f + off, b: s.b + off }, x, side) + (back ? 0 : bust(x, y))
  return new Vector3(x, y, back ? -depth : depth)
}

function cord(points: Vector3[], radius: number, material: Material) {
  const curve = new CatmullRomCurve3(points, false, 'catmullrom', 0.2)
  return solid(new TubeGeometry(curve, points.length * 4, radius, 7), material, 2)
}

function trims(design: Design): Group {
  const group = new Group()
  const { blouse } = design
  const trim = new MeshStandardMaterial({ color: blouse.pipingColour, roughness: 0.45, metalness: 0.2 })
  if (blouse.piping) {
    for (const back of [false, true]) {
      const name = back ? blouse.backNeck : blouse.frontNeck
      group.add(cord(neckOf(name).map((p) => onPanel(p, back, OFF + 0.15)), 0.3, trim))
    }
  }
  const tied = blouse.backNeck === 'dori' || blouse.opening === 'back-tie'
  if (tied) {
    for (const side of [-1, 1]) {
      const path: Pt[] = [[side * 9.2, 10], [side * 3, 15], [-side * 4, 19.5], [-side * 7.4, 21]]
      group.add(cord(path.map((p) => onPanel(p, true, OFF + 0.35)), 0.22, trim))
    }
  }
  if (blouse.latkan) {
    const drop = tied ? 20 : Math.max(...neckOf(blouse.backNeck).map((p) => p[1])) + 1
    const ties = [-1.3, 1.3].map((x) => onPanel([x, drop], true, OFF + 1))
    group.add(tassels(ties, 'kuchu', 6.5, blouse.pipingColour, design.zari !== 'none'))
  }
  return group
}

/** A standing band at the neck, carried round the back only where the back closes high. */
function collar(design: Design, material: Material) {
  if (design.blouse.frontNeck !== 'band-collar') return null
  const closed = Math.max(...neckOf(design.blouse.backNeck).map((p) => p[1])) < 4
  const span = closed ? Math.PI * 2 : Math.PI
  const geometry = grid(
    49,
    4,
    (i, j): Vertex => {
      const angle = (i / 48 - 0.5) * span
      const y = NECK_Y + 2.6 - j * 1.6
      const [x, z] = formPoint(angle, y, OFF + 0.2)
      return { x, y, z, u: 24 + (i / 48) * 36, v: 40 + j * 1.2 }
    },
    { closed },
  )
  return solid(geometry, material, 2)
}

/**
 * The blouse, or nothing when none is ordered. `panels` takes the neckline mask; `whole` is the same cloth
 * without it, for sleeves and collar.
 */
export function buildBlouse(design: Design, panels: MeshPhysicalMaterial, whole: Material): Group {
  const group = new Group()
  if (design.blouse.make === 'none') return group
  panels.alphaMap?.dispose()
  const cut = mask(design)
  cut.channel = 1
  panels.alphaMap = cut
  panels.alphaTest = 0.5
  panels.needsUpdate = true
  group.add(panel(design, false, panels), panel(design, true, panels), sleeves(design, whole), trims(design))
  const band = collar(design, whole)
  if (band) group.add(band)
  return group
}
