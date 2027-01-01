/** What the person looks at: the flat cloth or the draped form, with the whole saree as a map beneath. */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { hintsFor } from '../core/crafts'
import type { Design } from '../core/design'
import { layoutOf, partAt, type PartId } from '../core/layout'
import type { Part } from '../core/spec'
import { renderCloth } from '../render/cloth'
import type { Drape, DrapeFocus } from '../render/drape'
import { FlatView } from './FlatView'
import { regionFor } from './pictures'

export type StageMode = 'flat' | 'drape'

const FOCUS: Partial<Record<Part | 'saree', DrapeFocus>> = { body: 'body', border: 'border', pallu: 'pallu', blouse: 'blouse' }

const NO_3D = 'This device cannot show the 3D view. The flat cloth shows every detail.'

/** The 3D view, fetched the first time it is asked for. */
function useDrape(holder: RefObject<HTMLDivElement | null>) {
  const drape = useRef<Drape | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'none'>('loading')
  useEffect(() => {
    let gone = false
    import('../render/drape')
      .then(({ createDrape }) => {
        if (gone || !holder.current) return
        drape.current = createDrape(holder.current, { reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches })
        setState('ready')
      })
      .catch((error) => {
        console.warn('3D view unavailable', error)
        if (!gone) setState('none')
      })
    return () => {
      gone = true
      drape.current?.dispose()
      drape.current = null
      setState('loading')
    }
  }, [holder])
  return { drape, state }
}

function DrapeStage({ design, part, nonce }: { design: Design; part: Part | 'saree'; nonce: number }) {
  const holder = useRef<HTMLDivElement>(null)
  const { drape, state } = useDrape(holder)
  useEffect(() => {
    if (state === 'ready') drape.current?.update(design, hintsFor(design))
  }, [design, state, drape])
  useEffect(() => {
    if (state === 'ready') drape.current?.focus(FOCUS[part] ?? 'saree')
  }, [part, nonce, state, drape])
  return (
    <div className="st-drape">
      <div ref={holder} className="st-drape-canvas" />
      {state !== 'ready' && <p className="st-drape-note" role="status">{state === 'none' ? NO_3D : 'Loading the 3D view.'}</p>}
      {state === 'ready' && (
        <div className="st-zoom">
          <button type="button" onClick={() => drape.current?.turn(-Math.PI / 4)}>Turn left</button>
          <button type="button" onClick={() => drape.current?.focus('saree')}>Front</button>
          <button type="button" onClick={() => drape.current?.turn(Math.PI / 4)}>Turn right</button>
        </div>
      )}
    </div>
  )
}

/** The whole saree, end to end: where you are, and one tap to anywhere. */
function Strip({ design, part, onPick }: { design: Design; part: Part | 'saree'; onPick: (p: PartId) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const layout = layoutOf(design)
  useEffect(() => {
    const timer = setTimeout(() => ref.current?.replaceChildren(renderCloth(design, hintsFor(design), 2.4)), 60)
    return () => clearTimeout(timer)
  }, [design])
  const mark = part === 'saree' || part === 'fit' || part === 'cloth' || part === 'finish' ? null : regionFor(design, part)
  const percent = (v: number, of: number) => `${(v / of) * 100}%`
  return (
    <button
      type="button" className="st-strip" aria-label="The whole saree. Choose a place on it to edit."
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        const keyboard = e.detail === 0
        const x = keyboard ? layout.length / 2 : ((e.clientX - box.left) / box.width) * layout.length
        const y = keyboard ? layout.width / 2 : ((e.clientY - box.top) / box.height) * layout.width
        const picked = partAt(design, x, y, (10 / box.height) * layout.width)
        if (picked) onPick(picked)
      }}
    >
      <span ref={ref} />
      {mark && (
        <i style={{ left: percent(mark.x, layout.length), width: percent(mark.w, layout.length), top: percent(mark.y, layout.width), height: percent(mark.h, layout.width) }} />
      )}
    </button>
  )
}

export function Stage({ design, part, mode, nonce, onMode, onPick }: {
  design: Design
  part: Part | 'saree'
  mode: StageMode
  /** Bumped to move the camera again even when the part is unchanged. */
  nonce: number
  onMode: (m: StageMode) => void
  onPick: (p: PartId) => void
}) {
  const place = design.texts.at(-1)?.placement ?? ''
  const key = `${part}-${nonce}-${design.cloth.length}-${design.cloth.blousePiece}-${part === 'names' ? place : ''}`
  const region = useMemo(() => regionFor(design, part), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="st-stage" aria-label="Your saree">
      <div className="st-views" role="group" aria-label="View">
        <button type="button" aria-pressed={mode === 'flat'} onClick={() => onMode('flat')}>Cloth close up</button>
        <button type="button" aria-pressed={mode === 'drape'} onClick={() => onMode('drape')}>On the form</button>
      </div>
      {mode === 'flat' ? <FlatView design={design} region={region} regionKey={key} onPick={onPick} /> : <DrapeStage design={design} part={part} nonce={nonce} />}
      <Strip design={design} part={part} onPick={onPick} />
      <p className="st-study">Design study. Woven cloth will differ from the screen in colour and texture.</p>
    </section>
  )
}
