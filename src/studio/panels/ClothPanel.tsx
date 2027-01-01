import { useMemo, useState } from 'react'
import { fibre } from '../../core/catalog'
import { CRAFTS, craftOf, startFrom } from '../../core/crafts'
import type { Craft } from '../../core/catalog'
import type { Design } from '../../core/design'
import { ZARI_OPTIONS } from '../../core/options'
import { Fine, Group, Range, Sample, Segmented, Select, Toggle } from '../controls'
import { regionFor } from '../pictures'
import type { PanelProps } from './types'

const KINDS = ['All', 'Handloom weave', 'Ikat', 'Tie-and-dye', 'Block print', 'Hand painting', 'Hand embroidery']

function CraftCard({ craft, design, current, onChoose }: { craft: Craft; design: Design; current: boolean; onChoose: () => void }) {
  const look = useMemo(() => startFrom(craft.id, design), [craft.id, design.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const region = useMemo(() => regionFor(look, 'border'), [look])
  return (
    <button type="button" className="st-craft" aria-pressed={current} onClick={onChoose}>
      <Sample design={look} region={region} />
      <span>
        {craft.name}
        <small>{craft.place}</small>
      </span>
    </button>
  )
}

function CraftStory({ craft }: { craft: Craft }) {
  return (
    <div className="st-story">
      <p>{craft.technique}</p>
      {craft.gi && (
        <p>
          <strong>GI: {craft.gi}.</strong> The name goes on your saree only if its maker is a registered authorised user. Ask for
          that confirmation before you accept.
        </p>
      )}
      <ul>
        {craft.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
        <li>{craft.ownDrawingNote}</li>
      </ul>
      <p className="st-sources">
        Sources:{' '}
        {craft.sources.map((s, i) => (
          <a key={s.url + s.claim} href={s.url} target="_blank" rel="noreferrer">
            {i + 1}. {s.claim}
          </a>
        ))}
      </p>
    </div>
  )
}

function CraftChooser({ design, act }: PanelProps) {
  const [kind, setKind] = useState('All')
  const [offer, setOffer] = useState<string | null>(null)
  const craft = craftOf(design.craft)
  const shown = CRAFTS.filter((c) => kind === 'All' || c.kind === kind)
  const choose = (name: 'set_craft' | 'start_from', id: string) => {
    act(name, { craft: id })
    setOffer(null)
  }
  return (
    <Group label="Craft" hint="How your saree is made">
      <div className="st-chips">
        {KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>
        ))}
      </div>
      <div className="st-crafts">
        {shown.map((c) => (
          <CraftCard key={c.id} craft={c} design={design} current={c.id === craft.id} onChoose={() => setOffer(c.id)} />
        ))}
      </div>
      {offer && (
        <div className="st-offer" role="group" aria-label={`Use ${craftOf(offer).name}`}>
          <p>{craftOf(offer).name}</p>
          <button type="button" className="btn btn-primary" onClick={() => choose('start_from', offer)}>Start from its look</button>
          <button type="button" className="btn" onClick={() => choose('set_craft', offer)}>Keep my colours and motifs</button>
        </div>
      )}
      <CraftStory craft={craft} />
    </Group>
  )
}

export function ClothPanel({ design, act }: PanelProps) {
  const craft = craftOf(design.craft)
  const yarn = fibre(design.cloth.fibre)
  const yarns = craft.fibres.map((id) => ({ id, name: fibre(id)?.name ?? id }))
  const zari = craft.zari ? ZARI_OPTIONS : ZARI_OPTIONS.filter((z) => z.id === 'none')
  return (
    <>
      <CraftChooser design={design} act={act} />
      <Group label="Yarn">
        <Select label="Yarn" options={yarns} value={design.cloth.fibre} onChange={(v) => act('set_cloth', { fibre: v })} />
        {yarn && <p className="st-note">{yarn.about}</p>}
      </Group>
      <Group label="Zari">
        <Segmented label="Zari" options={zari} value={design.zari} onChange={(v) => act('set_zari', { zari: v })} />
        <p className="st-note">{ZARI_OPTIONS.find((z) => z.id === design.zari)?.about}</p>
      </Group>
      <Group label="Length">
        <Segmented
          label="Length"
          options={[{ id: 'six-yard', name: 'Six yards' }, { id: 'nine-yard', name: 'Nine yards' }]}
          value={design.cloth.length}
          onChange={(v) => act('set_cloth', { length: v })}
        />
        <Toggle label="Weave a blouse piece with it" checked={design.cloth.blousePiece} onChange={(v) => act('set_cloth', { blousePiece: v })} />
      </Group>
      <Fine>
        <Group label="Drape weight">
          <Segmented
            label="Drape weight"
            options={[{ id: 'light', name: 'Light' }, { id: 'medium', name: 'Medium' }, { id: 'heavy', name: 'Rich' }]}
            value={design.cloth.weight}
            onChange={(v) => act('set_cloth', { weight: v })}
          />
        </Group>
        <Range label="Width" value={design.cloth.widthCm} min={100} max={125} onChange={(v) => act('set_cloth', { widthCm: v }, 'width')} />
      </Fine>
    </>
  )
}
