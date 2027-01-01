/** Draw a motif as a loom graph: one square is one step of the weave or one stitch group. */
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Design } from '../core/design'
import { CUSTOM_INKS, MOTIFS } from '../core/motifs'
import { desktop } from '../shared/bridge'
import { Segmented, Select, Toggle } from './controls'
import { Dialog } from './Dialog'
import { blank, resample } from './graph'
import type { Act } from './panels/types'

const SIZES = [16, 24, 32, 48]
const INKS = [
  { id: 'm', name: 'Motif' }, { id: 'a', name: 'Accent' }, { id: 'z', name: 'Zari' }, { id: '.', name: 'Erase' },
]
const CELL = 12
const MOST = 8 // own motifs on one saree

/** Turn a library motif into a graph to start from. */
function traced(id: string, size: number): string[] {
  const motif = MOTIFS.find((m) => m.id === id)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!motif || !ctx) return blank(size)
  const rows = blank(size).map((r) => [...r])
  for (const layer of motif.layers) {
    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.scale(size / 100, size / 100)
    ctx.fill(new Path2D(layer.d), 'evenodd')
    ctx.restore()
    const alpha = ctx.getImageData(0, 0, size, size).data
    const cell = layer.ink === 'motif' ? 'm' : layer.ink === 'accent' ? 'a' : '.'
    for (let i = 0; i < size * size; i += 1) if (alpha[i * 4 + 3] > 110) rows[Math.floor(i / size)][i % size] = cell
  }
  return rows.map((r) => r.join(''))
}

function paintGraph(canvas: HTMLCanvasElement, rows: string[], design: Design, cursor: [number, number] | null): void {
  const size = rows.length
  canvas.width = canvas.height = size * CELL
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const colours = { motif: design.body.motifColour, accent: design.body.accent, ground: design.body.warp, zari: '#D2A862' }
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      const ink = CUSTOM_INKS[cell]
      ctx.fillStyle = ink ? colours[ink] : colours.ground
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL)
    }),
  )
  ctx.fillStyle = 'rgba(251,248,241,0.22)'
  for (let i = 1; i < size; i += 1) {
    const w = i % 8 === 0 ? 2 : 1
    ctx.fillRect(i * CELL, 0, w, size * CELL)
    ctx.fillRect(0, i * CELL, size * CELL, w)
  }
  if (cursor) {
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2
    ctx.strokeRect(cursor[0] * CELL + 1, cursor[1] * CELL + 1, CELL - 2, CELL - 2)
  }
}

function useGraph(initial: string[]) {
  // `drawn` is the graph as last painted. Other sizes are read from it, so 24 to 32 and back loses nothing.
  const [drawn, setDrawn] = useState(initial)
  const [size, setSize] = useState(initial.length)
  const rows = useMemo(() => resample(drawn, size), [drawn, size])
  const [painted, setPainted] = useState(false)
  const [mirrorX, setMirrorX] = useState(true)
  const [mirrorY, setMirrorY] = useState(false)
  const paint = (x: number, y: number, ink: string) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    setPainted(true)
    setDrawn((current) => {
      const next = resample(current, size).map((r) => [...r])
      for (const py of mirrorY ? [y, size - 1 - y] : [y]) for (const px of mirrorX ? [x, size - 1 - x] : [x]) next[py][px] = ink
      return next.map((r) => r.join(''))
    })
  }
  /** Start again from another graph, which holds nothing drawn by hand yet. */
  const load = (next: string[]) => {
    setDrawn(next)
    setSize(next.length)
    setPainted(false)
  }
  return { rows, size, setSize, load, paint, painted, mirrorX, setMirrorX, mirrorY, setMirrorY }
}

