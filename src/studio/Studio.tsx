import { Bot, FolderOpen, Plug, Redo2, Share2, Undo2 } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { ViewTarget } from '../core/actions'
import type { Design } from '../core/design'
import type { Step } from '../core/history'
import type { PartId } from '../core/layout'
import { PERSON, type Session } from '../core/session'
import { describe, differences, PARTS, type Part } from '../core/spec'
import { desktop } from '../shared/bridge'
import { AiConnect } from './AiConnect'
import { Designs } from './Designs'
import { reveal, type Setting } from './find'
import { MotifAtelier } from './MotifAtelier'
import { Nav } from './Nav'
import { BlousePanel } from './panels/BlousePanel'
import { BodyPanel } from './panels/BodyPanel'
import { BorderPanel } from './panels/BorderPanel'
import { ClothPanel } from './panels/ClothPanel'
import { FinishPanel } from './panels/FinishPanel'
import { FitPanel } from './panels/FitPanel'
import { NamesPanel } from './panels/NamesPanel'
import { PalluPanel } from './panels/PalluPanel'
import type { Act, Draw } from './panels/types'
import { forAssistant, pictureOf } from './pictures'
import { Review, type Order } from './Review'
import { Stage, type StageMode } from './Stage'
import { encodeLink, loadCurrent, saveCurrent, setAside } from './storage'
import { Welcome } from './Welcome'

// The Claude SDK comes with it, so it loads only when someone opens the assistant.
const Assistant = lazy(() => import('../ai/Assistant').then((m) => ({ default: m.Assistant })))

type Open = 'review' | 'atelier' | 'designs' | 'ai' | 'welcome' | null

/** `step` is what the toast's Undo would take back: it is offered only while that is still the latest. */
type Toast = { text: string; step?: Step; at: number }

type Say = (text: string, step?: Step | null) => void

/** What the motif graph was opened for: a motif to redraw, or the place that wants a new one. */
type Drawing = { id?: string; use?: (motif: string) => void }

const PUBLIC_STUDIO = import.meta.env.VITE_PUBLIC_STUDIO ?? 'https://wearmyindia.com/studio.html'

const NO_ORDER: Order = { contact: { name: '', reach: '', city: '' }, sent: null }

const partOf = (id: PartId): Part => {
  if (id.startsWith('border')) return 'border'
  if (id.startsWith('pallu')) return 'pallu'
  if (id.startsWith('text')) return 'names'
  return id === 'blouse' ? 'blouse' : 'body'
}

/** Keeps the work in progress: shortly after each change, and at once if the page is on its way out. */
function useAutosave(design: Design, say: Say) {
  useEffect(() => {
    let written = false
    const write = () => {
      if (!written && !saveCurrent(design)) say('This browser is not keeping your work. Save a commission file before you leave.')
      written = true
    }
    const leave = () => {
      write()
      // Another tab has stored its own saree since: keep this one too.
      const stored = loadCurrent()
      if (stored && JSON.stringify(stored) !== JSON.stringify(design)) setAside(design)
    }
    const timer = setTimeout(write, 400)
    window.addEventListener('pagehide', leave)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', leave)
    }
  }, [design, say])
}

function useStudio(session: Session, notice: string | undefined) {
  const snapshot = useSyncExternalStore(session.history.subscribe, session.history.getSnapshot)
  const locks = useSyncExternalStore(session.subscribeLocks, session.getLocks)
  const [toast, setToast] = useState<Toast | null>(notice ? { text: notice, at: 0 } : null)
  const say: Say = useCallback((text, step) => setToast({ text, step: step ?? undefined, at: Date.now() }), [])
  const act: Act = useCallback(
    async (name, args, mergeKey) => {
      const reply = await session.run(name, args, PERSON, mergeKey)
      if (!reply.ok) say(reply.message)
      else if (name === 'set_craft') say(reply.message, session.history.getSnapshot().undo)
      return reply
    },
    [session, say],
  )
  useAutosave(snapshot.design, say)
  useEffect(() => {
    if (!toast) return
    const long = toast.step !== undefined || toast.text.length > 60
    const timer = setTimeout(() => setToast(null), long ? 12_000 : 5000)
    return () => clearTimeout(timer)
  }, [toast])
  return { snapshot, locks, toast, setToast, say, act }
}

/** Undo and redo from the keyboard, except while typing or inside a dialog. */
function useShortcuts(act: Act) {
  useEffect(() => {
    const typing = 'textarea, dialog, input:not([type=radio], [type=checkbox], [type=range], [type=color])'
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      if (e.target instanceof HTMLElement && e.target.closest(typing)) return
      e.preventDefault()
      act(e.shiftKey ? 'redo' : 'undo', {})
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act])
}

/** Which dialog is up. An AI call reads it through `current`, which is right before the screen has redrawn. */
function useOpen(first: Open) {
  const [open, setState] = useState(first)
  const latest = useRef(first)
  const setOpen = useCallback((next: Open) => {
    latest.current = next
    setState(next)
  }, [])
  const current = useCallback(() => latest.current, [])
  return { open, setOpen, current }
}

