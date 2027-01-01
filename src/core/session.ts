/** One open design with its history and locks. Screen controls and AI clients both act through `run`. */
import { ActionError, actionNamed, type Action, type Args, type ViewTarget } from './actions'
import { ZARI_SHADES } from './colour'
import type { Design, MotifRef, TextPlacement } from './design'
import { History } from './history'
import { checkDesign, type Issue } from './rules'
import { problem } from './schema'
import { differences, isMeasurement, PARTS, type Difference, type Part } from './spec'

export type Actor = { kind: 'person' } | { kind: 'ai'; name: string }

export const PERSON: Actor = { kind: 'person' }

/** Who made a step. 'you' is kept for the person, whatever an AI client calls itself. */
const byline = (actor: Actor) => (actor.kind === 'person' ? 'you' : actor.name === 'you' ? 'an assistant' : actor.name)

/** What the screen can do for an action: turn to a part, or take a picture of one. */
export type Host = {
  show(view: ViewTarget): void
  picture(view: ViewTarget): Promise<string> // image data URL
  /** What the person is in the middle of, which an AI must not pull from under them. */
  busy?(): 'reviewing' | 'drawing' | null
}

export type Reply =
  | { ok: true; message: string; changes?: Difference[]; issues?: Issue[]; data?: unknown; image?: string }
  | { ok: false; message: string }

/* ---------- what each lock holds ---------- */

/** The graphs of the own motifs among `refs`, so that redrawing one changes every part drawn with it. */
const graphs = (d: Design, ...refs: MotifRef[]) => d.motifs.filter((m) => refs.includes(`custom:${m.id}`)).map((m) => m.rows)

const lettering = (d: Design, ...places: TextPlacement[]) => d.texts.filter((t) => places.includes(t.placement))

/** What the blouse takes from the lower border: its sleeve bands, or else the threads its motif is worked in. */
function fromLowerBorder(d: Design): unknown {
  const { bottom } = d.border
  if (d.blouse.make === 'none' && !d.cloth.blousePiece) return null
  if (d.blouse.sleeveBorder && bottom.style !== 'none') return [bottom, graphs(d, bottom.motif)]
  return d.blouse.motif === 'none' ? null : [bottom.thread, bottom.accent]
}

const SLICES: Record<Part, (d: Design) => unknown> = {
  cloth: (d) => [d.craft, d.cloth, d.zari],
  body: (d) => [d.body, graphs(d, d.body.motif), lettering(d, 'inner-end')],
  border: (d) => [d.border, graphs(d, d.border.top.motif, d.border.bottom.motif)],
  pallu: (d) => [d.pallu, graphs(d, d.pallu.corner, ...d.pallu.sections.map((s) => s.motif)), lettering(d, 'pallu-end', 'pallu-corner')],
  names: (d) => [d.texts, d.motifs],
  blouse: (d) => [d.blouse, d.cloth.blousePiece, graphs(d, d.blouse.motif), lettering(d, 'blouse-back', 'blouse-sleeve'), fromLowerBorder(d)],
  finish: (d) => d.finishing,
  fit: (d) => d.fit,
}

const ZARI_COLOUR = new RegExp(Object.keys(ZARI_SHADES).join('|'), 'i')

/** Turning zari off or on reworks whatever is in a zari shade, so it counts as a change to that part too. */
function held(d: Design, part: Part): string {
  const slice = JSON.stringify(SLICES[part](d))
  return ZARI_COLOUR.test(slice) ? `${slice}|${d.zari === 'none'}` : slice
}

export const changedParts = (before: Design, after: Design): Part[] =>
  PARTS.map((p) => p.id).filter((part) => held(before, part) !== held(after, part))

/* ---------- what an AI is shown ---------- */

// Body measurements are the person's own: an AI learns which are filled or changed, and only the values it sent itself.
const HIDDEN = '(not shown)'

const unmeasured = (design: Design): Design => ({ ...design, fit: { ...design.fit, heightCm: null, measurements: {} } })

const filled = ({ fit }: Design) => [...new Set([...(fit.heightCm === null ? [] : ['height']), ...Object.keys(fit.measurements)])]

function withoutValues(changes: Difference[], sent: Args): Difference[] {
  const own = (sent.measurements ?? {}) as Record<string, number>
  return changes.map((d) => {
    if (!isMeasurement(d.key)) return d
    const known = d.key.replace(/^m-/, '') in own
    return { ...d, from: d.from && HIDDEN, to: d.to && (known ? d.to : HIDDEN) }
  })
}

export class Session {
  readonly history: History
  private locks: ReadonlySet<Part> = new Set()
  private lockListeners = new Set<() => void>()
  private host: Host | null = null

  constructor(design: Design) {
    this.history = new History(design)
  }

  get design(): Design {
    return this.history.design
  }

  attach(host: Host): () => void {
    this.host = host
    return () => {
      if (this.host === host) this.host = null
    }
  }

  /* Locks are set by the person on screen; no action can change them. */
  getLocks = (): ReadonlySet<Part> => this.locks

  subscribeLocks = (listener: () => void): (() => void) => {
    this.lockListeners.add(listener)
    return () => this.lockListeners.delete(listener)
  }

