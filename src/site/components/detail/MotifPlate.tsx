import { useMemo, useState, type CSSProperties } from 'react'
import { Swatch } from '../../cloth/Swatch'
import { craftLook } from '../../data/looks'
import { BLANK_ROWS, inked, START_ROWS, type Cell } from '../../data/naksha'
import { PLATES } from '../../data/plates'
import { Graph } from './Graph'
import { Plate } from './Plate'

const INKS: [Cell, string][] = [['m', 'Gold'], ['a', 'Accent'], ['.', 'Erase']]

const base = craftLook('kanchipuram-silk')

/** The graph's cells take the cloth's own colours. */
const COLOURS = {
  '--ground': base.body.warp,
  '--gold': base.body.motifColour,
  '--accent': base.body.accent,
} as CSSProperties

function repeated(rows: string[]) {
  return {
    ...base,
    motifs: [{ id: 'c1', name: 'Your motif', rows }],
    body: { ...base.body, pattern: 'butis' as const, motif: 'custom:c1', motifSizeCm: 8, spacingCm: 11 },
  }
}

export function MotifPlate() {
  const [rows, setRows] = useState(START_ROWS)
  const [ink, setInk] = useState<Cell>('m')
  const [mirror, setMirror] = useState(true)
  const design = useMemo(() => repeated(rows), [rows])

  return (
    <Plate part={PLATES.motif}>
      <p className="plate-lede">
        Draw on a loom graph, square by square, and watch it repeat. Try it here; draw the real one in the studio, on
        a graph of 16 to 48 squares a side.
      </p>
      <div className="naksha" style={COLOURS}>
        <div>
          <fieldset className="picker">
            <legend className="sr-only">Ink</legend>
            {INKS.map(([id, name]) => (
              <label key={id}>
                <input type="radio" name="ink" checked={ink === id} onChange={() => setInk(id)} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          <Graph rows={rows} onInk={(row, col) => setRows((now) => inked(now, row, col, ink, mirror))} />
          <div className="graph-tools">
            <label className="check">
              <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror each stroke
            </label>
            <button type="button" className="btn btn-quiet" onClick={() => setRows(BLANK_ROWS)}>Clear</button>
            <button type="button" className="btn btn-quiet" onClick={() => setRows(START_ROWS)}>Start again</button>
          </div>
        </div>
        <figure>
          <Swatch design={design} area={{ x: 250, y: 30, w: 44, h: 44 }} label="Your drawing repeated across the cloth" />
          <figcaption>Your drawing as butis, on Kanchipuram silk. Where a craft cannot weave it, it is embroidered or painted.</figcaption>
        </figure>
      </div>
    </Plate>
  )
}
