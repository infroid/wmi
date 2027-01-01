import { useEffect, useMemo, useRef, useState } from 'react'
import { fibre } from '../../core/catalog'
import { CRAFTS, craftOf, startFrom } from '../../core/crafts'
import type { Craft } from '../../core/catalog'
import type { Design } from '../../core/design'
import { ZARI_OPTIONS } from '../../core/options'
import { Fine, Group, Range, Sample, Segmented, Select, Toggle } from '../controls'
import { regionFor } from '../pictures'
import type { PanelProps } from './types'

const KINDS = ['All', 'Handloom weave', 'Ikat', 'Tie-and-dye', 'Block print', 'Hand painting', 'Hand embroidery']

function CraftCard({ craft, design, current, offered, onChoose }: {
  craft: Craft; design: Design; current: boolean; offered: boolean; onChoose: () => void
}) {
  const look = useMemo(() => startFrom(craft.id, design), [craft.id, design.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const region = useMemo(() => regionFor(look, 'border'), [look])
  return (
    <button type="button" className={`st-craft${offered ? ' is-offered' : ''}`} aria-pressed={current} onClick={onChoose}>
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
          <strong>GI: {craft.gi}.</strong> The name goes on your saree only if its maker is a registered authorised user.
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

/** The two ways to take a craft up. On a phone they start below the screen, so they are brought into view. */
function Offer({ id, onChoose }: { id: string; onChoose: (name: 'set_craft' | 'start_from') => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
    ref.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [id])
  return (
    <div ref={ref} className="st-offer" role="group" aria-label={`Use ${craftOf(id).name}`}>
      <p>{craftOf(id).name}</p>
      <button type="button" className="btn btn-primary" onClick={() => onChoose('start_from')}>Start from its look</button>
      <button type="button" className="btn" onClick={() => onChoose('set_craft')}>Keep my colours and motifs</button>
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
          <CraftCard key={c.id} craft={c} design={design} current={c.id === craft.id} offered={c.id === offer} onChoose={() => setOffer(c.id)} />
        ))}
      </div>
      {offer && <Offer id={offer} onChoose={(name) => choose(name, offer)} />}
      <CraftStory craft={craft} />
    </Group>
  )
}

export function ClothPanel({ design, act }: PanelProps) {
  const craft = craftOf(design.craft)
  const yarn = fibre(design.cloth.fibre)
  const yarns = craft.fibres.map((id) => ({ id, name: fibre(id)?.name ?? id }))
  const zari = ZARI_OPTIONS.filter((z) => (z.id === 'none' ? !craft.zariRequired : craft.zari))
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
