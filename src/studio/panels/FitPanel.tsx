import { useState } from 'react'
import { DRAPES, measuresFor, type Measure } from '../../core/options'
import { drapeShown } from '../../render/drape-shown'
import { Group, Segmented } from '../controls'
import type { PanelProps } from './types'

const METHODS = [
  { id: 'later', name: 'Decide later' }, { id: 'measurements', name: 'Measurements' },
  { id: 'video', name: 'Video fitting' }, { id: 'sample-blouse', name: 'Send a blouse' },
]

function MeasureInput({ measure, value, act }: { measure: Measure; value: number | undefined; act: PanelProps['act'] }) {
  const [typed, setTyped] = useState<string | null>(null)
  const number = Number(typed)
  const wrong = typed !== null && typed !== '' && !(number >= measure.min && number <= measure.max)
  const commit = () => {
    if (typed === null || wrong) return
    act('set_fit', { measurements: { [measure.id]: typed === '' ? 0 : number } })
    setTyped(null)
  }
  return (
    <label className="st-measure">
      <span>
        {measure.name}
        <small>{measure.how}</small>
      </span>
      <input
        type="number" inputMode="decimal" min={measure.min} max={measure.max} step="0.5" value={typed ?? value ?? ''}
        aria-invalid={wrong} onChange={(e) => setTyped(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      <i>cm</i>
      {wrong && <em role="alert">Expected {measure.min} to {measure.max} cm.</em>}
    </label>
  )
}

export function FitPanel({ design, act }: PanelProps) {
  const { fit, blouse, finishing } = design
  const needed = measuresFor(blouse.make === 'stitched', blouse.sleeve === 'sleeveless', finishing.petticoat !== 'none', finishing.preStitched)
  const shown = drapeShown(fit.drape)
  return (
    <>
      <Group label="Drape">
        <Segmented label="Drape" options={DRAPES} value={fit.drape} onChange={(drape) => act('set_fit', { drape })} />
        <p className="st-note">{DRAPES.find((d) => d.id === fit.drape)?.about}</p>
        {shown !== fit.drape && <p className="st-note">The 3D view shows {shown === 'nivi' ? 'Nivi' : 'seedha pallu'} for this style.</p>}
      </Group>
      <Group label="How we take your fit">
        <Segmented label="Fit from" options={METHODS} value={fit.method} onChange={(method) => act('set_fit', { method })} />
      </Group>
      {fit.method === 'measurements' && needed.length === 0 && <p className="st-note">Nothing to measure: choose a stitched blouse, a petticoat or pre-stitched pleats to add them.</p>}
      {fit.method === 'measurements' && needed.length > 0 && (
        <Group label="Measurements" hint="In centimetres, only what this order needs">
          {needed.map((m) => (
            <MeasureInput key={m.id} measure={m} value={fit.measurements[m.id]} act={act} />
          ))}
        </Group>
      )}
      <p className="st-note">Measurements stay on this device until you send your order. They are never put in shared links.</p>
    </>
  )
}
