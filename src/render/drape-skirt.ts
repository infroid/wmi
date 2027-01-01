/**
 * The saree below the waist: one turn of cloth around the hips, the front pleats over it and the tucked edge.
 * The floor border follows the hem; the upper border is tucked in above the waist, as it is worn.
 */
import { Group, type Material } from 'three'
import { grid, solid, type Vertex } from './drape-mesh'
import { HEM_Y, lerp, ring, skirt, smooth, WAIST_Y, depthAt } from './drape-shape'

/** Where along the cloth the turn around the hips and the pleats are taken from, in centimetres. */
const WRAP_FROM = 84
const PLEATS_FROM = 296

const PLEATS = 6

/** The cloth row at height `y`: the floor border lies on the hem. Very narrow cloth is eased to reach the waist. */
const rowAt = (width: number, y: number) => width - (y - HEM_Y) * Math.min(1, (width - 3) / (WAIST_Y - HEM_Y))

/** Vertical folds that deepen towards the floor, and a few pulled from the right hip. */
function fold(angle: number, y: number): number {
  const grow = smooth(92, 0, y)
  const vertical = 0.75 * Math.sin(7 * angle + 1.3) + 0.45 * Math.sin(12 * angle + 4.1) + 0.22 * Math.sin(21 * angle + 2.2)
  const front = 1 - 0.7 * smooth(0.85, 0.35, Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))))
  const pulled = Math.sin((y + 34 * angle) / 6.5) * Math.exp(-(((angle - 4.9) / 0.65) ** 2)) * smooth(20, 60, y) * smooth(102, 84, y)
  return 1.7 * grow * front * vertical + 0.55 * pulled
}

function skirtPoint(angle: number, y: number, inset: number): [number, number] {
  const s = skirt(y)
  const out = fold(angle, y) - inset
  return ring({ a: s.a + out, f: s.f + out, b: s.b + out }, angle)
}

/** Distance around a section near the knees, so that weft lines hang straight. */
function around(cols: number): number[] {
  const along = [0]
  let [px, pz] = ring(skirt(40), 0)
  for (let i = 1; i < cols; i++) {
    const [x, z] = ring(skirt(40), (i / (cols - 1)) * Math.PI * 2)
    along.push(along[i - 1] + Math.hypot(x - px, z - pz))
    ;[px, pz] = [x, z]
  }
  return along
}

function wrap(width: number, inset: number) {
  const cols = 241
  const rows = 84
  const along = around(cols)
  const heights = Array.from({ length: rows }, (_, j) => lerp(WAIST_Y, HEM_Y, j / (rows - 1)))
  return grid(
    cols,
    rows,
    (i, j): Vertex => {
      const angle = (i / (cols - 1)) * Math.PI * 2
      const y = heights[j]
      const [x, z] = skirtPoint(angle, y, inset)
      const valley = Math.max(0, -fold(angle, y)) / 2.4
      return { x, y, z, u: WRAP_FROM + along[i], v: rowAt(width, y), shade: 1 - 0.32 * valley }
    },
    { closed: true },
  )
}

/** A point in the cross-section of one knife pleat: sideways, outwards, and how shaded it is. */
type Fold = { across: number; out: number; shade: number }

/** One pleat: its face running out to the fold, then the return hidden underneath. Creases are doubled. */
function pleatSection(period: number, depth: number): Fold[] {
  const face = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10
    return { across: 1.34 * period * t, out: depth * t + 0.22 * depth * Math.sin(Math.PI * t), shade: 0.56 + 0.44 * smooth(0, 0.55, t) }
  })
  const edge = face[face.length - 1]
  const back = { across: 0.55 * period, out: depth * 0.2, shade: 0.5 }
  const turn = { across: (edge.across + back.across) / 2, out: (edge.out + back.out) / 2 - 0.15 * depth, shade: 0.6 }
  return [...face, { ...edge, shade: 0.8 }, turn, back, back, { across: period, out: 0, shade: 0.55 }]
}

/** Lengths of cloth along a pleat, measured at the hem where it hangs most open. */
function clothAlong(section: Fold[]): number[] {
  const along = [0]
  for (let i = 1; i < section.length; i++) {
    along.push(along[i - 1] + Math.hypot(section[i].across - section[i - 1].across, section[i].out - section[i - 1].out))
  }
  return along
}

/** The pleats are tight where they tuck in and open towards the floor. */
function pleatAt(y: number) {
  const open = Math.pow(smooth(WAIST_Y, 0, y), 0.8)
  return { period: lerp(1.9, 4.1, open), depth: lerp(0.9, 3.9, open), centre: lerp(0.8, -0.6, open) }
}

function pleat(index: number, width: number) {
  const rows = 70
  const hem = pleatAt(HEM_Y)
  const along = clothAlong(pleatSection(hem.period, hem.depth))
  const from = PLEATS_FROM + index * along[along.length - 1]
  const sections = Array.from({ length: rows }, (_, j) => {
    const y = lerp(WAIST_Y + 0.3, HEM_Y, j / (rows - 1))
    const { period, depth, centre } = pleatAt(y)
    const start = centre - (PLEATS * period) / 2 + index * period
    return { y, start, folds: pleatSection(period, depth) }
  })
  return grid(along.length, rows, (i, j): Vertex => {
    const { y, start, folds } = sections[j]
    const x = start + folds[i].across
    const z = depthAt(skirt(y), x, 'f') + 0.7 + folds[i].out + 0.07 * index
    // Each pleat also shades the one it lies on.
    return { x, y, z, u: from + along[i], v: rowAt(width, y), shade: folds[i].shade }
  })
}

/** The tucked upper edge: a soft roll of the cloth around the waist. */
function tuck(width: number) {
  const cols = 121
  const rows = 9
  const s = skirt(WAIST_Y)
  return grid(
    cols,
    rows,
    (i, j): Vertex => {
      const angle = (i / (cols - 1)) * Math.PI * 2
      const turn = Math.PI / 2 - (j / (rows - 1)) * Math.PI
      const out = 0.05 + 0.25 * Math.cos(turn)
      const [x, z] = ring({ a: s.a + out, f: s.f + out, b: s.b + out }, angle)
      const y = WAIST_Y + 0.5 * Math.sin(turn)
      return { x, y, z, u: WRAP_FROM + (i / (cols - 1)) * 72, v: rowAt(width, WAIST_Y) + (j / (rows - 1)) * 2.4, shade: 0.9 }
    },
    { closed: true },
  )
}

export function buildSkirt(width: number, cloth: Material, petticoat: Material): Group {
  const group = new Group()
  group.add(solid(wrap(width, 1), petticoat))
  group.add(solid(wrap(width, 0), cloth, 2))
  for (let i = 0; i < PLEATS; i++) group.add(solid(pleat(i, width), cloth, 3))
  group.add(solid(tuck(width), cloth, 3))
  return group
}
