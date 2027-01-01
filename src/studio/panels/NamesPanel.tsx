import { useRef, useState } from 'react'
import { craftOf } from '../../core/crafts'
import type { TextMark } from '../../core/design'
import { longLettering } from '../checks'
import { Colour, Group, Range, Segmented, Select } from '../controls'
import type { PanelProps } from './types'

const PLACES = [
  { id: 'pallu-end', name: 'Pallu end' }, { id: 'pallu-corner', name: 'Pallu corner' }, { id: 'inner-end', name: 'Inner end (hidden in the tuck)' },
  { id: 'blouse-back', name: 'Blouse back' }, { id: 'blouse-sleeve', name: 'Blouse sleeve' },
]

function Mark({ design, act, mark }: PanelProps & { mark: TextMark }) {
  const set = (patch: Record<string, unknown>, key?: string) => act('update_text', { id: mark.id, ...patch }, key)
  const own = craftOf(design.craft).ownDrawing
  const techniques = [{ id: 'embroidered', name: 'Embroidered' }, ...(own === 'woven' ? [{ id: 'woven', name: 'Woven' }] : []), ...(own === 'painted' ? [{ id: 'painted', name: 'Painted' }] : [])]
  const long = longLettering(design).find((i) => i.id === `long-${mark.id}`)
  return (
    <Group label={`"${mark.text}"`}>
      <Select label="Where" options={PLACES} value={mark.placement} onChange={(placement) => set({ placement })} />
      <Segmented label="Technique" options={techniques} value={mark.technique} onChange={(technique) => set({ technique })} />
      <Range label="Letter height" value={mark.heightCm} min={0.8} max={15} step={0.2} onChange={(heightCm) => set({ heightCm }, `th-${mark.id}`)} />
      {long && <p className="st-alert" role="status">{long.message}</p>}
      <Colour label="Thread" value={mark.colour} onChange={(colour, key) => set({ colour }, key)} />
      <button type="button" className="btn btn-quiet" onClick={() => act('remove_text', { id: mark.id })}>Remove</button>
    </Group>
  )
}

function AddText({ act }: Pick<PanelProps, 'act'>) {
  const [text, setText] = useState('')
  const [placement, setPlacement] = useState('pallu-end')
  const input = useRef<HTMLInputElement>(null)
  return (
    <form
      className="st-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        act('add_text', { text: text.trim(), placement })
        setText('')
        // The button is disabled once the field is empty, which would drop focus to the page.
        input.current?.focus()
      }}
    >
      <label className="st-input">
        <span>A name, date or line, in any script</span>
        <input ref={input} value={text} maxLength={40} placeholder="मीरा · 2027" onChange={(e) => setText(e.target.value)} />
      </label>
      <Select label="Where" options={PLACES} value={placement} onChange={setPlacement} />
      <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Add to the saree</button>
    </form>
  )
}

export function NamesPanel({ design, act, onDraw }: PanelProps & { onDraw: (id?: string) => void }) {
  return (
    <>
      <AddText act={act} />
      {design.texts.map((mark) => (
        <Mark key={mark.id} design={design} act={act} mark={mark} />
      ))}
      <Group label="Your own motifs" hint="Drawn thread by thread">
        {design.motifs.map((m) => (
          <div className="st-row" key={m.id}>
            <span className="st-grow">{m.name}</span>
            <button type="button" className="btn" onClick={() => onDraw(m.id)}>Edit</button>
            <button type="button" className="btn btn-quiet" onClick={() => act('delete_motif', { id: m.id })}>Delete</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => onDraw()}>Draw a new motif</button>
        <p className="st-note">{craftOf(design.craft).ownDrawingNote}</p>
      </Group>
    </>
  )
}
