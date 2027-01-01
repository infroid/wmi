/** The small set of controls every panel is built from. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { colourName, DYES, isZari, toHex, type Family, type Hex } from '../core/colour'
import type { Design, MotifRef } from '../core/design'
import { CUSTOM_INKS, MOTIFS, type Ink } from '../core/motifs'
import { renderCloth } from '../render/cloth'
import { hintsFor } from '../core/crafts'
import type { Rect } from '../core/layout'

export function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="st-group" role="group" aria-labelledby={id}>
      <p className="st-label" id={id}>
        {label}
        {hint && <span>{hint}</span>}
      </p>
      {children}
    </div>
  )
}

export function Fine({ children, label = 'Fine detail' }: { children: ReactNode; label?: string }) {
  return (
    <details className="st-fine">
      <summary>{label}</summary>
      <div>{children}</div>
    </details>
  )
}

export type Choice = { id: string; name: string; about?: string }

export function Segmented({ label, options, value, onChange }: { label: string; options: readonly Choice[]; value: string; onChange: (id: string) => void }) {
  const name = useId()
  return (
    <div className="st-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.id} title={o.about}>
          <input type="radio" name={name} checked={o.id === value} onChange={() => onChange(o.id)} />
          <span>{o.name}</span>
        </label>
      ))}
    </div>
  )
}

export function Select({ label, options, value, onChange }: { label: string; options: readonly Choice[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="st-select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </select>
    </label>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="st-toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function Range({ label, value, reading = value, min, max, step = 1, unit = 'cm', onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (next: number) => void
  /** What is shown, where the cloth draws something other than the slider's own value. */
  reading?: number
}) {
  const shown = `${Number(reading.toFixed(1))} ${unit}`
  return (
    // Not an <output>: a label names its first labelable child, and that has to be the slider.
    <label className="st-range">
      <span>
        {label}
        <span className="st-reading">{shown}</span>
      </span>
      <input
        type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

const FAMILIES: Family[] = ['Zari', 'Reds', 'Pinks', 'Yellows', 'Greens', 'Blues', 'Purples', 'Neutrals', 'Earths']

/** `mergeKey` comes with a colour from the native picker, which sends one for every step of a drag. */
type Pick = (hex: Hex, mergeKey?: string) => void

function ShadeCard({ value, allowed, mergeKey, onPick }: { value: Hex; allowed?: string[]; mergeKey: string; onPick: Pick }) {
  const [typed, setTyped] = useState('')
  const dyes = allowed ? DYES.filter((d) => allowed.includes(d.hex.toUpperCase())) : DYES
  const custom = toHex(typed)
  return (
    <div className="st-shades">
      {allowed && <p className="st-note">This craft keeps its ground to these shades.</p>}
      {FAMILIES.filter((f) => dyes.some((d) => d.family === f)).map((family) => (
        <div key={family} className="st-family">
          <span>{family}</span>
          <div>
            {dyes.filter((d) => d.family === family).map((d) => (
              <button
                key={d.id}
                type="button"
                className={`st-shade${family === 'Zari' ? ' is-zari' : ''}`}
                style={{ backgroundColor: d.hex }}
                aria-label={d.name}
                aria-pressed={d.hex.toUpperCase() === value.toUpperCase()}
                title={d.name}
                onClick={() => onPick(d.hex.toUpperCase())}
              />
            ))}
          </div>
        </div>
      ))}
      {!allowed && (
        <form
          className="st-match"
          onSubmit={(e) => {
            e.preventDefault()
            if (custom) onPick(custom)
          }}
        >
          <input
            type="color" aria-label="Mix a colour to match" value={value.toLowerCase()}
            onChange={(e) => onPick(e.target.value.toUpperCase(), mergeKey)}
          />
          <input type="text" aria-label="Colour code to match" placeholder="#6B1E33" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" className="btn" disabled={!custom}>Ask for this shade</button>
        </form>
      )}
    </div>
  )
}

/** A colour row that opens the dye shade card in place. */
export function Colour({ label, value, allowed, onChange }: { label: string; value: Hex; allowed?: string[]; onChange: Pick }) {
  const [open, setOpen] = useState(false)
  const mergeKey = `colour${useId()}`
  const name = colourName(value)
  return (
    <div className="st-colour">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i className={isZari(value) ? 'is-zari' : ''} style={{ backgroundColor: value }} />
        <span>
          {label}
          <small>{name}</small>
        </span>
        <b aria-hidden="true">{open ? '−' : '+'}</b>
      </button>
      {open && <ShadeCard value={value} allowed={allowed} mergeKey={mergeKey} onPick={onChange} />}
    </div>
  )
}

/* ---------- pictures as choices ---------- */

/** Keeps the chosen tile in sight inside its own scrolling grid, without moving anything else. */
function useShowChosen(value: string) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const grid = list.current
    const tile = grid?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!grid || !tile) return
    const outOfSight = tile.offsetTop < grid.scrollTop || tile.offsetTop + tile.offsetHeight > grid.scrollTop + grid.clientHeight
    if (outOfSight) grid.scrollTop = tile.offsetTop
  }, [value])
  return list
}

