/** The small loom graph on the page: its size, its starting drawing and how a stroke mirrors. */
export const GRAPH = 13

export type Cell = '.' | 'm' | 'a'

/** A top-left quarter, mirrored both ways into a flower. */
const QUARTER = ['......m', '.....mm', '..a..ma', '.....mm', '....a.m', '.mm..aa', 'mmammam']

const mirrored = (half: string) => half + [...half.slice(0, -1)].reverse().join('')

export const START_ROWS: string[] = [...QUARTER, ...QUARTER.slice(0, -1).reverse()].map(mirrored)

export const BLANK_ROWS: string[] = Array.from({ length: GRAPH }, () => '.'.repeat(GRAPH))

/** Ink one cell, and its three reflections when `mirror` is on. */
export function inked(rows: string[], row: number, col: number, ink: Cell, mirror: boolean): string[] {
  const end = GRAPH - 1
  const points = mirror ? [[row, col], [row, end - col], [end - row, col], [end - row, end - col]] : [[row, col]]
  const next = rows.map((r) => [...r])
  for (const [r, c] of points) next[r][c] = ink
  return next.map((r) => r.join(''))
}
