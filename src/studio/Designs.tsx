/** Versions kept on this device: save, open, delete and compare up to three. A commission file opens here too. */
import { useEffect, useRef, useState } from 'react'
import { hintsFor } from '../core/crafts'
import type { Design } from '../core/design'
import { blankDesign, freshId } from '../core/parse'
import { specRows } from '../core/spec'
import { renderCloth } from '../render/cloth'
import { Dialog } from './Dialog'
import { designIn } from './dossier'
import { forget, keep, loadSaved, type Saved } from './storage'

const MAX_FILE_BYTES = 20_000_000
const FAILED = 'This browser would not save the change. Save a commission file to keep your work.'

function Thumb({ design }: { design: Design }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => ref.current?.replaceChildren(renderCloth(design, hintsFor(design), 0.8)), [design])
  return <span className="st-thumb" ref={ref} aria-hidden="true" />
}

function Compare({ designs }: { designs: Design[] }) {
  const tables = designs.map((d) => new Map(specRows(d).map((r) => [r.key, r])))
  const keys = [...new Set(tables.flatMap((t) => [...t.keys()]))]
  const differing = keys.filter((k) => new Set(tables.map((t) => t.get(k)?.value)).size > 1)
  return (
    <div className="st-compare">
      <table>
        <caption>What differs</caption>
        <thead>
          <tr>
            <th scope="col">Choice</th>
            {designs.map((d) => (
              <th scope="col" key={d.id}>{d.name}<Thumb design={d} /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {differing.map((k) => (
            <tr key={k}>
              <th scope="row">{tables.map((t) => t.get(k)?.label).find(Boolean)}</th>
              {tables.map((t, i) => (
                <td key={i}>{t.get(k)?.value ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!differing.length && <p className="st-note">These versions are the same.</p>}
    </div>
  )
}

/** The stored list and the ways of changing it. What happened is said here: a toast would sit behind the dialog. */
function useSaved(current: Design, onSwitch: (design: Design) => void) {
  const [saved, setSaved] = useState(loadSaved)
  const [note, setNote] = useState('')
  // Another tab may save or delete while this list is up.
  useEffect(() => {
    const fresh = () => setSaved(loadSaved())
    window.addEventListener('storage', fresh)
    return () => window.removeEventListener('storage', fresh)
  }, [])
  const save = (design: Design) => {
    const result = keep(design)
    setSaved(loadSaved())
    if (result === 'full') return setNote('Your list of saved designs is full. Delete one to save another.')
    if (result === 'failed') return setNote(FAILED)
    setNote(`Saved “${design.name}” on this device.`)
    if (design.id !== current.id) onSwitch(design)
  }
  const remove = ({ id, name }: Design) => {
    if (!window.confirm(`Delete “${name}” from this device? This cannot be undone.`)) return
    setNote(forget(id) ? '' : FAILED)
    setSaved(loadSaved())
  }
  return { saved, note, setNote, save, remove }
}

function OpenFile({ onOpen, onRefuse }: { onOpen: (design: Design) => void; onRefuse: (why: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const read = async (file: File) => {
    const text = file.size <= MAX_FILE_BYTES ? await file.text().catch(() => '') : ''
    const design = designIn(text)
    // A new id, so that saving it never writes over a newer save of the same saree.
    if (design) onOpen({ ...design, id: freshId() })
    else onRefuse('That file holds no saree design this studio can open.')
  }
  return (
    <>
      <button type="button" className="btn" onClick={() => input.current?.click()}>Open a commission file</button>
      <input
        ref={input} type="file" accept=".html,text/html" hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void read(file)
        }}
      />
    </>
  )
}

function SavedList({ saved, chosen, onPick, onOpen, onDelete }: {
  saved: Saved[]; chosen: string[]; onPick: (id: string) => void; onOpen: (design: Design) => void; onDelete: (design: Design) => void
}) {
  return (
    <ul className="st-saved">
      {saved.map(({ design, savedAt, auto }) => (
        <li key={design.id}>
          <Thumb design={design} />
          <span>
            <strong>{design.name}</strong>
            <small>{auto && 'Kept automatically, '}{new Date(savedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
          </span>
          <label className="st-check">
            <input type="checkbox" checked={chosen.includes(design.id)} onChange={() => onPick(design.id)} />
            <span>Compare</span>
          </label>
          <button type="button" className="btn" onClick={() => onOpen(design)}>Open</button>
          <button type="button" className="btn btn-quiet" onClick={() => onDelete(design)}>Delete</button>
        </li>
      ))}
    </ul>
  )
}

export function Designs({ current, onSwitch, onOpen, onClose }: {
  current: Design
  /** A saved copy of what is on screen takes its place. */
  onSwitch: (design: Design) => void
  /** A different saree takes the screen. */
  onOpen: (design: Design) => void
  onClose: () => void
}) {
  const { saved, note, setNote, save, remove } = useSaved(current, onSwitch)
  const [chosen, setChosen] = useState<string[]>([])
  const compared = saved.filter((s) => chosen.includes(s.design.id)).map((s) => s.design)
  const pick = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3)))
  return (
    <Dialog title="Your designs" wide onClose={onClose}>
      <div className="st-row">
        <button type="button" className="btn btn-primary" onClick={() => save(current)}>Save “{current.name}”</button>
        <button type="button" className="btn" onClick={() => save({ ...current, id: freshId(), name: `${current.name} (copy)`.slice(0, 60) })}>Save as a new version</button>
        <button type="button" className="btn" onClick={() => onOpen(blankDesign())}>Start a new saree</button>
        <OpenFile onOpen={onOpen} onRefuse={setNote} />
      </div>
      <p className="st-note" role="status">{note}</p>
      {!saved.length && <p className="st-note">Nothing saved yet. Your work in progress is kept automatically; save a version to compare ideas.</p>}
      <SavedList saved={saved} chosen={chosen} onPick={pick} onOpen={onOpen} onDelete={remove} />
      {compared.length > 1 && <Compare designs={compared} />}
    </Dialog>
  )
}