/** What is on screen: the part being edited, where the views look, and flat or draped. */
function useScreen() {
  const [part, setPart] = useState<Part>('body')
  const [focus, setFocus] = useState<Part | 'saree'>('body')
  const [nonce, setNonce] = useState(0)
  const [chosen, setMode] = useState<StageMode | null>(null)
  const [assistant, setAssistant] = useState(false)
  // Until a view is chosen, fit and finishing are shown draped and the rest flat; a choice is then kept.
  const mode: StageMode = chosen ?? (focus === 'fit' || focus === 'finish' ? 'drape' : 'flat')
  const aim = useCallback((next: Part | 'saree') => {
    setFocus(next)
    setNonce((n) => n + 1)
  }, [])
  const go = useCallback((next: Part | 'saree') => {
    aim(next)
    if (next === 'saree') return
    setPart(next)
    setAssistant(false)
  }, [aim])
  const show = useCallback((view: Exclude<ViewTarget, 'review'>) => {
    setMode(view === 'drape' || view === 'saree' ? 'drape' : 'flat')
    if (view !== 'drape') aim(view === 'flat' ? 'saree' : view)
  }, [aim])
  return { part, focus, nonce, mode, setMode, assistant, setAssistant, go, show }
}

/** Let AI apps connected to the desktop studio act on this design, and show what they changed. */
function useOutsideAi(session: Session, say: Say, onChange: () => void) {
  useEffect(
    () =>
      desktop()?.onToolCall(async (call) => {
        const before = session.design
        const reply = await session.run(call.name, call.args, { kind: 'ai', name: call.client })
        if (reply.ok && (reply.changes?.length || call.name === 'show_part')) onChange()
        if (reply.ok && reply.changes?.length) {
          // The reply is worded for the AI, which is not shown measurements; the person is.
          const [first = reply.changes[0]] = differences(before, session.design)
          const more = reply.changes.length > 1 ? ` and ${reply.changes.length - 1} more` : ''
          // After an AI's own undo, the latest step is not the change being announced.
          say(`${call.client}: ${describe(first)}${more}`, call.name === 'undo' ? null : session.history.getSnapshot().undo)
        }
        return reply
      }),
    [session, say, onChange],
  )
}

/** What the screen does for an action: show a view, take a picture, and say when the person is busy. */
function useHost(session: Session, dialog: ReturnType<typeof useOpen>, show: ReturnType<typeof useScreen>['show']) {
  const { setOpen, current } = dialog
  useEffect(
    () =>
      session.attach({
        show: (view: ViewTarget) => (view === 'review' ? setOpen('review') : show(view)),
        picture: async (view) => forAssistant(await pictureOf(session.design, view)),
        busy: () => (current() === 'review' ? 'reviewing' : current() === 'atelier' ? 'drawing' : null),
      }),
    [session, setOpen, current, show],
  )
}

async function copyLink(design: Design, say: Say): Promise<void> {
  try {
    const base = desktop() ? PUBLIC_STUDIO : `${location.origin}${location.pathname}`
    await navigator.clipboard.writeText(`${base}#d=${await encodeLink(design)}`)
    say('Link copied. It shows the design and any lettering, never your measurements, occasion or notes.')
  } catch (error) {
    console.warn('Could not make a link', error)
    say('This browser would not let us copy a link. Save a commission file instead.')
  }
}

