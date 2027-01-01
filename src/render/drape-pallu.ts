/**
 * The loose end: a ribbon of the full cloth width that leaves one hip, crosses the torso, passes over a
 * shoulder and falls. It is pleated across its width, isometrically, so nothing printed on it is stretched.
 */
import { Group, Vector3, type Material } from 'three'
import type { Design } from '../core/design'
import { layoutOf } from '../core/layout'
import { grid, solid, type Vertex } from './drape-mesh'
import { bust, clamp, crest, depthAt, lerp, skirt, smooth, torso } from './drape-shape'
import { tassels } from './drape-tassels'

export type Shown = 'nivi' | 'gujarati'

type Side = 'f' | 'b'

/** Where one edge of the ribbon is: distance from the centre, height, and front or back of the form. */
type Edge = [x: number, height: number, side: Side]

/** A crossing of the ribbon: the edge near the neck (top of the cloth), then the outer edge (floor border). */
type Station = [Edge, Edge]

const CREST_Q = 142
/** How far each side of the shoulder line the cloth rounds over it. */
const ROUND = 5
const ROWS = 180
const COLS = 201

/** Nivi: from the right hip, across the front, over the left shoulder, down the back. */
function nivi(end: number): Station[] {
  const fall = (t: number) => lerp(126, end, t)
  return [
    [[-15.5, 103, 'f'], [-18.6, 80, 'f']],
    [[-12.5, 112, 'f'], [-5, 98, 'f']],
    [[-6, 124, 'f'], [8.5, 108, 'f']],
    [[2.5, 134, 'f'], [16, 120, 'f']],
    [[6.5, 141, 'f'], [21, 133, 'f']],
    [[7, 141, 'b'], [23, 133, 'b']],
    [[1, 126, 'b'], [25, 121, 'b']],
    [[-9, fall(0.36), 'b'], [29, fall(0.36), 'b']],
    [[-16, fall(0.68), 'b'], [34, fall(0.68), 'b']],
    [[-20, end, 'b'], [37, end, 'b']],
  ]
}

/** Seedha pallu: up the back, over the right shoulder, and spread across the front towards the left hip. */
function gujarati(end: number): Station[] {
  const fall = (t: number) => lerp(126, end, t)
  return [
    [[15.5, 103, 'b'], [18.6, 80, 'b']],
    [[12.5, 112, 'b'], [3, 98, 'b']],
    [[5, 124, 'b'], [-10, 108, 'b']],
    [[-3, 134, 'b'], [-17, 120, 'b']],
    [[-6.5, 141, 'b'], [-22, 133, 'b']],
    [[-7, 141, 'f'], [-23, 133, 'f']],
    [[-2, 126, 'f'], [-23, 120, 'f']],
    [[7, fall(0.36), 'f'], [-23, fall(0.36), 'f']],
    [[15, fall(0.68), 'f'], [-23, fall(0.68), 'f']],
    [[20, end + 5, 'f'], [-24, end - 2, 'f']],
  ]
}

/** What the cloth lies on at this place: blouse, skirt and pleats, or the cap of the shoulder. */
function under(x: number, y: number, side: Side): number {
  const front = side === 'f'
  // Cloth spans from one side of the chest to the other instead of dipping between.
  const chest = front ? bust(Math.max(Math.abs(x), 6.4), y) * 0.95 : 0
  const body = y > 103 ? depthAt(torso(y), x, side) + 0.6 + chest * smooth(0, 4, depthAt(torso(y), x, side)) : 0
  const pleats = front ? 4.6 * smooth(104, 45, y) * smooth(16, 8, Math.abs(x)) : 0
  const wrap = y < 108 ? depthAt(skirt(y), x, side) + 0.4 + pleats : 0
  const across = smooth(12, 16.5, Math.abs(x)) * smooth(32, 26, Math.abs(x))
  const down = clamp((crest(x) - y) / 6, 0, 1)
  const arm = 6.3 * across * Math.sqrt(1 - (1 - down) ** 2) * smooth(112, 124, y)
  return Math.max(body, wrap, arm)
}

