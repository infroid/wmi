/** Undo and redo for one design, shared by every way of changing it: taps, drags, the assistant and MCP clients. */
import type { Design } from './design'

export type Step = { design: Design; label: string; by: string; at: number }

export type Snapshot = {
  design: Design
  undo: Step | null // the step that `undo` would take back
  redo: Step | null
  log: Step[] // newest last
  revision: number
}

const LIMIT = 200
const MERGE_MS = 900

export class History {
  private past: Step[] = []
  private present: Step
  private future: Step[] = []
  private listeners = new Set<() => void>()
  private snapshot!: Snapshot
  private revision = 0

  constructor(design: Design) {
    this.present = { design, label: 'Opened', by: 'you', at: Date.now() }
    this.publish()
  }

  get design(): Design {
    return this.present.design
  }

  getSnapshot = (): Snapshot => this.snapshot

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Record a change. Quick repeats of one control (a slider being dragged) stay one step. */
  commit(design: Design, label: string, by: string, mergeKey?: string): void {
    const at = Date.now()
    const merge = mergeKey !== undefined && this.mergeKey === mergeKey && at - this.present.at < MERGE_MS
    if (!merge) {
      this.past.push(this.present)
      if (this.past.length > LIMIT) this.past.shift()
    }
    this.present = { design, label, by, at }
    this.future = []
    this.mergeKey = mergeKey
    this.publish()
  }

  private mergeKey: string | undefined

  undo(): Step | null {
    const previous = this.past.pop()
    if (!previous) return null
    const undone = this.present
    this.future.push(undone)
    this.present = previous
    this.mergeKey = undefined
    this.publish()
    return undone
  }

  redo(): Step | null {
    const next = this.future.pop()
    if (!next) return null
    this.past.push(this.present)
    this.present = next
    this.mergeKey = undefined
    this.publish()
    return next
  }

  /** Open another design: a fresh history. */
  open(design: Design): void {
    this.past = []
    this.future = []
    this.present = { design, label: 'Opened', by: 'you', at: Date.now() }
    this.mergeKey = undefined
    this.publish()
  }

  private publish(): void {
    this.revision += 1
    this.snapshot = {
      design: this.present.design,
      undo: this.past.length ? this.present : null,
      redo: this.future.at(-1) ?? null,
      log: [...this.past, this.present],
      revision: this.revision,
    }
    for (const listener of this.listeners) listener()
  }
}