/** A reload or a closed tab would take the drawing with it, so the browser asks first. */
function useHoldPage(hold: boolean) {
  useEffect(() => {
    // The desktop window has no such question to show: holding it would just stop it closing.
    if (!hold || desktop()) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [hold])
}

function Graph({ design, rows, onPaint }: { design: Design; rows: string[]; onPaint: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  useEffect(() => {
    if (ref.current) paintGraph(ref.current, rows, design, cursor)
  }, [rows, design, cursor])
  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const size = rows.length
    return [Math.floor(((e.clientX - box.left) / box.width) * size), Math.floor(((e.clientY - box.top) / box.height) * size)] as const
  }
  return (
    <canvas
      ref={ref} className="st-graph" tabIndex={0} role="application"
      aria-label="Motif graph. Arrow keys move, space paints the chosen ink."
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onPaint(...at(e))
      }}
      onPointerMove={(e) => e.buttons === 1 && onPaint(...at(e))}
      onBlur={() => setCursor(null)}
      onKeyDown={(e) => {
        const [x, y] = cursor ?? [0, 0]
        const move: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        if (e.key === ' ') onPaint(x, y)
        else if (move[e.key]) {
          const clamp = (v: number) => Math.max(0, Math.min(rows.length - 1, v))
          setCursor([clamp(x + move[e.key][0]), clamp(y + move[e.key][1])])
        } else return
        e.preventDefault()
      }}
    />
  )
}

type Graphs = ReturnType<typeof useGraph>

/** Where to start and how fine to draw. Neither throws away work by itself. */
function Source({ graph }: { graph: Graphs }) {
  const [from, setFrom] = useState('')
  const start = (id: string) => {
    if (graph.painted && !window.confirm('Replace what you have drawn?')) return
    setFrom(id)
    graph.load(id ? traced(id, graph.size) : blank(graph.size))
  }
  const resize = (size: number) => {
    // A library motif not yet drawn on is traced afresh, which is sharper than scaling it.
    if (from && !graph.painted) graph.load(traced(from, size))
    else graph.setSize(size)
  }
  const sizes = [...new Set([...SIZES, graph.size])].sort((a, b) => a - b)
  return (
    <>
      <Select
        label="Start from" value={from} onChange={start}
        options={[{ id: '', name: 'Blank graph' }, ...MOTIFS.map((m) => ({ id: m.id, name: m.name }))]}
      />
      <Select
        label="Graph size" value={String(graph.size)} options={sizes.map((s) => ({ id: String(s), name: `${s} × ${s}` }))}
        onChange={(next) => resize(Number(next))}
      />
    </>
  )
}

export function MotifAtelier({ design, editing, act, onSaved, onClose }: {
  design: Design
  editing?: string
  act: Act
  /** Told once the motif is on the saree, with its id. */
  onSaved: (id: string, name: string) => void
  onClose: () => void
}) {
  const existing = design.motifs.find((m) => m.id === editing)
  const graph = useGraph(existing?.rows ?? blank(24))
  const [name, setName] = useState(existing?.name ?? 'Our motif')
  const [ink, setInk] = useState('m')
  const [done, setDone] = useState(false)
  const [refused, setRefused] = useState('')
  useHoldPage(graph.painted && !done)
  const empty = !graph.rows.some((r) => /[maz]/.test(r))
  const full = !existing && design.motifs.length >= MOST
  const save = async () => {
    const motif = name.trim() || 'Our motif'
    const reply = await act('draw_motif', { name: motif, rows: graph.rows, ...(existing ? { id: existing.id } : {}) })
    if (!reply.ok) return setRefused(reply.message)
    const added = reply.changes?.find((c) => c.from === null && c.key.startsWith('motif-'))
    const id = existing?.id ?? added?.key.slice('motif-'.length)
    if (id) onSaved(id, motif)
    setDone(true)
  }
  const mayClose = () => !graph.painted || window.confirm('Discard this drawing? It has not been saved.')
  return (
    <Dialog title="Draw your own motif" done={done} mayClose={mayClose} onClose={onClose}>
      <div className="st-atelier">
        <Graph design={design} rows={graph.rows} onPaint={(x, y) => graph.paint(x, y, ink)} />
        <div className="st-atelier-side">
          <Segmented label="Ink" options={INKS} value={ink} onChange={setInk} />
          <Toggle label="Mirror left and right" checked={graph.mirrorX} onChange={graph.setMirrorX} />
          <Toggle label="Mirror top and bottom" checked={graph.mirrorY} onChange={graph.setMirrorY} />
          <Source graph={graph} />
          <label className="st-input">
            <span>Name</span>
            <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="button" className="btn btn-primary" disabled={empty || full} onClick={save}>Save motif</button>
          {full && <p className="st-alert">A saree keeps up to {MOST} own motifs. Delete one under Names, then draw this one.</p>}
          {refused && <p className="st-alert" role="alert">{refused}</p>}
          <p className="st-note">Whether this graph can be made is still to be checked.</p>
        </div>
      </div>
    </Dialog>
  )
}
