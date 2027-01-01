import { Bot, FolderOpen, Lock, LockOpen, Plug, Redo2, Share2, Undo2 } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ViewTarget } from '../core/actions'
import type { Design } from '../core/design'
import type { PartId } from '../core/layout'
import { checkDesign } from '../core/rules'
import { PERSON, type Session } from '../core/session'
import { describe, PARTS, type Part } from '../core/spec'
import { desktop } from '../shared/bridge'
import { AiConnect } from './AiConnect'
import { Designs } from './Designs'
import { SETTINGS } from './find'
import { MotifAtelier } from './MotifAtelier'
import { BlousePanel } from './panels/BlousePanel'
import { BodyPanel } from './panels/BodyPanel'
import { BorderPanel } from './panels/BorderPanel'
import { ClothPanel } from './panels/ClothPanel'
import { FinishPanel } from './panels/FinishPanel'
import { FitPanel } from './panels/FitPanel'
import { NamesPanel } from './panels/NamesPanel'
import { PalluPanel } from './panels/PalluPanel'
import type { Act } from './panels/types'
import { pictureOf } from './pictures'
import { Review } from './Review'
import { Stage, type StageMode } from './Stage'
import { encodeLink, forget, keep, loadSaved, saveCurrent, type Saved } from './storage'
import { Welcome } from './Welcome'

// The Claude SDK comes with it, so it loads only when someone opens the assistant.
const Assistant = lazy(() => import('../ai/Assistant').then((m) => ({ default: m.Assistant })))

type Open = 'review' | 'atelier' | 'designs' | 'ai' | 'welcome' | null

type Toast = { text: string; undo?: boolean; at: number }

const PUBLIC_STUDIO = import.meta.env.VITE_PUBLIC_STUDIO ?? 'https://wearmyindia.com/studio.html'

const partOf = (id: PartId): Part => {
  if (id.startsWith('border')) return 'border'
  if (id.startsWith('pallu')) return 'pallu'
  if (id.startsWith('text')) return 'names'
  return id === 'blouse' ? 'blouse' : 'body'
}

function useStudio(session: Session) {
  const snapshot = useSyncExternalStore(session.history.subscribe, session.history.getSnapshot)
  const locks = useSyncExternalStore(session.subscribeLocks, session.getLocks)
  const [toast, setToast] = useState<Toast | null>(null)
  const say = useCallback((text: string, undo = false) => setToast({ text, undo, at: Date.now() }), [])
  const act: Act = useCallback(
    (name, args, mergeKey) => {
      void session.run(name, args, PERSON, mergeKey).then((reply) => {
        if (!reply.ok) say(reply.message)
        else if (name === 'set_craft') say(reply.message, true)
      })
    },
    [session, say],
  )
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!saveCurrent(snapshot.design)) say('This browser is not keeping your work. Save a commission file before you leave.')
    }, 400)
    return () => clearTimeout(timer)
  }, [snapshot.design, say])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.undo ? 12_000 : 5000)
    return () => clearTimeout(timer)
  }, [toast])
  return { snapshot, locks, toast, setToast, say, act }
}

/** Undo and redo from the keyboard, except while typing. */
function useShortcuts(act: Act) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, dialog')) return
      e.preventDefault()
      act(e.shiftKey ? 'redo' : 'undo', {})
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act])
}

/** Let AI apps connected to the desktop studio act on this design, and show what they changed. */
function useOutsideAi(session: Session, say: (text: string, undo?: boolean) => void, onChange: () => void) {
  useEffect(
    () =>
      desktop()?.onToolCall(async (call) => {
        const reply = await session.run(call.name, call.args, { kind: 'ai', name: call.client })
        if (reply.ok && (reply.changes?.length || call.name === 'show_part')) onChange()
        if (reply.ok && reply.changes?.length) {
          const more = reply.changes.length > 1 ? ` and ${reply.changes.length - 1} more` : ''
          say(`${call.client}: ${describe(reply.changes[0])}${more}`, true)
        }
        return reply
      }),
    [session, say, onChange],
  )
}

