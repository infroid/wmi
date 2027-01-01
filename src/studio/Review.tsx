/** The last look before anything leaves the device. Only the person can send. */
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import type { Design } from '../core/design'
import type { Issue } from '../core/rules'
import { chosenBy, PARTS, specRows, type Part } from '../core/spec'
import { desktop } from '../shared/bridge'
import { issuesOf } from './checks'
import { Dialog } from './Dialog'
import { dossierHtml, fileName, ORDER_ENDPOINT, sendCommission, type Contact } from './dossier'
import type { Act } from './panels/types'
import { clothPicture, pictureOf } from './pictures'

type Log = Parameters<typeof chosenBy>[0]
type Who = ReturnType<typeof chosenBy>

const SEVERITY = { cannot: 'Change before sending', confirm: 'Still to be checked', tip: 'Worth a look' }

function Checks({ issues }: { issues: Issue[] }) {
  if (!issues.length) return <p className="st-note">Nothing to flag.</p>
  return (
    <div className="st-checks">
      {(['cannot', 'confirm', 'tip'] as const).map((severity) => {
        const list = issues.filter((i) => i.severity === severity)
        if (!list.length) return null
        return (
          <div key={severity} className={`is-${severity}`}>
            <h3>{SEVERITY[severity]}</h3>
            <ul>
              {list.map((i) => (
                <li key={i.id}>{i.message}</li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

function Tag({ by }: { by: string | undefined }) {
  if (!by) return null
  return by === 'you' ? <em>You chose</em> : <em className="is-ai">Suggested by {by}</em>
}

function Spec({ design, who, onEdit }: { design: Design; who: Who; onEdit: (part: Part) => void }) {
  const rows = specRows(design)
  return (
    <div className="st-spec">
      <p className="st-note">Choices without a mark come from the starting look.</p>
      {PARTS.filter((p) => rows.some((r) => r.part === p.id)).map((p) => (
        <section key={p.id}>
          <header>
            <h3>{p.name}</h3>
            <button type="button" className="btn btn-quiet" onClick={() => onEdit(p.id)}>Edit<span className="sr-only"> {p.name}</span></button>
          </header>
          <dl>
            {rows.filter((r) => r.part === p.id).map((r) => (
              <div key={r.key}>
                <dt>{r.label}</dt>
                <dd>{r.value} <Tag by={who.get(r.key)} /></dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}

function Written({ label, value, max, long, by, onCommit }: {
  label: string; value: string; max: number; long?: boolean; by: string | undefined; onCommit: (next: string) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const commit = () => {
    if (typed !== null && typed !== value) onCommit(typed)
    setTyped(null)
  }
  const props = { value: typed ?? value, maxLength: max, onBlur: commit }
  return (
    <label className="st-input">
      <span>{label} <Tag by={by} /></span>
      {long ? (
        <textarea rows={3} {...props} onChange={(e) => setTyped(e.target.value)} />
      ) : (
        <input {...props} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      )}
    </label>
  )
}

/** The words that go with the order. Whatever a person, an AI or a file put there is here to change or clear. */
function Words({ design, who, act }: { design: Design; who: Who; act: Act }) {
  return (
    <section className="st-words">
      <h3>Occasion and notes</h3>
      <Written label="Occasion" value={design.occasion} max={120} by={who.get('occasion')} onCommit={(occasion) => act('set_notes', { occasion })} />
      <Written label="Notes to the atelier" long value={design.notes} max={2000} by={who.get('notes')} onCommit={(notes) => act('set_notes', { notes })} />
    </section>
  )
}

async function save(name: string, content: string): Promise<boolean> {
  const bridge = desktop()
  if (bridge) return bridge.saveFile(name, content)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/html' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  return true
}

/** What the person has typed and sent, kept while the review is closed. */
export type Order = { contact: Contact; sent: { body: string; reference: string | null } | null }

type Orders = { order: Order; setOrder: Dispatch<SetStateAction<Order>> }

function Details({ order, setOrder }: Orders) {
  const field = (key: keyof Contact, label: string, autoComplete: string) => (
    <label className="st-input">
      <span>{label}</span>
      <input
        value={order.contact[key]} autoComplete={autoComplete} maxLength={120}
        onChange={(e) => setOrder((o) => ({ ...o, contact: { ...o.contact, [key]: e.target.value } }))}
      />
    </label>
  )
  return (
    <>
      <h3>Your details</h3>
      <div className="st-fields">
        {field('name', 'Name', 'name')}
        {field('reach', 'Phone or email', 'email')}
        {field('city', 'City', 'address-level2')}
      </div>
    </>
  )
}

/** One order for one design and contact: Send stays off until either changes. */
function useSending(design: Design, { order, setOrder }: Orders) {
  const body = JSON.stringify([design, order.contact])
  const sent = order.sent?.body === body ? order.sent : null
  const send = async () => {
    setOrder((o) => ({ ...o, sent: { body, reference: null } }))
    try {
      const reference = await sendCommission(design, order.contact)
      setOrder((o) => ({ ...o, sent: { body, reference } }))
    } catch (error) {
      setOrder((o) => ({ ...o, sent: null }))
      throw error
    }
  }
  return { sent, send }
}

function Send({ design, blocked, order, setOrder }: { design: Design; blocked: boolean } & Orders) {
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const { sent, send } = useSending(design, { order, setOrder })
  const run = async (task: () => Promise<string>) => {
    setBusy(true)
    try {
      setStatus(await task())
    } catch (error) {
      console.error('commission failed', error)
      setStatus(`That did not work. ${error instanceof Error ? error.message : ''} Your design is still here.`)
    } finally {
      setBusy(false)
    }
  }
  const download = () => run(async () => ((await save(fileName(design), dossierHtml(design, order.contact))) ? 'Commission file saved.' : ''))
  const ready = order.contact.name.trim() && order.contact.reach.trim() && consent && !blocked && !sent
  return (
    <div className="st-send">
      <Details order={order} setOrder={setOrder} />
      <p className="st-note">Nothing is charged now.</p>
      {ORDER_ENDPOINT ? (
        <label className="st-check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Wear My India may use these details and my design, including measurements, to answer this order.</span>
        </label>
      ) : (
        <p className="st-note">
          There is no way to send an order from here yet. Save your commission file to keep the design, pictures and specification. You can
          open it again under Designs.
        </p>
      )}
      <div className="st-row">
        <button type="button" className={`btn${ORDER_ENDPOINT ? '' : ' btn-primary'}`} disabled={busy} onClick={download}>Save commission file</button>
        {ORDER_ENDPOINT && (
          <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={() => run(async () => (await send(), ''))}>
            Send to the atelier for review
          </button>
        )}
      </div>
      <p role="status">{sent?.reference ? `Sent. Your reference is ${sent.reference}.` : status}</p>
    </div>
  )
}

/** The cloth at once; the draped form when it has been drawn, and never when there is no 3D. */
function useShots(design: Design): { cloth: string; drape: string } {
  const cloth = useMemo(() => clothPicture(design, 'flat'), [design])
  const [drape, setDrape] = useState('')
  useEffect(() => {
    let stale = false
    void pictureOf(design, 'drape').then((url) => {
      if (!stale) setDrape(url)
    })
    return () => {
      stale = true
    }
  }, [design])
  return { cloth, drape: drape === cloth ? '' : drape }
}

export function Review({ design, log, act, order, setOrder, onEdit, onClose }: {
  design: Design; log: Log; act: Act; onEdit: (part: Part) => void; onClose: () => void
} & Orders) {
  const issues = useMemo(() => issuesOf(design), [design])
  const who = useMemo(() => chosenBy(log), [log])
  const shots = useShots(design)
  return (
    <Dialog title={`Review: ${design.name}`} wide onClose={onClose}>
      <div className="st-review">
        <div className="st-review-shots">
          {shots.drape && <img src={shots.drape} alt="Your saree draped" />}
          <img src={shots.cloth} alt="The whole cloth, end to end" />
          <p className="st-study">Design study. Woven cloth will differ from the screen in colour and texture.</p>
        </div>
        <div>
          <Checks issues={issues} />
          <Spec design={design} who={who} onEdit={onEdit} />
          <Words design={design} who={who} act={act} />
          <Send design={design} blocked={issues.some((i) => i.severity === 'cannot')} order={order} setOrder={setOrder} />
        </div>
      </div>
    </Dialog>
  )
}
