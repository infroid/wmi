/** The last look before anything leaves the device. Only the person can send. */
import { useEffect, useMemo, useState } from 'react'
import type { Design } from '../core/design'
import { checkDesign, type Issue } from '../core/rules'
import { chosenBy, PARTS, specRows, type Part } from '../core/spec'
import { desktop } from '../shared/bridge'
import { Dialog } from './Dialog'
import { dossierHtml, fileName, ORDER_ENDPOINT, sendCommission, type Contact } from './dossier'
import { clothPicture, pictureOf } from './pictures'

type Log = Parameters<typeof chosenBy>[0]

const SEVERITY = { cannot: 'Change before sending', confirm: 'The atelier will confirm', tip: 'Worth a look' }

function Checks({ issues }: { issues: Issue[] }) {
  if (!issues.length) return <p className="st-note">Nothing to flag. The atelier still checks every order.</p>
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

function Spec({ design, log, onEdit }: { design: Design; log: Log; onEdit: (part: Part) => void }) {
  const rows = specRows(design)
  const who = chosenBy(log)
  const tag = (key: string) => {
    const by = who.get(key)
    if (!by) return null
    return by === 'you' ? <em>You chose</em> : <em className="is-ai">Suggested by {by}</em>
  }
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
                <dd>{r.value} {tag(r.key)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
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

function Send({ design, blocked }: { design: Design; blocked: boolean }) {
  const [contact, setContact] = useState<Contact>({ name: '', reach: '', city: '', message: '' })
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const field = (key: keyof Contact, label: string, autoComplete: string) => (
    <label className="st-input">
      <span>{label}</span>
      <input value={contact[key]} autoComplete={autoComplete} maxLength={key === 'message' ? 500 : 120} onChange={(e) => setContact({ ...contact, [key]: e.target.value })} />
    </label>
  )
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
  const download = () => run(async () => ((await save(fileName(design), dossierHtml(design, contact))) ? 'Commission file saved.' : ''))
  const send = () => run(async () => `Sent. Your reference is ${await sendCommission(design, contact)}. The atelier will write to you with the price and time.`)
  const ready = contact.name.trim() && contact.reach.trim() && consent && !blocked
  return (
    <div className="st-send">
      <h3>Your details</h3>
      <div className="st-fields">
        {field('name', 'Name', 'name')}
        {field('reach', 'Phone or email', 'email')}
        {field('city', 'City', 'address-level2')}
        {field('message', 'Anything the atelier should know', 'off')}
      </div>
      <p className="st-note">Price and time are quoted after the atelier reviews your design. Nothing is charged now.</p>
      {ORDER_ENDPOINT ? (
        <label className="st-check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Wear My India may use these details and my design, including measurements, to answer this order.</span>
        </label>
      ) : (
        <p className="st-note">Online sending is not open yet. Save your commission file; it holds the design, pictures and specification.</p>
      )}
      <div className="st-row">
        <button type="button" className={`btn${ORDER_ENDPOINT ? '' : ' btn-primary'}`} disabled={busy} onClick={download}>Save commission file</button>
        {ORDER_ENDPOINT && (
          <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={send}>Send to the atelier for review</button>
        )}
      </div>
      <p role="status">{status}</p>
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

export function Review({ design, log, onEdit, onClose }: { design: Design; log: Log; onEdit: (part: Part) => void; onClose: () => void }) {
  const issues = useMemo(() => checkDesign(design), [design])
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
          <Spec design={design} log={log} onEdit={onEdit} />
          <Send design={design} blocked={issues.some((i) => i.severity === 'cannot')} />
        </div>
      </div>
    </Dialog>
  )
}
