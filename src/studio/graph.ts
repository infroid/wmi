/** A motif's loom graph as rows of cells. */

export const blank = (size: number): string[] => Array.from({ length: size }, () => '.'.repeat(size))

/** The graph at another size, each cell taking the nearest one of the original. */
export function resample(rows: string[], size: number): string[] {
  if (rows.length === size) return rows
  const at = (i: number, from: number) => Math.floor(((i + 0.5) * from) / size)
  return Array.from({ length: size }, (_, y) => {
    const row = rows[at(y, rows.length)]
    return Array.from({ length: size }, (_, x) => row[at(x, row.length)]).join('')
  })
}
