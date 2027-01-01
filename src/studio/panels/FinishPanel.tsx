import { PETTICOATS, TASSELS } from '../../core/options'
import { Colour, Group, Range, Segmented, Select, Toggle } from '../controls'
import type { PanelProps } from './types'

export function FinishPanel({ design, act }: PanelProps) {
  const f = design.finishing
  const set = (patch: Record<string, unknown>, key?: string) => act('set_finishing', patch, key)
  return (
    <>
      <Group label="Pallu tassels">
        <Segmented label="Tassels" options={TASSELS} value={f.tassels} onChange={(tassels) => set({ tassels })} />
        {f.tassels !== 'none' && (
          <>
            <Colour label="Tassel colour" value={f.tasselColour} onChange={(tasselColour, key) => set({ tasselColour }, key)} />
            <Range label="Tassel length" value={f.tasselLengthCm} min={2} max={20} onChange={(tasselLengthCm) => set({ tasselLengthCm }, 'tlen')} />
          </>
        )}
      </Group>
      <Group label="Edges">
        <Toggle label="Cotton fall along the floor edge" checked={f.fall} onChange={(fall) => set({ fall })} />
        {f.fall && <Colour label="Fall colour" value={f.fallColour} onChange={(fallColour, key) => set({ fallColour }, key)} />}
        <Toggle label="Pico hem on the cut ends" checked={f.pico} onChange={(pico) => set({ pico })} />
      </Group>
      <Group label="Ready to wear">
        <Select label="Petticoat" options={PETTICOATS} value={f.petticoat} onChange={(petticoat) => set({ petticoat })} />
        {f.petticoat !== 'none' && <Colour label="Petticoat colour" value={f.petticoatColour} onChange={(petticoatColour, key) => set({ petticoatColour }, key)} />}
        <Toggle label="Pre-stitched pleats" checked={f.preStitched} onChange={(preStitched) => set({ preStitched })} />
        {f.preStitched && <p className="st-note">Stitching the pleats limits how the saree can be draped later.</p>}
      </Group>
    </>
  )
}
