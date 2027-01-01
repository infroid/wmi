import { useEffect, useRef } from 'react'
import type { ChatState, Entry } from './chat'
import { WHAT_IS_SENT } from './conversation'

const EXAMPLES = [
  'Make it a deep green saree with gold motifs',
  'Give me a quieter pallu with more plain ground',
  'Which crafts can be made in cotton?',
  'Draw a small mango motif of my own for the body',
]

const SEEN: Record<string, string> = { flat: 'flat cloth', saree: 'whole saree' }

/** A longer list of changes is folded, so one step never fills a phone screen. */
const SHOWN = 4

// The list never reorders, so its position is a good enough key.
const Lines = ({ lines }: { lines: string[] }) => <ul>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>

function Change({ title, lines }: { title: string; lines: string[] }) {
  // The title already names the part; do not repeat it on every line.
  const short = lines.map((line) => {
    if (!line.startsWith(`${title}, `)) return line
    const rest = line.slice(title.length + 2)
    return rest.charAt(0).toUpperCase() + rest.slice(1)
  })
  const cut = short.length > SHOWN + 1 ? SHOWN : short.length
  return (
    <div className="as-card">
      <p className="as-card-title">{title}</p>
      {cut > 0 && <Lines lines={short.slice(0, cut)} />}
      {cut < short.length && (
        <details>
          <summary>{short.length - cut} more changes</summary>
          <Lines lines={short.slice(cut)} />
        </details>
      )}
    </div>
  )
}

type ItemProps = { item: Entry; last: boolean; onRetry(item: Entry): void; onKey(): void }

function Note({ item, last, onRetry, onKey }: ItemProps & { item: Extract<Entry, { kind: 'note' }> }) {
  return (
    <div className={item.error ? 'as-note as-error' : 'as-note'} role={item.error && last ? 'alert' : undefined}>
      <p>{item.text}</p>
      {item.detail && <p className="as-fine">{item.detail}</p>}
      {last && item.retry && <button type="button" className="btn as-small" onClick={() => onRetry(item)}>Try again</button>}
      {last && item.newKey && <button type="button" className="btn as-small" onClick={onKey}>Enter another key</button>}
    </div>
  )
}

function Item(props: ItemProps) {
  const { item } = props
  switch (item.kind) {
    case 'you':
      return <p className="as-you"><span className="sr-only">You: </span>{item.text}</p>
    case 'claude':
      return <p className="as-claude"><span className="sr-only">Claude: </span>{item.text.trim()}</p>
    case 'change':
      return <Change title={item.title} lines={item.lines} />
    case 'look': {
      const what = SEEN[item.view] ?? item.view
      return (
        <figure className="as-look">
          <img src={item.image} alt={`Preview of the ${what}`} />
          <figcaption>Claude looked at the {what}</figcaption>
        </figure>
      )
    }
    case 'note':
      return <Note {...props} item={item} />
  }
}

function Welcome({ onExample }: { onExample(text: string): void }) {
  return (
    <div className="as-welcome">
      <h3 className="as-lead">What shall we make?</h3>
      <p>Say it in your own words. Claude changes the saree in front of you, and every change can be undone.</p>
      <ul aria-label="Examples">
        {EXAMPLES.map((text) => (
          <li key={text}><button type="button" className="btn as-example" onClick={() => onExample(text)}>{text}</button></li>
        ))}
      </ul>
      <p className="as-fine">Lock a part in the studio and Claude will leave it as it is.</p>
      <p className="as-fine">{WHAT_IS_SENT}</p>
    </div>
  )
}

type Props = {
  state: ChatState
  canUndo: boolean
  onUndo(): void
  onExample(text: string): void
  onRetry(item: Entry): void
  onKey(): void
}

export function Transcript({ state, canUndo, onUndo, onExample, onRetry, onKey }: Props) {
  const box = useRef<HTMLDivElement>(null)
  // Follow new words unless the person has scrolled up to read.
  const follow = useRef(true)
  const { items, busy, status, turn } = state

  // For buttons that are gone once used: focus stays in the conversation.
  const keepFocus = <A extends unknown[]>(act: (...args: A) => void) => (...args: A) => {
    box.current?.focus()
    act(...args)
  }

  useEffect(() => {
    if (items.at(-1)?.kind === 'you') follow.current = true
    const el = box.current
    // The welcome is read from its top; a conversation from its latest words.
    if (el && follow.current) el.scrollTop = items.length ? el.scrollHeight : 0
  }, [items, status, busy])

  return (
    <div
      ref={box} className="as-scroll" tabIndex={0} role="region" aria-label="Conversation"
      onScroll={(e) => {
        const el = e.currentTarget
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
      }}
    >
      {items.length === 0 && <Welcome onExample={onExample} />}
      {items.map((item, i) => <Item key={item.id} item={item} last={i === items.length - 1} onRetry={keepFocus(onRetry)} onKey={onKey} />)}
      {busy && status && <p className="as-status">{status}</p>}
      {!busy && turn.size > 0 && (
        <div className="as-undo">
          <button type="button" className="btn as-small" disabled={!canUndo} onClick={keepFocus(onUndo)}>Undo this turn</button>
          {!canUndo && <p className="as-fine">The saree has changed since, so this turn cannot be taken back here.</p>}
        </div>
      )}
    </div>
  )
}
