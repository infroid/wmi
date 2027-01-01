/** Versions kept on this device: open, delete and compare up to three. */
import { useEffect, useRef, useState } from 'react'
import { hintsFor } from '../core/crafts'
import type { Design } from '../core/design'
import { blankDesign, freshId } from '../core/parse'
import { specRows } from '../core/spec'
import { renderCloth } from '../render/cloth'
import { Dialog } from './Dialog'
import type { Saved } from './storage'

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

export function Designs({ saved, current, onKeep, onOpen, onForget, onClose }: {
  saved: Saved[]
  current: Design
  onKeep: (design: Design) => void
  onOpen: (design: Design) => void
  onForget: (id: string) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<string[]>([])
  const compared = saved.filter((s) => chosen.includes(s.design.id)).map((s) => s.design)
  const pick = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-3)))
  return (
    <Dialog title="Your designs" wide onClose={onClose}>
      <div className="st-row">
        <button type="button" className="btn btn-primary" onClick={() => onKeep(current)}>Save “{current.name}”</button>
        <button type="button" className="btn" onClick={() => onKeep({ ...current, id: freshId(), name: `${current.name} (copy)`.slice(0, 60) })}>Save as a new version</button>
        <button type="button" className="btn" onClick={() => onOpen(blankDesign())}>Start a new saree</button>
      </div>
      {!saved.length && <p className="st-note">Nothing saved yet. Your work in progress is kept automatically; save a version to compare ideas.</p>}
      <ul className="st-saved">
        {saved.map(({ design, savedAt }) => (
          <li key={design.id}>
            <Thumb design={design} />
            <span>
              <strong>{design.name}</strong>
              <small>{new Date(savedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
            </span>
            <label className="st-check">
              <input type="checkbox" checked={chosen.includes(design.id)} onChange={() => pick(design.id)} />
              <span>Compare</span>
            </label>
            <button type="button" className="btn" onClick={() => onOpen(design)}>Open</button>
            <button type="button" className="btn btn-quiet" onClick={() => onForget(design.id)}>Delete</button>
          </li>
        ))}
      </ul>
      {compared.length > 1 && <Compare designs={compared} />}
    </Dialog>
  )
}