function Panel({ part, design, act, band, onBand, onDraw, onFit }: {
  part: Part; design: Design; act: Act; band: string; onBand: (id: string) => void; onDraw: (drawing: Drawing) => void; onFit: () => void
}) {
  const props = { design, act }
  const pick: Draw = (use) => onDraw({ use })
  switch (part) {
    case 'cloth': return <ClothPanel {...props} />
    case 'body': return <BodyPanel {...props} onDraw={pick} />
    case 'border': return <BorderPanel {...props} onDraw={pick} />
    case 'pallu': return <PalluPanel {...props} band={band} onBand={onBand} onDraw={pick} />
    case 'names': return <NamesPanel {...props} onDraw={(id) => onDraw({ id })} />
    case 'blouse': return <BlousePanel {...props} onDraw={pick} onFit={onFit} />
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

/** The assistant and the editor share the right-hand panel. The editor starts at its top for each part. */
function SidePanel({ session, assistant, part, locked, finding, landing, say, children }: {
  session: Session; assistant: boolean; part: Part; locked: boolean; say: Say; children: ReactNode
  /** A setting to go to, from "Find a setting". */
  finding: Setting | null
  /** Bumped to take focus here, when the control that had it has gone, as after "Edit" in the review. */
  landing: number
}) {
  const editor = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [met, setMet] = useState(false)
  if (assistant && !met) setMet(true)
  useEffect(() => {
    if (editor.current) editor.current.scrollTop = 0
  }, [part])
  useEffect(() => {
    if (!finding || !editor.current || reveal(editor.current, finding.at) || !finding.needs) return
    reveal(editor.current, finding.needs.at)
    say(finding.needs.say)
  }, [finding, say])
  useEffect(() => {
    if (landing) heading.current?.focus()
  }, [landing])
  return (
    <main className="st-panel">
      {/* The assistant stays mounted so that closing it keeps the conversation. */}
      <div className="st-assistant" hidden={!assistant}>
        {met && (
          <Suspense fallback={<p className="st-note" role="status">Loading the assistant.</p>}>
            <Assistant session={session} />
          </Suspense>
        )}
      </div>
      <div className="st-editor" hidden={assistant} ref={editor}>
        <h1 ref={heading} tabIndex={-1}>{PARTS.find((p) => p.id === part)?.name}</h1>
        {locked && <p className="st-note">Locked against AI changes. You can still change it.</p>}
        {children}
      </div>
    </main>
  )
}

export function Studio({ session, welcome, notice }: { session: Session; welcome: boolean; notice?: string }) {
  const { snapshot, locks, toast, setToast, say, act } = useStudio(session, welcome ? undefined : notice)
  const { design } = snapshot
  const screen = useScreen()
  const { part, go, setAssistant } = screen
  const dialog = useOpen(welcome ? 'welcome' : null)
  const { open, setOpen, current } = dialog
  const [finding, setFinding] = useState<Setting | null>(null)
  const [landing, setLanding] = useState(0)
  const [band, setBand] = useState('s1')
  const [drawing, setDrawing] = useState<Drawing>({})
  const [order, setOrder] = useState(NO_ORDER)

  useShortcuts(act)
  const leaveWelcome = useCallback(() => {
    if (current() === 'welcome') setOpen(null)
  }, [current, setOpen])
  useOutsideAi(session, say, leaveWelcome)
  useHost(session, dialog, screen.show)

  const close = () => setOpen(null)
  const toPanel = () => setLanding((n) => n + 1)
  const pick = (id: PartId) => {
    if (id.startsWith('pallu-section:')) setBand(id.slice('pallu-section:'.length))
    go(partOf(id))
  }
  const draw = (next: Drawing) => {
    setDrawing(next)
    setOpen('atelier')
  }
  const drawn = (id: string, name: string) => {
    drawing.use?.(`custom:${id}`)
    say(drawing.use ? `Saved “${name}” and used it here.` : `Saved “${name}”. Choose it wherever a motif is picked.`)
  }
  /** Another saree takes the screen, and the one leaving it is kept first. */
  const load = (next: Design) => {
    const before = setAside(design)
    if (before === 'failed' && !window.confirm('This browser could not keep the saree on screen, so it will be lost. Replace it?')) return
    session.history.open(next)
    close()
    go('saree')
    toPanel()
    if (before === 'aside') say('Your previous saree is kept in Designs.')
  }
  const edit = (next: Part) => {
    close()
    go(next)
    toPanel()
  }
  return (
    <div className={`st-app${screen.assistant ? ' has-assistant' : ''}`}>
      <Header
        design={design} canUndo={Boolean(snapshot.undo)} canRedo={Boolean(snapshot.redo)} act={act} assistant={screen.assistant}
        onAssistant={() => setAssistant((a) => !a)} onOpen={setOpen} onShare={() => void copyLink(design, say)}
      />
      <Nav
        part={part} locks={locks} design={design} onPart={go} onLock={(p) => session.toggleLock(p)} onMiss={say}
        onFind={(setting) => { go(setting.part); setFinding({ ...setting }) }}
      />
      <Stage design={design} part={screen.focus} mode={screen.mode} nonce={screen.nonce} onMode={screen.setMode} onPick={pick} />
      <SidePanel
        session={session} assistant={screen.assistant} part={part} locked={locks.has(part)} finding={finding} landing={landing} say={say}
      >
        <Panel part={part} design={design} act={act} band={band} onBand={setBand} onDraw={draw} onFit={() => edit('fit')} />
      </SidePanel>
      <div className="st-toast" role="status" aria-live="polite">
        {toast && (
          <p key={toast.at}>
            {toast.text}
            {toast.step && toast.step === snapshot.undo && (
              <button type="button" onClick={() => { act('undo', {}); setToast(null) }}>Undo</button>
            )}
          </p>
        )}
      </div>
      {open === 'review' && <Review design={design} log={snapshot.log} act={act} order={order} setOrder={setOrder} onClose={close} onEdit={edit} />}
      {open === 'atelier' && <MotifAtelier design={design} editing={drawing.id} act={act} onSaved={drawn} onClose={close} />}
      {open === 'designs' && <Designs current={design} onClose={close} onOpen={load} onSwitch={(copy) => session.history.open(copy)} />}
      {open === 'ai' && <AiConnect onClose={close} />}
      {open === 'welcome' && (
        <Welcome base={design} notice={notice} onClose={close} onPick={(craft) => { act('start_from', { craft }); close(); toPanel() }} />
      )}
    </div>
  )
}