  toggleLock(part: Part): void {
    const next = new Set(this.locks)
    if (!next.delete(part)) next.add(part)
    this.locks = next
    for (const listener of this.lockListeners) listener()
  }

  async run(name: string, args: Args, actor: Actor, mergeKey?: string): Promise<Reply> {
    const action = actionNamed(name)
    if (!action) return { ok: false, message: `There is no action "${name}".` }
    const bad = problem(args, action.input)
    if (bad) return { ok: false, message: bad }
    try {
      return await this.perform(action, args, actor, mergeKey)
    } catch (error) {
      if (error instanceof ActionError) return { ok: false, message: error.message }
      console.error(`action ${name} failed`, error)
      return { ok: false, message: `${action.title} failed unexpectedly. Nothing was changed.` }
    }
  }

  private async perform(action: Action, args: Args, actor: Actor, mergeKey?: string): Promise<Reply> {
    const wait = actor.kind === 'ai' ? this.interrupting(action) : null
    if (wait) return wait
    if (action.level === 'read') {
      const shown = actor.kind === 'ai' ? unmeasured(this.design) : this.design
      return this.read(action.name, action.read(shown, args), actor)
    }
    if (action.level === 'history') return this.step(action.name === 'undo' ? 'undo' : 'redo', actor)
    if (action.level === 'view') return this.view(action.name, args)
    const before = this.design
    const change = action.change(before, args)
    const renamed = JSON.stringify(before) !== JSON.stringify(change.design)
    if (!renamed) return { ok: true, message: change.note ?? 'Nothing changed: it is already like that.', changes: [] }
    const blocked = this.blocked(changedParts(before, change.design), actor)
    if (blocked) return blocked
    this.history.commit(change.design, change.label, byline(actor), mergeKey)
    const message = [change.label, change.note].filter(Boolean).join('. ')
    return { ok: true, message, changes: this.changesSince(before, actor, args), issues: checkDesign(change.design) }
  }

  private changesSince(before: Design, actor: Actor, sent: Args = {}): Difference[] {
    const changes = differences(before, this.design)
    return actor.kind === 'ai' ? withoutValues(changes, sent) : changes
  }

  /** Why an AI must wait: the person is checking their order, or drawing something the review would close. */
  private interrupting({ name, level }: Action): Reply | null {
    const doing = this.host?.busy?.()
    if (doing === 'reviewing' && (level === 'change' || level === 'history')) {
      return { ok: false, message: 'Nothing was changed: the person has the review open. Tell them what you would change, and that you can once they close it.' }
    }
    if (doing === 'drawing' && name === 'prepare_order') {
      return { ok: false, message: 'The review was not opened: the person is drawing a motif. Ask them to save or close the drawing, then try again.' }
    }
    return null
  }

  private read(name: string, data: unknown, actor: Actor): Reply {
    if (name !== 'get_design') return { ok: true, message: 'Choices listed.', data }
    const measured = actor.kind === 'ai' ? { measurementsFilled: filled(this.design) } : {}
    const seen = { ...(data as object), ...measured, lockedByPerson: [...this.locks] }
    return { ok: true, message: 'The current design.', data: seen, issues: checkDesign(this.design) }
  }

  private blocked(parts: Part[], actor: Actor): Reply | null {
    if (actor.kind !== 'ai') return null
    const held = parts.filter((p) => this.locks.has(p))
    if (!held.length) return null
    const names = held.map((p) => PARTS.find((x) => x.id === p)?.name ?? p).join(', ')
    const why = held.includes('blouse') && parts.includes('border') ? ' The blouse follows the lower border.' : ''
    return { ok: false, message: `The person has locked: ${names}.${why} Leave it as it is, or ask them to unlock it.` }
  }

  /** Undo and redo. An assistant may only take back or restore its own steps. */
  private step(direction: 'undo' | 'redo', actor: Actor): Reply {
    const snapshot = this.history.getSnapshot()
    const target = direction === 'undo' ? snapshot.undo : snapshot.redo
    if (!target) return { ok: false, message: `There is nothing to ${direction}.` }
    if (actor.kind === 'ai') {
      if (target.by !== byline(actor)) return { ok: false, message: `That step was made by someone else. Only they can ${direction} it.` }
      const result = direction === 'undo' ? snapshot.log.at(-2)?.design : target.design
      const blocked = result ? this.blocked(changedParts(this.design, result), actor) : null
      if (blocked) return blocked
    }
    const before = this.design
    if (direction === 'undo') this.history.undo()
    else this.history.redo()
    const message = `${direction === 'undo' ? 'Undid' : 'Redid'}: ${target.label}`
    return { ok: true, message, changes: this.changesSince(before, actor) }
  }

  private async view(name: string, args: Args): Promise<Reply> {
    if (!this.host) return { ok: false, message: 'The studio window is not open.' }
    if (name === 'prepare_order') {
      this.host.show('review')
      return { ok: true, message: 'The review is open. The person checks it and sends it themselves.', issues: checkDesign(this.design) }
    }
    const view = args.view as ViewTarget
    if (name === 'show_part') {
      this.host.show(view)
      return { ok: true, message: `Showing the ${view}.` }
    }
    return { ok: true, message: `A picture of the ${view}.`, image: await this.host.picture(view) }
  }
}
