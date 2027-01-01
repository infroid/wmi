import { craftOf } from '../../core/crafts'
import type { PalluSection } from '../../core/design'
import { bandHeights } from '../../core/layout'
import { Colour, Fine, Group, MotifPicker, Range, Segmented } from '../controls'
import type { Draw, PanelProps } from './types'

const KIND_NAMES: Record<string, string> = {
  plain: 'Plain', stripes: 'Stripes', 'motif-row': 'Motif row', panel: 'Framed panel', jaal: 'Jaal', temple: 'Temple',
}
const withMotif = (s: PalluSection) => s.kind === 'motif-row' || s.kind === 'panel' || s.kind === 'jaal'

function Bands({ design, selected, onSelect }: { design: PanelProps['design']; selected: string; onSelect: (id: string) => void }) {
  const drawn = bandHeights(design)
  return (
    <div className="st-bands">
      <span aria-hidden="true">Body</span>
      {design.pallu.sections.map((s, i) => (
        <button
          key={s.id} type="button" aria-pressed={s.id === selected} style={{ flexGrow: s.heightCm, backgroundColor: design.pallu.ground }}
          aria-label={`Band ${i + 1}: ${KIND_NAMES[s.kind]}, ${drawn.get(s.id)} cm`} onClick={() => onSelect(s.id)}
        >
          <i style={{ borderColor: s.thread }} data-kind={s.kind} />
        </button>
      ))}
      <span aria-hidden="true">End</span>
    </div>
  )
}

function Band({ design, act, section, index, onDraw }: PanelProps & { section: PalluSection; index: number; onDraw: Draw }) {
  const craft = craftOf(design.craft)
  const set = (patch: Record<string, unknown>, key?: string) => act('update_pallu_section', { id: section.id, ...patch }, key)
  const count = design.pallu.sections.length
  const move = (to: number) => act('move_pallu_section', { id: section.id, position: to })
  const motif = (motif: string) => set({ motif })
  const drawn = bandHeights(design).get(section.id) ?? section.heightCm
  return (
    <div className="st-band">
      <Group label={`Band ${index + 1} of ${count}`}>
        <Segmented label="Band type" options={craft.pallu.map((id) => ({ id, name: KIND_NAMES[id] }))} value={section.kind} onChange={(kind) => set({ kind })} />
        <Range label="Height" value={section.heightCm} reading={drawn} min={1} max={100} onChange={(heightCm) => set({ heightCm }, `band-${section.id}`)} />
        <p className="st-note">Bands share the pallu length, so each is shown at the height it is drawn.</p>
        {withMotif(section) && (
          <MotifPicker
            design={design} value={section.motif} usual={craft.motifs} ground={design.pallu.ground} ink={section.thread} accent={section.accent}
            onChange={motif} onDraw={() => onDraw(motif)}
          />
        )}
        <Colour label="Thread" value={section.thread} onChange={(thread, key) => set({ thread }, key)} />
        <Colour label="Accent" value={section.accent} onChange={(accent, key) => set({ accent }, key)} />
        <div className="st-row">
          <button type="button" className="btn" disabled={index === 0} onClick={() => move(index - 1)}>Towards body</button>
          <button type="button" className="btn" disabled={index === count - 1} onClick={() => move(index + 1)}>Towards end</button>
          <button type="button" className="btn btn-quiet" disabled={count === 1} onClick={() => act('remove_pallu_section', { id: section.id })}>Remove</button>
        </div>
      </Group>
    </div>
  )
}

export function PalluPanel({ design, act, onDraw, band, onBand }: PanelProps & { onDraw: Draw; band: string; onBand: (id: string) => void }) {
  const p = design.pallu
  const corner = (corner: string) => act('set_pallu', { corner })
  const index = Math.max(0, p.sections.findIndex((s) => s.id === band))
  const section = p.sections[index]
  return (
    <>
      <Colour label="Pallu colour" value={p.ground} onChange={(ground, key) => act('set_pallu', { ground }, key)} />
      <Range label="Pallu length" value={p.lengthCm} min={30} max={120} step={5} onChange={(lengthCm) => act('set_pallu', { lengthCm }, 'plen')} />
      <Group label="Bands" hint="Tap one to change it">
        <Bands design={design} selected={section.id} onSelect={onBand} />
        <button type="button" className="btn" disabled={p.sections.length >= 12} onClick={() => act('add_pallu_section', { kind: 'stripes', heightCm: 8, position: index + 1 })}>
          Add a band after this one
        </button>
      </Group>
      <Band design={design} act={act} section={section} index={index} onDraw={onDraw} />
      <Fine label="Corner motif">
        <MotifPicker
          design={design} value={p.corner} usual={craftOf(design.craft).motifs} ground={p.ground} ink={design.border.bottom.thread}
          accent={design.border.bottom.accent} none="No corner motif" onChange={corner} onDraw={() => onDraw(corner)}
        />
        <Range label="Corner size" value={p.cornerSizeCm} min={5} max={30} onChange={(cornerSizeCm) => act('set_pallu', { cornerSizeCm }, 'csize')} />
      </Fine>
    </>
  )
}
