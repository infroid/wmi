import { useState } from 'react'
import { DRAPES, measuresFor, type Measure } from '../../core/options'
import { drapeShown } from '../../render/drape-shown'
import { Group, Segmented } from '../controls'
import type { PanelProps } from './types'

const METHODS = [{ id: 'later', name: 'Decide later' }, { id: 'measurements', name: 'Measurements' }]

function MeasureInput({ measure, value, act }: { measure: Measure; value: number | undefined; act: PanelProps['act'] }) {
  const [typed, setTyped] = useState<string | null>(null)
  // The range is checked when the number is finished, not while "1" is still on its way to "162".
  const [wrong, setWrong] = useState(false)
  const commit = () => {
    if (typed === null) return
    const number = Number(typed)
    if (typed !== '' && !(number >= measure.min && number <= measure.max)) return setWrong(true)
    if (typed !== '' || value !== undefined) act('set_fit', { measurements: { [measure.id]: number } })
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
        aria-invalid={wrong} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
        onChange={(e) => {
          setTyped(e.target.value)
          setWrong(false)
        }}
      />
      <i>cm</i>
      {wrong && <em role="alert">Expected {measure.min} to {measure.max} cm.</em>}
    </label>
  )
}

function Measurements({ design, act }: PanelProps) {
  const { fit, blouse, finishing } = design
  const needed = measuresFor(blouse.make === 'stitched', blouse.sleeve === 'sleeveless', finishing.petticoat !== 'none', finishing.preStitched)
  if (!needed.length) return <p className="st-note">Nothing to measure: choose a stitched blouse, a petticoat or pre-stitched pleats to add them.</p>
  const valueOf = (id: string) => fit.measurements[id] ?? (id === 'height' ? (fit.heightCm ?? undefined) : undefined)
  const filled = needed.filter((m) => valueOf(m.id) !== undefined).length
  return (
    <Group label="Measurements" hint={`${filled} of ${needed.length} filled`}>
      <p className="st-note">In centimetres, only what this order needs.</p>
      {needed.map((m) => (
        <MeasureInput key={m.id} measure={m} value={valueOf(m.id)} act={act} />
      ))}
    </Group>
  )
}

export function FitPanel({ design, act }: PanelProps) {
  const { fit } = design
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
      {fit.method === 'measurements' && <Measurements design={design} act={act} />}
      <p className="st-note">
        Measurements are kept on this device and go into your commission file, never into a shared link. The Assistant or a connected AI
        app is told which ones are filled in, not their values.
      </p>
    </>
  )
}
