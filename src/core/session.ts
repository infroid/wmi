/** One open design with its history and locks. Screen controls and AI clients both act through `run`. */
import { ActionError, actionNamed, type Action, type Args, type ViewTarget } from './actions'
import type { Design } from './design'
import { History } from './history'
import { checkDesign, type Issue } from './rules'
import { problem } from './schema'
import { differences, PARTS, type Difference, type Part } from './spec'

export type Actor = { kind: 'person' } | { kind: 'ai'; name: string }

export const PERSON: Actor = { kind: 'person' }

/** Who made a step. 'you' is kept for the person, whatever an AI client calls itself. */
const byline = (actor: Actor) => (actor.kind === 'person' ? 'you' : actor.name === 'you' ? 'an assistant' : actor.name)

/** What the screen can do for an action: turn to a part, or take a picture of one. */
export type Host = {
  show(view: ViewTarget): void
  picture(view: ViewTarget): Promise<string> // PNG data URL
}

export type Reply =
  | { ok: true; message: string; changes?: Difference[]; issues?: Issue[]; data?: unknown; image?: string }
  | { ok: false; message: string }

const SLICES: Record<Part, (d: Design) => unknown> = {
  cloth: (d) => [d.craft, d.cloth, d.zari],
  body: (d) => d.body,
  border: (d) => d.border,
  pallu: (d) => d.pallu,
  names: (d) => [d.texts, d.motifs],
  blouse: (d) => d.blouse,
  finish: (d) => d.finishing,
  fit: (d) => d.fit,
}

export const changedParts = (before: Design, after: Design): Part[] =>
  PARTS.map((p) => p.id).filter((part) => JSON.stringify(SLICES[part](before)) !== JSON.stringify(SLICES[part](after)))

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
    if (action.level === 'read') return this.read(action.name, action.read(this.design, args))
    if (action.level === 'history') return this.step(action.name === 'undo' ? 'undo' : 'redo', actor)
    if (action.level === 'view') return this.view(action.name, args)
    const before = this.design
    const change = action.change(before, args)
    const parts = changedParts(before, change.design)
    const renamed = JSON.stringify(before) !== JSON.stringify(change.design)
    if (!renamed) return { ok: true, message: change.note ?? 'Nothing changed: it is already like that.', changes: [] }
    const blocked = this.blocked(parts, actor)
    if (blocked) return blocked
    this.history.commit(change.design, change.label, byline(actor), mergeKey)
    const message = [change.label, change.note].filter(Boolean).join('. ')
    return { ok: true, message, changes: differences(before, change.design), issues: checkDesign(change.design) }
  }

  private read(name: string, data: unknown): Reply {
    if (name !== 'get_design') return { ok: true, message: 'Choices listed.', data }
    const locked = [...this.locks]
    return { ok: true, message: 'The current design.', data: { ...(data as object), lockedByPerson: locked }, issues: checkDesign(this.design) }
  }

  private blocked(parts: Part[], actor: Actor): Reply | null {
    if (actor.kind !== 'ai') return null
    const held = parts.filter((p) => this.locks.has(p))
    if (!held.length) return null
    const names = held.map((p) => PARTS.find((x) => x.id === p)?.name ?? p).join(', ')
    return { ok: false, message: `The person has locked: ${names}. Leave it as it is, or ask them to unlock it.` }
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
    return { ok: true, message, changes: differences(before, this.design) }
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
