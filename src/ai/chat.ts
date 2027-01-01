/** What the panel shows. It lives outside React, so closing a panel or a sheet loses nothing. */
import type { Step } from '../core/history'
import type { Design } from '../core/design'
import type { Session } from '../core/session'
import { describe, differences } from '../core/spec'
import { CLAUDE, Conversation, MAX_STEPS, type Client, type LoopEvent, type ModelId, type Outcome } from './conversation'
import { explain } from './errors'
import { shrink } from './picture'

export type Item =
  | { kind: 'you'; text: string }
  | { kind: 'claude'; text: string }
  | { kind: 'change'; title: string; lines: string[] }
  | { kind: 'look'; view: string; image: string }
  /** `retry`: words that never reached Claude and can be sent again. */
  | { kind: 'note'; text: string; detail?: string; error?: boolean; newKey?: boolean; retry?: string }

export type Entry = Item & { id: number }

export type ChatState = {
  items: readonly Entry[]
  busy: boolean
  status: string
  /** Read out once by screen readers, so streaming text is not read word by word. */
  announcement: string
  /** The history steps the latest turn made: the only ones "Undo this turn" takes back. */
  turn: ReadonlySet<Step>
}

type Result = Extract<LoopEvent, { type: 'result' }>

const EMPTY: ChatState = { items: [], busy: false, status: '', announcement: '', turn: new Set() }

const DOING: Record<string, string> = {
  get_design: 'Reading your design',
  list_options: 'Looking through the choices',
  render_preview: 'Looking at the saree',
  show_part: 'Turning the view',
  prepare_order: 'Opening the review',
}

const ENDINGS: Partial<Record<Outcome, string>> = {
  stopped: 'Stopped.',
  refused: 'Claude declined that request, so it is not part of the chat. Try asking another way.',
  'cut-off': 'The reply was cut off for length. Ask for one part at a time.',
  'too-long': 'This chat has grown too long. Start a new chat; your saree stays as it is.',
  'step-limit': `Paused after ${MAX_STEPS} steps. Say "carry on" to continue.`,
}

/** What the studio tells Claude when the person is busy, in words meant for the person. */
const BUSY: [RegExp, string][] = [
  [/^Nothing was changed: the person has the review open\./, 'Nothing was changed while your review was open.'],
  [/^The review was not opened: the person is drawing/, 'The review was not opened while you were drawing a motif.'],
]

/** A refused change is reported to Claude; the person sees why, addressed to them where it is about them. */
function refusal(why: string): string {
  const busy = BUSY.find(([told]) => told.test(why))
  if (busy) return busy[1]
  const [, locked, follows = ''] = /^The person has locked: ([^.]+)\.( The blouse follows the lower border\.)?/.exec(why) ?? []
  return locked ? `Left as it is, because you have locked it: ${locked}.${follows}` : `Claude was told: ${why}`
}

export class Chat {
  private readonly session: Session
  private readonly prepareImage?: (dataUrl: string) => Promise<string>
  private conversation: Conversation
  private controller: AbortController | null = null
  private listeners = new Set<() => void>()
  private state = EMPTY
  private lastId = 0
  /** The design as it stood before the call now running. */
  private before: Design | null = null

  constructor(session: Session, prepareImage?: (dataUrl: string) => Promise<string>) {
    this.session = session
    this.prepareImage = prepareImage
    this.conversation = new Conversation(session)
  }

  get messages() {
    return this.conversation.messages
  }

  getState = (): ChatState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async send(text: string, client: Client, model: ModelId): Promise<void> {
    if (this.state.busy) return
    const mine = this.add({ kind: 'you', text })
    const length = this.conversation.messages.length
    this.controller = new AbortController()
    const { signal } = this.controller
    this.set({ busy: true, status: 'Thinking', announcement: 'Claude is working.', turn: new Set() })
    try {
      const outcome = await this.conversation.send(text, { client, model, signal, emit: this.receive, prepareImage: this.prepareImage })
      this.finish(outcome, mine)
    } catch (error) {
      console.warn('The assistant request failed', error)
      this.fail(error, this.conversation.messages.length === length ? text : undefined)
    } finally {
      this.controller = null
      this.set({ busy: false, status: '' })
    }
  }

  stop(): void {
    this.controller?.abort()
  }

