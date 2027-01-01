/**
 * The motif library, as vector layers in a 100 × 100 box. Renderers paint each layer with the design's colours
 * and, for loom crafts, sample it onto the thread grid; thumbnails draw the same paths as SVG.
 */

export type Ink = 'motif' | 'accent' | 'ground'

export type Layer = { ink: Ink; d: string }

export type LibraryMotif = {
  id: string
  name: string
  hindi: string
  family: 'Floral' | 'Fauna' | 'Geometric' | 'Temple'
  layers: Layer[]
}

const f = (v: number) => Number(v.toFixed(2))

function polar(cx: number, cy: number, r: number, degrees: number): [number, number] {
  const a = ((degrees - 90) * Math.PI) / 180
  return [f(cx + r * Math.cos(a)), f(cy + r * Math.sin(a))]
}

const circle = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${cy}a${r} ${r} 0 1 0 ${f(r * 2)} 0a${r} ${r} 0 1 0 ${f(-r * 2)} 0Z`

/** A pointed petal from the centre outwards. */
function petal(cx: number, cy: number, degrees: number, inner: number, outer: number, spread: number): string {
  const [bx, by] = polar(cx, cy, inner, degrees)
  const [tx, ty] = polar(cx, cy, outer, degrees)
  const [l1x, l1y] = polar(cx, cy, inner + (outer - inner) * 0.35, degrees - spread)
  const [l2x, l2y] = polar(cx, cy, inner + (outer - inner) * 0.8, degrees - spread * 0.45)
  const [r1x, r1y] = polar(cx, cy, inner + (outer - inner) * 0.35, degrees + spread)
  const [r2x, r2y] = polar(cx, cy, inner + (outer - inner) * 0.8, degrees + spread * 0.45)
  return `M${bx} ${by}C${l1x} ${l1y} ${l2x} ${l2y} ${tx} ${ty}C${r2x} ${r2y} ${r1x} ${r1y} ${bx} ${by}Z`
}

const ring = (cx: number, cy: number, count: number, inner: number, outer: number, spread: number, offset = 0) =>
  Array.from({ length: count }, (_, i) => petal(cx, cy, offset + (360 / count) * i, inner, outer, spread)).join('')

const dots = (cx: number, cy: number, count: number, r: number, size: number, offset = 0) =>
  Array.from({ length: count }, (_, i) => {
    const [x, y] = polar(cx, cy, r, offset + (360 / count) * i)
    return circle(x, y, size)
  }).join('')

const diamond = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx} ${f(cy - ry)}L${f(cx + rx)} ${cy}L${cx} ${f(cy + ry)}L${f(cx - rx)} ${cy}Z`

