/**
 * The shape of the dress form and of the skirt wrapped on it. Units are centimetres, y is height above the
 * floor, +z is the front and +x is the wearer's left.
 */

export const HEM_Y = 0.3
export const WAIST_Y = 104.6
export const NECK_Y = 143.8

/** Half width, front depth and back depth of a horizontal section. */
export type Section = { a: number; f: number; b: number }

type Profile = (y: number) => Section

const SQUARENESS = 2.2

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function smooth(from: number, to: number, v: number): number {
  const t = clamp((v - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** A smooth curve through the points that never overshoots them (monotone cubic). */
function curve(points: [number, number][]): (x: number) => number {
  const slopes = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]))
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1] ?? slopes[i]
    const after = slopes[i] ?? slopes[i - 1]
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  return (x) => {
    let i = 0
    while (i < points.length - 2 && x > points[i + 1][0]) i++
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    const h = x1 - x0
    const t = clamp((x - x0) / h, 0, 1)
    const t2 = t * t
    const t3 = t2 * t
    return y0 * (2 * t3 - 3 * t2 + 1) + tangents[i] * h * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + tangents[i + 1] * h * (t3 - t2)
  }
}

/** Sections are read very often, so they are tabulated every half centimetre. */
function profile(rows: [number, number, number, number][]): Profile {
  const column = (k: 1 | 2 | 3) => curve(rows.map((r) => [r[0], r[k]]))
  const [a, f, b] = [column(1), column(2), column(3)]
  const from = rows[0][0]
  const table = Array.from({ length: Math.ceil((rows[rows.length - 1][0] - from) * 2) + 1 }, (_, i) => {
    const y = from + i / 2
    return { a: a(y), f: f(y), b: b(y) }
  })
  return (y) => {
    const at = clamp((y - from) * 2, 0, table.length - 1.001)
    const low = table[Math.floor(at)]
    const high = table[Math.floor(at) + 1]
    const t = at % 1
    return { a: lerp(low.a, high.a, t), f: lerp(low.f, high.f, t), b: lerp(low.b, high.b, t) }
  }
}

/** height, half width, front, back */
export const torso = profile([
  [72, 14.5, 9, 9.6], [86, 17.3, 10.8, 12.4], [95, 15, 10, 10.2], [104, 12.2, 9, 8.3], [112, 13, 9.3, 8.8],
  [120, 14.6, 10, 9.6], [128, 15.9, 9.9, 10], [133, 17.1, 8.7, 9.4], [137, 17.6, 7.4, 8], [140, 15.6, 6.5, 7],
  [142.5, 11, 6, 6.4], [144.5, 7, 5.6, 5.8], [147, 5.5, 5.2, 5.2], [151, 5.1, 4.9, 4.9],
])

/** The saree from hem to waist: it holds the hips, falls straight and opens a little at the floor. */
export const skirt = profile([
  [0, 22.5, 17, 19], [12, 20.6, 15, 17.2], [32, 18.4, 12.4, 14.6], [52, 17.4, 11.4, 13.6], [72, 18.1, 11.8, 14],
  [86, 18.7, 12.1, 13.9], [95, 16.2, 10.8, 11.5], [106, 12.8, 9.5, 9.1],
])

/** The point on a section at `angle`: 0 is the front, a quarter turn is the wearer's left. */
export function ring(s: Section, angle: number): [number, number] {
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  const power = 2 / SQUARENESS
  const depth = lerp(s.b, s.f, smooth(-0.35, 0.35, cos))
  return [s.a * Math.sign(sin) * Math.abs(sin) ** power, depth * Math.sign(cos) * Math.abs(cos) ** power]
}

/** How far the chest of the form stands proud of its section. */
export function bust(x: number, y: number): number {
  const across = (Math.abs(x) - 6.4) / 5.4
  const up = (y - 120.5) / (y < 120.5 ? 5 : 8)
  return 2.3 * Math.exp(-across * across - up * up)
}

/** A point on the bare form, pushed out by `off` for cloth lying on it. */
export function formPoint(angle: number, y: number, off = 0): [number, number] {
  const s = torso(y)
  const [x, z] = ring({ a: s.a + off, f: s.f + off, b: s.b + off }, angle)
  return [x, z > 0 ? z + bust(x, y) * smooth(0, 4, z) : z]
}

/** Depth of a section at a distance `x` from the centre; zero beyond its sides. */
export function depthAt(s: Section, x: number, side: 'f' | 'b'): number {
  const across = Math.abs(x) / s.a
  return across >= 1 ? 0 : (side === 'f' ? s.f : s.b) * (1 - across ** SQUARENESS) ** (1 / SQUARENESS)
}

/** The height of the shoulder line at a distance `x` from the centre; beyond the shoulder tip it falls away. */
export const crest = (() => {
  const widest = 17.6
  const heights: number[] = []
  for (let x = 0; x <= widest; x += 0.25) {
    let y = 146
    while (y > 137 && torso(y).a < Math.max(x, 7)) y -= 0.1
    heights.push(y)
  }
  return (x: number): number => {
    const across = Math.abs(x)
    const tip = heights[heights.length - 1]
    if (across >= widest) return tip - (across - widest) * 0.9
    const i = Math.floor(across * 4)
    return lerp(heights[i], heights[i + 1] ?? tip, across * 4 - i)
  }
})()