  /** Send a message that failed before Claude answered, replacing the failed attempt. */
  async retry(note: Entry, client: Client, model: ModelId): Promise<void> {
    if (note.kind !== 'note' || !note.retry || this.state.busy) return
    const { items } = this.state
    const from = items.findLastIndex((i) => i.kind === 'you' && i.id < note.id)
    this.set({ items: items.slice(0, from) })
    await this.send(note.retry, client, model)
  }

  clear(): void {
    if (this.state.busy) return
    this.conversation = new Conversation(this.session)
    this.set(EMPTY)
  }

  async undoTurn(): Promise<void> {
    const mine = this.state.turn
    const top = () => this.session.history.getSnapshot().undo
    while (!this.state.busy && mine.has(top()!)) {
      const reply = await this.session.run('undo', {}, CLAUDE)
      if (reply.ok) continue
      const why = this.session.getLocks().size ? 'A part this turn changed is now locked. Unlock it, then undo.' : reply.message
      this.add({ kind: 'note', text: why, error: true })
      return
    }
    this.add({ kind: 'note', text: 'Taken back.' })
    this.set({ turn: new Set(), announcement: 'The changes from that turn were taken back.' })
  }

  private receive = (event: LoopEvent): void => {
    if (event.type === 'text') this.write(event.delta)
    else if (event.type === 'retry') this.dropReply()
    else if (event.type === 'tool') {
      this.before = this.session.design
      this.set({ status: DOING[event.name] ?? `Changing: ${event.title}` })
    } else this.report(event)
  }

  private write(delta: string): void {
    const { items } = this.state
    const last = items.at(-1)
    if (last?.kind !== 'claude') this.add({ kind: 'claude', text: delta })
    else this.set({ items: items.with(-1, { ...last, text: last.text + delta }) })
    if (this.state.status) this.set({ status: '' })
  }

  private dropReply(): void {
    if (this.state.items.at(-1)?.kind === 'claude') this.set({ items: this.state.items.slice(0, -1) })
  }

  private report({ name, args, reply, step }: Result): void {
    this.set({ status: 'Thinking' })
    if (!reply.ok) this.add({ kind: 'note', text: refusal(reply.message) })
    else if (reply.image) this.add({ kind: 'look', view: String(args.view), image: reply.image })
    else if (name === 'prepare_order') {
      this.add({ kind: 'change', title: 'The review is open', lines: ['Nothing has been sent. Check it, then send it yourself.'] })
    } else if (step || reply.changes?.length) {
      const title = reply.message.split('. ')[0]
      // The reply is worded for Claude, which is not shown measurements; the person is.
      const changes = this.before ? differences(this.before, this.session.design) : (reply.changes ?? [])
      this.add({ kind: 'change', title, lines: changes.map(describe) })
    }
    if (step) this.set({ turn: new Set([...this.state.turn, step]) })
  }

  private finish(outcome: Outcome, mine: number): void {
    // A declined reply may be partly streamed: it is not an answer.
    if (outcome === 'refused') this.set({ items: this.state.items.filter((i) => i.id <= mine || i.kind !== 'claude') })
    const ending = ENDINGS[outcome]
    if (ending) this.add({ kind: 'note', text: ending, error: outcome !== 'stopped' && outcome !== 'step-limit' })
    const said = this.state.items.flatMap((i) => (i.id > mine && i.kind === 'claude' ? [i.text] : []))
    const changes = this.state.turn.size
    const count = changes ? `${changes} ${changes === 1 ? 'change' : 'changes'} made.` : ''
    this.set({ announcement: [said.length ? `Claude replied: ${said.join(' ')}` : '', count, ending].filter(Boolean).join(' ') })
  }

  private fail(error: unknown, unsent: string | undefined): void {
    const online = typeof navigator === 'undefined' || navigator.onLine !== false
    this.add({ kind: 'note', ...explain(error, online), error: true, retry: unsent })
    this.set({ announcement: '' })
  }

  private add(item: Item): number {
    this.lastId += 1
    this.set({ items: [...this.state.items, { ...item, id: this.lastId }] })
    return this.lastId
  }

  private set(next: Partial<ChatState>): void {
    this.state = { ...this.state, ...next }
    for (const listener of this.listeners) listener()
  }
}

const chats = new WeakMap<Session, Chat>()

export function chatFor(session: Session): Chat {
  const chat = chats.get(session) ?? new Chat(session, shrink)
  chats.set(session, chat)
  return chat
}