function MotifMark({ design, id, colours }: { design: Design; id: string; colours: Record<Ink | 'zari', string> }) {
  const library = MOTIFS.find((m) => m.id === id)
  if (library) {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {library.layers.map((layer, i) => (
          <path key={i} d={layer.d} fill={colours[layer.ink]} fillRule="evenodd" />
        ))}
      </svg>
    )
  }
  const custom = design.motifs.find((m) => `custom:${m.id}` === id)
  if (!custom) return null
  return (
    <svg viewBox={`0 0 ${custom.rows[0].length} ${custom.rows.length}`} aria-hidden="true" shapeRendering="crispEdges">
      {custom.rows.flatMap((row, y) =>
        [...row].map((cell, x) => {
          const ink = CUSTOM_INKS[cell]
          return ink ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={colours[ink]} /> : null
        }),
      )}
    </svg>
  )
}

export function MotifPicker({ design, value, usual, ground, ink, accent, none, onChange, onDraw }: {
  design: Design
  value: MotifRef
  usual: string[]
  ground: Hex
  ink: Hex
  accent: Hex
  none?: string
  onChange: (id: string) => void
  onDraw?: () => void
}) {
  const own = design.motifs.map((m) => ({ id: `custom:${m.id}`, name: m.name }))
  const ordered = [...MOTIFS].sort((a, b) => Number(usual.includes(b.id)) - Number(usual.includes(a.id)))
  const colours = { motif: ink, accent, ground, zari: '#D2A862' }
  const list = useShowChosen(value)
  return (
    <div className="st-tiles st-motifs" ref={list}>
      {none && (
        <button type="button" aria-pressed={value === 'none'} onClick={() => onChange('none')}>
          <i style={{ backgroundColor: ground }} />
          <span>{none}</span>
        </button>
      )}
      {[...own, ...ordered].map((m) => (
        <button key={m.id} type="button" aria-pressed={value === m.id} onClick={() => onChange(m.id)}>
          <i style={{ backgroundColor: ground }}>
            <MotifMark design={design} id={m.id} colours={colours} />
          </i>
          <span>{m.name}</span>
        </button>
      ))}
      {onDraw && (
        <button type="button" className="st-draw" onClick={onDraw}>
          <i aria-hidden="true">✎</i>
          <span>Draw your own</span>
        </button>
      )}
    </div>
  )
}

/** A painted sample of the saree as it would be with one choice changed. */
export function Sample({ design, region }: { design: Design; region: Rect }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const canvas = renderCloth(design, hintsFor(design), 132 / region.w, 'colour', region)
    ref.current?.replaceChildren(canvas)
  }, [design, region])
  return <span className="st-sample" ref={ref} aria-hidden="true" />
}

export function SampleTiles({ options, value, sample, onChange }: {
  options: readonly Choice[]; value: string; sample: (id: string) => { design: Design; region: Rect }; onChange: (id: string) => void
}) {
  return (
    <div className="st-tiles st-samples">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} title={o.about}>
          <Sample {...sample(o.id)} />
          <span>{o.name}</span>
        </button>
      ))}
    </div>
  )
}
