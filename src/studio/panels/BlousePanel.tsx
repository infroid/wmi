import { craftOf } from '../../core/crafts'
import { BACK_NECKS, CUTS, FRONT_NECKS, LININGS, OPENINGS, PADDING, SLEEVES } from '../../core/options'
import { Colour, Fine, Group, MotifPicker, Segmented, Select, Toggle } from '../controls'
import type { Draw, PanelProps } from './types'

const MAKE = [{ id: 'stitched', name: 'Stitched to measure' }, { id: 'unstitched', name: 'Cloth only' }, { id: 'none', name: 'No blouse' }]

function Tailoring({ design, act }: PanelProps) {
  const b = design.blouse
  const set = (patch: Record<string, unknown>) => act('set_blouse', patch)
  return (
    <>
      <Group label="Shape">
        <Select label="Front neck" options={FRONT_NECKS} value={b.frontNeck} onChange={(frontNeck) => set({ frontNeck })} />
        <Select label="Back neck" options={BACK_NECKS} value={b.backNeck} onChange={(backNeck) => set({ backNeck })} />
        <Select label="Sleeve" options={SLEEVES} value={b.sleeve} onChange={(sleeve) => set({ sleeve })} />
        <Select label="Opening" options={OPENINGS} value={b.opening} onChange={(opening) => set({ opening })} />
      </Group>
      <Fine>
        <Select label="Cut" options={CUTS} value={b.cut} onChange={(cut) => set({ cut })} />
        <Select label="Padding" options={PADDING} value={b.padding} onChange={(padding) => set({ padding })} />
        <Select label="Lining" options={LININGS} value={b.lining} onChange={(lining) => set({ lining })} />
        <Toggle label="Piping at neck and sleeves" checked={b.piping} onChange={(piping) => set({ piping })} />
        {b.piping && <Colour label="Piping" value={b.pipingColour} onChange={(pipingColour, key) => act('set_blouse', { pipingColour }, key)} />}
        <Toggle label="Latkan tassels on the back ties" checked={b.latkan} onChange={(latkan) => set({ latkan })} />
      </Fine>
    </>
  )
}

export function BlousePanel({ design, act, onDraw, onFit }: PanelProps & { onDraw: Draw; onFit: () => void }) {
  const b = design.blouse
  const motif = (motif: string) => act('set_blouse', { motif })
  const measure = () => {
    act('set_fit', { method: 'measurements' })
    onFit()
  }
  return (
    <>
      <Segmented label="Blouse" options={MAKE} value={b.make} onChange={(make) => act('set_blouse', { make })} />
      {b.make !== 'none' && (
        <>
          <Colour label="Blouse colour" value={b.colour} onChange={(colour, key) => act('set_blouse', { colour }, key)} />
          <Group label="Blouse motif">
            <MotifPicker
              design={design} value={b.motif} usual={craftOf(design.craft).motifs} ground={b.colour} ink={design.body.motifColour}
              accent={design.body.accent} none="Plain" onChange={motif} onDraw={() => onDraw(motif)}
            />
          </Group>
          <Toggle label="Saree border on the sleeves" checked={b.sleeveBorder} onChange={(sleeveBorder) => act('set_blouse', { sleeveBorder })} />
        </>
      )}
      {b.make === 'stitched' && (
        <>
          <button type="button" className="btn" onClick={measure}>Enter your measurements</button>
          <Tailoring design={design} act={act} />
        </>
      )}
    </>
  )
}