function Nav({ part, locks, design, onPart, onLock }: {
  part: Part; locks: ReadonlySet<Part>; design: Design; onPart: (p: Part) => void; onLock: (p: Part) => void
}) {
  const issues = checkDesign(design)
  const names: Partial<Record<Part, string>> = { cloth: 'Cloth', names: 'Names', finish: 'Finish', fit: 'Fit' }
  return (
    <nav className="st-nav" aria-label="Parts of the saree">
      <label className="st-find">
        <span className="sr-only">Find a setting</span>
        <input
          list="st-settings" placeholder="Find a setting"
          onChange={(e) => {
            const found = SETTINGS.find(([label]) => label === e.target.value)
            if (!found) return
            onPart(found[1])
            e.target.value = ''
            e.target.blur()
          }}
        />
        <datalist id="st-settings">
          {SETTINGS.map(([label]) => (
            <option key={label} value={label} />
          ))}
        </datalist>
      </label>
      <ul>
        {PARTS.map((p) => {
          const blocked = issues.some((i) => i.severity === 'cannot' && i.part === (p.id === 'names' ? 'pallu' : p.id))
          return (
            <li key={p.id} className={p.id === part ? 'is-current' : ''}>
              <button type="button" aria-current={p.id === part ? 'true' : undefined} onClick={() => onPart(p.id)}>
                {names[p.id] ?? p.name}
                {blocked && <b title="Something here cannot be made as drawn">!</b>}
              </button>
              <button
                type="button" className="st-lock" aria-pressed={locks.has(p.id)} onClick={() => onLock(p.id)}
                aria-label={`Lock ${p.name} against AI changes`} title={locks.has(p.id) ? 'Locked: AI cannot change this' : 'Lock against AI changes'}
              >
                {locks.has(p.id) ? <Lock size={14} /> : <LockOpen size={14} />}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function Panel({ part, design, act, band, onBand, onDraw }: {
  part: Part; design: Design; act: Act; band: string; onBand: (id: string) => void; onDraw: (id?: string) => void
}) {
  const props = { design, act }
  switch (part) {
    case 'cloth': return <ClothPanel {...props} />
    case 'body': return <BodyPanel {...props} onDraw={() => onDraw()} />
    case 'border': return <BorderPanel {...props} onDraw={() => onDraw()} />
    case 'pallu': return <PalluPanel {...props} band={band} onBand={onBand} onDraw={() => onDraw()} />
    case 'names': return <NamesPanel {...props} onDraw={onDraw} />
    case 'blouse': return <BlousePanel {...props} onDraw={() => onDraw()} />
    case 'finish': return <FinishPanel {...props} />
    case 'fit': return <FitPanel {...props} />
  }
}

function Header({ design, canUndo, canRedo, act, assistant, onAssistant, onOpen, onShare }: {
  design: Design; canUndo: boolean; canRedo: boolean; act: Act; assistant: boolean
  onAssistant: () => void; onOpen: (o: Open) => void; onShare: () => void
}) {
  const [name, setName] = useState<string | null>(null)
  const commit = () => {
    if (name?.trim()) act('set_notes', { name: name.trim() })
    setName(null)
  }
  return (
    <header className="st-header">
      <a className="st-brand" href={desktop() ? undefined : './index.html'}>
        Wear My India<small>Studio</small>
      </a>
      <input
        className="st-name" aria-label="Name of this saree" value={name ?? design.name} maxLength={60}
        onChange={(e) => setName(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <div className="st-tools">
        <button type="button" className="btn btn-quiet" disabled={!canUndo} onClick={() => act('undo', {})} aria-label="Undo"><Undo2 size={18} /></button>
        <button type="button" className="btn btn-quiet" disabled={!canRedo} onClick={() => act('redo', {})} aria-label="Redo"><Redo2 size={18} /></button>
        <button type="button" className="btn btn-quiet" onClick={() => onOpen('designs')} aria-label="Your designs"><FolderOpen size={18} /><span>Designs</span></button>
        <button type="button" className="btn btn-quiet" onClick={onShare} aria-label="Copy a link to this design"><Share2 size={18} /><span>Share</span></button>
        <button type="button" className="btn btn-quiet" onClick={() => onOpen('ai')} aria-label="Connect your own AI"><Plug size={18} /><span>Your AI</span></button>
        <button type="button" className="btn" aria-pressed={assistant} onClick={onAssistant} aria-label="Assistant"><Bot size={18} /><span>Assistant</span></button>
        <button type="button" className="btn btn-primary" onClick={() => onOpen('review')}>Review order</button>
      </div>
    </header>
  )
}

export function Studio({ session, welcome }: { session: Session; welcome: boolean }) {
  const { snapshot, locks, toast, setToast, say, act } = useStudio(session)
  const { design } = snapshot
  const [part, setPart] = useState<Part>('body')
  const [focus, setFocus] = useState<Part | 'saree'>('body')
  const [nonce, setNonce] = useState(0)
  const [mode, setMode] = useState<StageMode>('flat')
  const [assistant, setAssistant] = useState(false)
  const [assistantMet, setAssistantMet] = useState(false)
  if (assistant && !assistantMet) setAssistantMet(true)
  const [open, setOpen] = useState<Open>(welcome ? 'welcome' : null)
  const [band, setBand] = useState('s1')
  const [drawing, setDrawing] = useState<string | undefined>()
  const [saved, setSaved] = useState<Saved[]>(loadSaved)

  const go = useCallback((next: Part | 'saree') => {
    setFocus(next)
    setNonce((n) => n + 1)
    if (next === 'saree') return
    setPart(next)
    setAssistant(false)
    if (next === 'fit' || next === 'finish') setMode('drape')
    else if (next !== 'cloth' && next !== 'blouse') setMode('flat')
  }, [])

  useShortcuts(act)
  const leaveWelcome = useCallback(() => setOpen((o) => (o === 'welcome' ? null : o)), [])
  useOutsideAi(session, say, leaveWelcome)
  useEffect(
    () =>
      session.attach({
        show: (view: ViewTarget) => {
          if (view === 'review') return setOpen('review')
          if (view === 'drape') return setMode('drape')
          setMode(view === 'saree' ? 'drape' : 'flat')
          setFocus(view === 'flat' || view === 'saree' ? 'saree' : view)
          setNonce((n) => n + 1)
        },
        picture: async (view) => pictureOf(session.design, view),
      }),
    [session],
  )

  const pick = (id: PartId) => {
    if (id.startsWith('pallu-section:')) setBand(id.slice('pallu-section:'.length))
    go(partOf(id))
  }
  const draw = (id?: string) => {
    setDrawing(id)
    setOpen('atelier')
  }
  const share = async () => {
    try {
      const base = desktop() ? PUBLIC_STUDIO : `${location.origin}${location.pathname}`
      await navigator.clipboard.writeText(`${base}#d=${await encodeLink(design)}`)
      say('Link copied. It shows the design and any lettering, never your measurements or notes.')
    } catch (error) {
      console.warn('Could not make a link', error)
      say('This browser would not let us copy a link. Save a commission file instead.')
    }
  }
  const load = (next: Design) => {
    session.history.open(next)
    setOpen(null)
    go('saree')
  }
  const close = () => setOpen(null)
  return (
    <div className={`st-app${assistant ? ' has-assistant' : ''}`}>
      <Header
        design={design} canUndo={Boolean(snapshot.undo)} canRedo={Boolean(snapshot.redo)} act={act} assistant={assistant}
        onAssistant={() => setAssistant((a) => !a)} onOpen={setOpen} onShare={share}
      />
      <Nav part={part} locks={locks} design={design} onPart={go} onLock={(p) => session.toggleLock(p)} />
      <Stage design={design} part={focus} mode={mode} nonce={nonce} onMode={setMode} onPick={pick} />
      <main className="st-panel">
        {/* The assistant stays mounted so that closing it keeps the conversation. */}
        <div className="st-assistant" hidden={!assistant}>
          {assistantMet && (
            <Suspense fallback={<p className="st-note" role="status">Loading the assistant.</p>}>
              <Assistant session={session} />
            </Suspense>
          )}
        </div>
        <div className="st-editor" hidden={assistant}>
          <h1>{PARTS.find((p) => p.id === part)?.name}</h1>
          {locks.has(part) && <p className="st-note">Locked against AI changes. You can still change it.</p>}
          <Panel part={part} design={design} act={act} band={band} onBand={setBand} onDraw={draw} />
        </div>
      </main>
      <div className="st-toast" role="status" aria-live="polite">
        {toast && (
          <p key={toast.at}>
            {toast.text}
            {toast.undo && (
              <button type="button" onClick={() => { act('undo', {}); setToast(null) }}>Undo</button>
            )}
          </p>
        )}
      </div>
      {open === 'review' && <Review design={design} log={snapshot.log} onClose={close} onEdit={(p) => { close(); go(p) }} />}
      {open === 'atelier' && <MotifAtelier design={design} editing={drawing} act={act} onClose={close} />}
      {open === 'designs' && (
        <Designs
          saved={saved} current={design} onClose={close} onOpen={load}
          onKeep={(d) => { setSaved(keep(saved, d)); if (d.id !== design.id) session.history.open(d); say(`Saved “${d.name}” on this device.`) }}
          onForget={(id) => setSaved(forget(saved, id))}
        />
      )}
      {open === 'ai' && <AiConnect onClose={close} />}
      {open === 'welcome' && <Welcome base={design} onClose={close} onPick={(craft) => { act('start_from', { craft }); close() }} />}
    </div>
  )
}