const soft = (x: number, y: number, side: Side) => (under(x - 1.2, y, side) + 2 * under(x, y, side) + under(x + 1.2, y, side)) / 4

/** A free fall hangs from whatever stands furthest out above it. */
function hanging(x: number, y: number, side: Side): number {
  let depth = soft(x, y, side)
  const top = Math.min(136, crest(x))
  for (let above = y + 3; above < top; above += 3) depth = Math.max(depth, under(x, above, side) - 0.07 * (above - y))
  return depth
}

/** Put a point of drape space (across, and length run over the shoulder) on the figure, `off` proud of it. */
function place(x: number, q: number, start: Side, off: number): Vector3 {
  const run = q - CREST_Q
  const far = Math.abs(run)
  const side: Side = run <= 0 ? start : start === 'f' ? 'b' : 'f'
  const top = crest(x)
  // Near the shoulder line the cloth turns over in a quarter round from each side.
  const turn = (Math.min(far, ROUND) / ROUND) * (Math.PI / 2)
  const y = far < ROUND ? top - ROUND * (1 - Math.cos(turn)) : Math.min(top, CREST_Q - far + (top - CREST_Q) * smooth(14, ROUND, far))
  const at = far < ROUND ? top - ROUND : y
  const depth = (side === start ? soft(x, at, side) : hanging(x, at, side)) * Math.sin(turn)
  const point = new Vector3(x, y, side === 'f' ? depth : -depth)
  const out = new Vector3(x * 0.35, Math.max(0, y - 133), point.z).normalize()
  return point.addScaledVector(out, off)
}

/** Catmull-Rom through the stations, at `t` from 0 to 1. */
function along(values: number[], t: number): number {
  const at = t * (values.length - 1)
  const i = Math.min(values.length - 2, Math.floor(at))
  const f = at - i
  const p1 = values[i]
  const p2 = values[i + 1]
  const p0 = values[i - 1] ?? 2 * p1 - p2
  const p3 = values[i + 2] ?? 2 * p2 - p1
  return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f)
}

/** The two edges at every row, in drape space. */
function edges(stations: Station[], start: Side) {
  const column = (e: 0 | 1, k: 'x' | 'q') =>
    stations.map((s) => (k === 'x' ? s[e][0] : s[e][2] === start ? s[e][1] : 2 * CREST_Q - s[e][1]))
  const columns = [column(0, 'x'), column(0, 'q'), column(1, 'x'), column(1, 'q')]
  return Array.from({ length: ROWS }, (_, j) => {
    const [x0, q0, x1, q1] = columns.map((c) => along(c, j / (ROWS - 1)))
    return { x0, q0, x1, q1 }
  })
}

type Pleating = { across: Float32Array; out: Float32Array; depth: number; fold: Float32Array }

/**
 * Fold `width` cm of cloth into `visible` cm. The borders stay flat; between them the cloth swings in and out,
 * harder the more has to be lost. `calm` spares the middle, so that a motif there can be read.
 */
function pleating(width: number, visible: number, flat: [number, number], calm: number): Pleating {
  const step = width / (COLS - 1)
  const fold = new Float32Array(COLS)
  const shape = new Float32Array(COLS)
  const middle = width - flat[0] - flat[1]
  for (let i = 0; i < COLS; i++) {
    const w = i * step
    const spared = calm * smooth(0.36, 0.14, Math.abs((w - flat[0]) / middle - 0.5))
    fold[i] = smooth(flat[0] - 2, flat[0] + 4, w) * smooth(width - flat[1] + 2, width - flat[1] - 4, w) * (1 - spared)
    shape[i] = fold[i] * Math.sin((2 * Math.PI * 6 * (w - flat[0])) / middle)
  }
  const run = (swing: number) => shape.reduce((sum, s) => sum + Math.cos(swing * s) * step, -step)
  let [lo, hi] = [0, 2.05]
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2
    if (run(mid) > visible) lo = mid
    else hi = mid
  }
  const across = new Float32Array(COLS)
  const out = new Float32Array(COLS)
  for (let i = 1; i < COLS; i++) {
    across[i] = across[i - 1] + Math.cos(lo * shape[i]) * step
    out[i] = out[i - 1] + Math.sin(lo * shape[i]) * step
  }
  const total = across[COLS - 1]
  const floor = out.reduce((a, b) => Math.min(a, b))
  const depth = out.reduce((a, b) => Math.max(a, b)) - floor
  return { across: across.map((a) => a / total), out: out.map((o) => o - floor), depth, fold }
}