export const MOTIFS: readonly LibraryMotif[] = [
  {
    id: 'ashrafi',
    name: 'Ashrafi coin',
    hindi: 'अशर्फ़ी',
    family: 'Geometric',
    layers: [
      { ink: 'motif', d: circle(50, 50, 40) },
      { ink: 'ground', d: circle(50, 50, 31) },
      { ink: 'motif', d: ring(50, 50, 8, 4, 28, 24) },
      { ink: 'accent', d: circle(50, 50, 9) },
      { ink: 'motif', d: dots(50, 50, 16, 46, 3.4) },
    ],
  },
  {
    id: 'paisley',
    name: 'Ambi paisley',
    hindi: 'अंबी',
    family: 'Floral',
    layers: [
      { ink: 'motif', d: 'M62 8C44 14 20 34 20 60C20 80 35 94 54 94C73 94 86 80 86 62C86 47 75 37 62 38C50 39 43 48 45 58C46 66 53 70 59 68C55 67 51 63 52 57C53 51 59 47 66 49C74 51 77 60 74 69C70 79 60 84 50 82C38 79 31 68 33 55C36 35 50 20 72 14C70 10 66 8 62 8Z' },
      { ink: 'accent', d: circle(60, 59, 6) },
      { ink: 'accent', d: dots(52, 61, 6, 27, 3.2, 200) },
      { ink: 'motif', d: petal(72, 14, 60, 0, 18, 30) + petal(72, 14, 118, 0, 14, 30) },
    ],
  },
  {
    id: 'lotus',
    name: 'Kamal lotus',
    hindi: 'कमल',
    family: 'Floral',
    layers: [
      { ink: 'motif', d: petal(50, 74, 0, 0, 64, 26) + petal(50, 74, -36, 0, 54, 24) + petal(50, 74, 36, 0, 54, 24) },
      { ink: 'accent', d: petal(50, 74, -70, 0, 44, 22) + petal(50, 74, 70, 0, 44, 22) },
      { ink: 'ground', d: petal(50, 74, 0, 12, 46, 12) },
      { ink: 'accent', d: petal(50, 74, 0, 20, 38, 11) },
      { ink: 'motif', d: 'M12 78C30 72 70 72 88 78C76 88 62 90 50 90C38 90 24 88 12 78Z' },
    ],
  },
  {
    id: 'peacock',
    name: 'Mayur peacock',
    hindi: 'मयूर',
    family: 'Fauna',
    layers: [
      { ink: 'accent', d: ring(38, 46, 9, 8, 40, 15, -130) },
      { ink: 'ground', d: dots(38, 46, 7, 28, 5.4, -110) },
      { ink: 'motif', d: dots(38, 46, 7, 28, 3, -110) },
      { ink: 'motif', d: 'M44 40C54 34 58 24 66 20C72 17 80 20 80 27C80 31 78 33 75 34L88 38L74 39C70 46 74 54 72 66C70 78 58 84 46 82C36 80 30 72 32 64C36 70 46 72 52 68C60 63 56 52 58 44C60 36 64 30 68 28C62 30 58 40 44 40Z' },
      { ink: 'motif', d: circle(69, 12, 3) + circle(77, 10, 3) + circle(84, 15, 3) },
      { ink: 'ground', d: circle(73, 25, 2.4) },
      { ink: 'motif', d: 'M50 80L48 94L56 94L52 92L54 80ZM62 78L64 94L72 94L68 91L66 78Z' },
    ],
  },
  {
    id: 'parrot',
    name: 'Muniya parrot',
    hindi: 'मुनिया',
    family: 'Fauna',
    layers: [
      { ink: 'accent', d: 'M30 36C36 24 50 18 62 22C74 26 80 36 76 48C70 66 52 72 40 78L14 94C22 78 26 66 28 56C28 49 28 42 30 36Z' },
      { ink: 'motif', d: 'M38 46C50 42 64 46 70 52C62 64 50 68 36 72C34 62 34 53 38 46Z' },
      { ink: 'motif', d: 'M62 22C70 20 80 24 84 33C88 34 88 42 80 44C80 38 76 36 72 36C70 30 66 25 62 22Z' },
      { ink: 'ground', d: circle(66, 30, 3.4) },
      { ink: 'motif', d: circle(66, 30, 1.6) },
      { ink: 'motif', d: 'M44 74L42 84L50 84L48 80L50 72ZM56 68L58 80L66 80L62 76L62 66Z' },
      { ink: 'accent', d: 'M30 82H80V87H30Z' },
    ],
  },
  {
    id: 'elephant',
    name: 'Gaja elephant',
    hindi: 'गज',
    family: 'Fauna',
    layers: [
      { ink: 'motif', d: 'M14 46C14 32 28 24 44 24H62C76 24 86 32 88 44C92 46 94 54 94 62C94 72 90 78 84 78C80 78 78 74 80 70C83 72 86 70 86 66C86 60 84 56 80 58C78 66 72 68 70 66V84H60V70H40V84H30V68C24 66 20 62 18 58L10 68L12 56C13 53 14 50 14 46Z' },
      { ink: 'accent', d: 'M30 30H56V56C48 62 38 62 30 56Z' },
      { ink: 'motif', d: diamond(43, 44, 9, 11) },
      { ink: 'ground', d: circle(76, 40, 3) },
      { ink: 'accent', d: 'M64 30C72 32 74 42 70 50C66 52 62 48 62 42C62 36 62 32 64 30Z' },
      { ink: 'motif', d: 'M80 52C86 56 90 58 90 62L84 60Z' },
    ],
  },
  {
    id: 'fish',
    name: 'Matsya fish',
    hindi: 'मत्स्य',
    family: 'Fauna',
    layers: [
      { ink: 'motif', d: 'M12 50C26 28 52 24 70 40L92 24C88 40 88 60 92 76L70 60C52 76 26 72 12 50Z' },
      { ink: 'ground', d: circle(28, 45, 5) },
      { ink: 'accent', d: circle(28, 45, 2.6) },
      { ink: 'accent', d: petal(40, 50, 90, 0, 24, 30) + 'M36 34C42 42 42 58 36 66L40 66C47 58 47 42 40 34Z' },
    ],
  },
  {
    id: 'shankha',
    name: 'Shankha conch',
    hindi: 'शंख',
    family: 'Temple',
    layers: [
      { ink: 'motif', d: 'M26 30C36 14 66 10 78 28C90 46 80 72 56 82L40 94L42 82C24 76 14 58 18 44C20 38 22 34 26 30Z' },
      { ink: 'ground', d: 'M34 38C42 26 62 26 68 38C74 50 66 64 52 66C42 66 36 58 38 50C40 44 48 42 52 46C55 50 52 55 48 54C50 60 62 58 62 46C62 36 44 30 34 38Z' },
      { ink: 'accent', d: petal(70, 20, 35, 0, 18, 30) + dots(52, 52, 5, 24, 2.4, 190) },
    ],
  },
  {
    id: 'mogra',
    name: 'Mogra jasmine',
    hindi: 'मोगरा',
    family: 'Floral',
    layers: [
      { ink: 'motif', d: ring(50, 34, 5, 2, 24, 34) + ring(28, 66, 5, 2, 19, 34, 20) + ring(72, 66, 5, 2, 19, 34, -20) },
      { ink: 'accent', d: circle(50, 34, 5) + circle(28, 66, 4) + circle(72, 66, 4) },
      { ink: 'accent', d: petal(50, 94, -34, 0, 30, 24) + petal(50, 94, 34, 0, 30, 24) + petal(50, 94, 0, 0, 34, 16) },
    ],
  },
  {
    id: 'phool',
    name: 'Eight-petal flower',
    hindi: 'अष्टदल',
    family: 'Floral',
    layers: [
      { ink: 'motif', d: ring(50, 50, 8, 10, 46, 20) },
      { ink: 'accent', d: ring(50, 50, 8, 10, 28, 20, 22.5) },
      { ink: 'ground', d: circle(50, 50, 13) },
      { ink: 'motif', d: circle(50, 50, 9) },
    ],
  },
  {
    id: 'patti',
    name: 'Patti leaf',
    hindi: 'पत्ती',
    family: 'Floral',
    layers: [
      { ink: 'motif', d: 'M50 6C74 22 84 42 78 62C73 78 62 86 50 88C38 86 27 78 22 62C16 42 26 22 50 6Z' },
      { ink: 'ground', d: 'M48 16H52V86H48ZM50 36L66 26L68 30L52 42ZM50 36L34 26L32 30L48 42ZM50 56L72 44L73 49L52 62ZM50 56L28 44L27 49L48 62Z' },
      { ink: 'accent', d: 'M47 86H53V96H47Z' },
    ],
  },
  {
    id: 'vanki',
    name: 'Vanki diamond',
    hindi: 'वांकी',
    family: 'Geometric',
    layers: [
      { ink: 'motif', d: diamond(50, 50, 44, 46) },
      { ink: 'ground', d: diamond(50, 50, 32, 34) },
      { ink: 'motif', d: diamond(50, 50, 22, 23) },
      { ink: 'accent', d: diamond(50, 50, 10, 11) },
      { ink: 'accent', d: dots(50, 50, 4, 39, 3) },
    ],
  },
  {
    id: 'tara',
    name: 'Tara star',
    hindi: 'तारा',
    family: 'Geometric',
    layers: [
      { ink: 'motif', d: 'M50 6L61 38L94 50L61 62L50 94L39 62L6 50L39 38Z' },
      { ink: 'accent', d: 'M76 24L62 40L60 38ZM24 24L38 40L40 38ZM76 76L62 60L60 62ZM24 76L38 60L40 62Z' },
      { ink: 'accent', d: dots(50, 50, 4, 34, 5, 45) },
      { ink: 'ground', d: circle(50, 50, 10) },
      { ink: 'motif', d: circle(50, 50, 5) },
    ],
  },
  {
    id: 'rudraksha',
    name: 'Rudraksha bead',
    hindi: 'रुद्राक्ष',
    family: 'Temple',
    layers: [
      { ink: 'motif', d: circle(50, 50, 38) },
      { ink: 'ground', d: 'M48 14C34 30 34 70 48 86C40 68 40 32 48 14ZM52 14C66 30 66 70 52 86C60 68 60 32 52 14ZM22 34C28 46 28 54 22 66C34 56 34 44 22 34ZM78 34C72 46 72 54 78 66C66 56 66 44 78 34Z' },
      { ink: 'accent', d: circle(50, 50, 5) },
    ],
  },
  {
    id: 'gopuram',
    name: 'Temple spire',
    hindi: 'गोपुरम',
    family: 'Temple',
    layers: [
      { ink: 'motif', d: 'M4 96V84H14V72H24V60H32V48H39V36H45V20L50 6L55 20V36H61V48H68V60H76V72H86V84H96V96Z' },
      { ink: 'ground', d: 'M44 96V76C44 66 56 66 56 76V96ZM26 80H34V88H26ZM66 80H74V88H66ZM46 46H54V54H46Z' },
      { ink: 'accent', d: circle(50, 22, 4) + diamond(50, 63, 5, 6) },
    ],
  },
]

export function libraryMotif(id: string): LibraryMotif | undefined {
  return MOTIFS.find((m) => m.id === id)
}

export const CUSTOM_INKS: Record<string, Ink | 'zari' | null> = { '.': null, m: 'motif', a: 'accent', z: 'zari' }

export const CUSTOM_MIN = 8
export const CUSTOM_MAX = 48
