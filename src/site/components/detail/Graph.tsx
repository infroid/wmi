import { useRef, useState, type KeyboardEvent } from 'react'
import { GRAPH, type Cell } from '../../data/naksha'

const NAMES: Record<Cell, string> = { '.': 'ground', m: 'gold', a: 'accent' }

const STEPS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
}

/** The drawing grid: one tab stop, arrows to move, Space or Enter to ink, drag to draw with a mouse. */
export function Graph({ rows, onInk }: { rows: string[]; onInk: (row: number, col: number) => void }) {
  const [at, setAt] = useState(Math.floor((GRAPH * GRAPH) / 2))
  const grid = useRef<HTMLDivElement>(null)

  const move = (event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const row = Math.min(GRAPH - 1, Math.max(0, Math.floor(at / GRAPH) + step[0]))
    const col = Math.min(GRAPH - 1, Math.max(0, (at % GRAPH) + step[1]))
    const next = row * GRAPH + col
    setAt(next)
    ;(grid.current?.children[next] as HTMLButtonElement | undefined)?.focus()
  }

  return (
    <div ref={grid} className="graph" role="group" aria-label="Loom graph, 13 by 13. Arrow keys move, Space inks." onKeyDown={move}>
      {rows.flatMap((line, row) =>
        [...line].map((cell, col) => (
          <button
            key={`${row}-${col}`}
            type="button"
            className={`cell cell-${NAMES[cell as Cell]}`}
            tabIndex={row * GRAPH + col === at ? 0 : -1}
            aria-label={`Row ${row + 1}, column ${col + 1}: ${NAMES[cell as Cell]}`}
            onFocus={() => setAt(row * GRAPH + col)}
            onClick={() => onInk(row, col)}
            // A mouse stroke starts on press and carries on into each cell it enters with the button held.
            onPointerDown={(event) => event.pointerType === 'mouse' && event.button === 0 && onInk(row, col)}
            onPointerEnter={(event) => event.pointerType === 'mouse' && event.buttons === 1 && onInk(row, col)}
          />
        )),
      )}
    </div>
  )
}