function ribbon(design: Design, variant: Shown) {
  const layout = layoutOf(design)
  const start: Side = variant === 'nivi' ? 'f' : 'b'
  const end = clamp(140 - layout.pallu.w, 24, 80)
  const rows = edges(variant === 'nivi' ? nivi(end) : gujarati(end), start)
  const flat: [number, number] = [layout.borderTop.h + 1, layout.borderBottom.h + 1]

  // Length run, measured down the middle, so that the cloth ends exactly where the saree does.
  const run = [0]
  let last = place((rows[0].x0 + rows[0].x1) / 2, (rows[0].q0 + rows[0].q1) / 2, start, 0)
  for (let j = 1; j < ROWS; j++) {
    const next = place((rows[j].x0 + rows[j].x1) / 2, (rows[j].q0 + rows[j].q1) / 2, start, 0)
    run.push(run[j - 1] + next.distanceTo(last))
    last = next
  }

  const points = rows.map(({ x0, q0, x1, q1 }, j) => {
    const s = j / (ROWS - 1)
    const folds = pleating(layout.width, Math.hypot(x1 - x0, q1 - q0), flat, 0.72 * smooth(0.55, 0.82, s))
    const base = lerp(0.15, 1.35, smooth(0, 0.14, s))
    return Array.from({ length: COLS }, (_, i): Vertex => {
      const a = folds.across[i]
      const q = lerp(q0, q1, a)
      // Pleats lie flat where the shoulder presses them and where they leave the waist.
      const proud = folds.out[i] * smooth(0.02, 0.34, s) * (1 - 0.55 * smooth(20, 4, Math.abs(q - CREST_Q)))
      // Where it leaves the waist the cloth lies flush on the skirt.
      const flush = smooth(110, 92, CREST_Q - Math.abs(q - CREST_Q)) * smooth(0.4, 0.2, s)
      const p = place(lerp(x0, x1, a), q, start, lerp(base + proud, Math.min(base, 0.3), flush))
      const hollow = folds.depth > 0 ? 1 - folds.out[i] / folds.depth : 0
      return {
        x: p.x,
        y: p.y + 0.7 * Math.sin(a * 13) * smooth(0.8, 1, s),
        z: p.z,
        u: layout.length - (run[ROWS - 1] - run[j]),
        v: (i / (COLS - 1)) * layout.width,
        shade: 1 - 0.34 * folds.fold[i] * hollow,
      }
    })
  })
  return points
}

export function buildPallu(design: Design, variant: Shown, cloth: Material): Group {
  const points = ribbon(design, variant)
  const group = new Group()
  group.add(solid(grid(COLS, ROWS, (i, j) => points[j][i]), cloth, 4))
  const { finishing, cloth: { widthCm } } = design
  if (finishing.tassels !== 'none') {
    const count = Math.round(widthCm / 3.4)
    const hem = Array.from({ length: count }, (_, k) => {
      const p = points[ROWS - 1][Math.round(((k + 0.5) / count) * (COLS - 1))]
      return new Vector3(p.x, p.y, p.z)
    })
    group.add(tassels(hem, finishing.tassels, finishing.tasselLengthCm, finishing.tasselColour, design.zari !== 'none'))
  }
  return group
}
