import { useMemo } from 'react'
import { craftOf } from '../../core/crafts'
import type { Design } from '../../core/design'
import { Colour, Fine, Group, MotifPicker, Range, SampleTiles, Segmented, Toggle } from '../controls'
import { regionFor } from '../pictures'
import type { Draw, PanelProps } from './types'

const PATTERN_NAMES: Record<string, string> = {
  plain: 'Plain', butis: 'Butis', jaal: 'Jaal (all over)', stripes: 'Stripes', checks: 'Checks', bands: 'Bands', leheriya: 'Waves',
}
const ARRANGEMENTS = [
  { id: 'half-drop', name: 'Half drop' }, { id: 'grid', name: 'Grid' }, { id: 'brick', name: 'Brick' },
  { id: 'diagonal', name: 'Diagonal' }, { id: 'scatter', name: 'Scattered' },
]

function Motifs({ design, act, onDraw }: PanelProps & { onDraw: Draw }) {
  const b = design.body
  const motif = (motif: string) => act('set_body', { motif })
  return (
    <>
      <Group label="Motif">
        <MotifPicker
          design={design} value={b.motif} usual={craftOf(design.craft).motifs} ground={b.warp} ink={b.motifColour} accent={b.accent}
          onChange={motif} onDraw={() => onDraw(motif)}
        />
      </Group>
      <Colour label="Motif colour" value={b.motifColour} onChange={(v, key) => act('set_body', { motifColour: v }, key)} />
      <Colour label="Accent" value={b.accent} onChange={(v, key) => act('set_body', { accent: v }, key)} />
      <Range label="Motif size" value={b.motifSizeCm} min={0.8} max={20} step={0.2} onChange={(v) => act('set_body', { motifSizeCm: v }, 'msize')} />
      <Range label="Spacing" value={b.spacingCm} min={2} max={40} step={0.5} onChange={(v) => act('set_body', { spacingCm: v }, 'space')} />
    </>
  )
}

function Stripes({ design, act }: PanelProps) {
  const b = design.body
  return (
    <>
      <Colour label="Stripe colour" value={b.stripeColour} onChange={(v, key) => act('set_body', { stripeColour: v }, key)} />
      <Range label="Stripe width" value={b.stripeWidthCm} min={0.2} max={20} step={0.2} onChange={(v) => act('set_body', { stripeWidthCm: v }, 'sw')} />
      <Range label="Gap" value={b.stripeGapCm} min={0.2} max={40} step={0.2} onChange={(v) => act('set_body', { stripeGapCm: v }, 'sg')} />
    </>
  )
}

export function BodyPanel({ design, act, onDraw }: PanelProps & { onDraw: Draw }) {
  const b = design.body
  const craft = craftOf(design.craft)
  const region = useMemo(() => regionFor(design, 'body'), [design])
  const motifs = b.pattern === 'butis' || b.pattern === 'jaal'
  const sample = (pattern: string): { design: Design; region: typeof region } => ({
    design: { ...design, body: { ...b, pattern: pattern as Design['body']['pattern'] } },
    region,
  })
  return (
    <>
      <Colour label="Body colour" value={b.warp} allowed={craft.ground} onChange={(v, key) => act('set_body', { warp: v, weft: v }, key)} />
      <Group label="Pattern">
        <SampleTiles
          options={craft.patterns.map((id) => ({ id, name: PATTERN_NAMES[id] }))}
          value={b.pattern} sample={sample} onChange={(pattern) => act('set_body', { pattern })}
        />
      </Group>
      {motifs && <Motifs design={design} act={act} onDraw={onDraw} />}
      {!motifs && b.pattern !== 'plain' && <Stripes design={design} act={act} />}
      <Fine>
        <p className="st-note">Give the warp and weft different colours for a shot effect that changes as the cloth moves.</p>
        <Colour label="Warp (along the length)" value={b.warp} allowed={craft.ground} onChange={(v, key) => act('set_body', { warp: v }, key)} />
        <Colour label="Weft (across)" value={b.weft} allowed={craft.ground} onChange={(v, key) => act('set_body', { weft: v }, key)} />
        {motifs && (
          <>
            <Group label="Arrangement">
              <Segmented label="Arrangement" options={ARRANGEMENTS} value={b.arrangement} onChange={(v) => act('set_body', { arrangement: v })} />
            </Group>
            <Toggle label="Alternate motifs face each other" checked={b.mirror} onChange={(v) => act('set_body', { mirror: v })} />
          </>
        )}
      </Fine>
    </>
  )
}
