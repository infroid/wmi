import { useMemo, useState } from 'react'
import { craftOf } from '../../core/crafts'
import type { Border, Design } from '../../core/design'
import { Colour, Fine, Group, MotifPicker, Range, SampleTiles, Segmented, Toggle } from '../controls'
import { regionFor } from '../pictures'
import type { Act, Draw, PanelProps } from './types'

const STYLE_NAMES: Record<string, string> = {
  none: 'No border', plain: 'Plain', stripes: 'Stripes', temple: 'Temple', vine: 'Creeper', motif: 'Motif row', rudraksha: 'Rudraksha',
}
/** The styles that draw a motif of the person's choosing. */
const WITH_MOTIF: Border['style'][] = ['temple', 'vine', 'motif']

function Lines({ border, side, act }: { border: Border; side: string; act: Act }) {
  const lines = border.lines
  const send = (next: Border['lines'], key?: string) => act('set_border_lines', { side, lines: next }, key)
  return (
    <Group label="Fine lines" hint="Between border and body">
      {lines.map((line, i) => (
        <div className="st-line" key={i}>
          <Colour label={`Line ${i + 1}`} value={line.colour} onChange={(colour, key) => send(lines.with(i, { ...line, colour }), key)} />
          <Range label="Width" unit="mm" value={line.widthMm} min={0.5} max={20} step={0.5} onChange={(widthMm) => send(lines.with(i, { ...line, widthMm }), `line${i}`)} />
          <button type="button" className="btn btn-quiet" onClick={() => send(lines.toSpliced(i, 1))}>Remove line {i + 1}</button>
        </div>
      ))}
      {lines.length < 5 && (
        <button type="button" className="btn" onClick={() => send([...lines, { widthMm: 2, colour: border.thread }])}>Add a line</button>
      )}
    </Group>
  )
}

export function BorderPanel({ design, act, onDraw }: PanelProps & { onDraw: Draw }) {
  const [edge, setEdge] = useState<'top' | 'bottom'>('bottom')
  const { linked } = design.border
  const side = linked ? 'both' : edge
  const border = design.border[linked ? 'bottom' : edge]
  const craft = craftOf(design.craft)
  const region = useMemo(() => regionFor(design, 'border'), [design])
  const set = (patch: Record<string, unknown>, key?: string) => act('set_border', { side, ...patch }, key)
  const motif = (motif: string) => set({ motif })
  const sample = (style: string): { design: Design; region: typeof region } => ({
    design: { ...design, border: { ...design.border, bottom: { ...design.border.bottom, ...border, style: style as Border['style'] } } },
    region,
  })
  return (
    <>
      <Toggle label="Same border on both edges" checked={linked} onChange={(v) => act('link_borders', { linked: v })} />
      {!linked && (
        <Segmented
          label="Which edge" value={edge} onChange={(v) => setEdge(v as 'top' | 'bottom')}
          options={[{ id: 'bottom', name: 'Floor edge' }, { id: 'top', name: 'Waist edge' }]}
        />
      )}
      <Group label="Style">
        <SampleTiles
          options={craft.borders.map((id) => ({ id, name: STYLE_NAMES[id] }))} value={border.style} sample={sample}
          onChange={(style) => set({ style })}
        />
      </Group>
      {border.style !== 'none' && (
        <>
          <Range label="Width" value={border.widthCm} min={1} max={30} step={0.5} onChange={(widthCm) => set({ widthCm }, `bw-${side}`)} />
          <Colour label="Border ground" value={border.ground} onChange={(ground, key) => set({ ground }, key)} />
          <Colour label="Thread" value={border.thread} onChange={(thread, key) => set({ thread }, key)} />
          <Colour label="Accent" value={border.accent} onChange={(accent, key) => set({ accent }, key)} />
          {WITH_MOTIF.includes(border.style) && (
            <Group label="Border motif">
              <MotifPicker
                design={design} value={border.motif} usual={craft.motifs} ground={border.ground} ink={border.thread} accent={border.accent}
                onChange={motif} onDraw={() => onDraw(motif)}
              />
            </Group>
          )}
          <Fine>
            <Lines border={border} side={side} act={act} />
          </Fine>
        </>
      )}
    </>
  )
}
