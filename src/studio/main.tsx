import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CRAFTS, startFrom } from '../core/crafts'
import type { Design } from '../core/design'
import { blankDesign, freshId } from '../core/parse'
import { Session } from '../core/session'
import '../shared/fonts'
import '../shared/tokens.css'
import { Recovery } from './Recovery'
import { decodeLink, loadCurrent, loadLocks, saveLocks, setAside } from './storage'
import { Studio } from './Studio'
import './studio.css'

type Start = { design: Design; welcome: boolean; notice?: string }

const LINK = /[#&](d|craft)=/
const BROKEN = 'That link could not be opened. It may have been cut short.'
const NO_ROOM = 'The link was not opened, because this browser could not keep your saree first. Save a commission file, then try again.'

/** A shared link wins, then a craft chosen on the website, then the work in progress. */
async function start(hash: string): Promise<Start> {
  const params = new URLSearchParams(hash.slice(1))
  const saved = loadCurrent()
  const own = (notice?: string): Start => ({ design: saved ?? blankDesign(), welcome: !saved, notice })
  if (!LINK.test(hash)) return own()
  const shared = params.get('d')
  const craft = params.get('craft')
  const known = CRAFTS.find((c) => c.id === craft)
  const design = shared ? await decodeLink(shared) : known ? startFrom(known.id, saved ?? blankDesign()) : null
  if (!design) return own(BROKEN)
  // Opening a link must never cost the person the saree they were working on.
  const before = saved ? setAside(saved) : 'nothing'
  if (before === 'failed') return own(NO_ROOM)
  const notice = before === 'aside' ? 'Your previous saree is kept in Designs.' : undefined
  return { design: { ...design, id: freshId() }, welcome: false, notice }
}

/** Locks belong to the person, not to one visit. */
function openSession(design: Design): Session {
  const session = new Session(design)
  for (const part of loadLocks()) session.toggleLock(part)
  session.subscribeLocks(() => saveLocks(session.getLocks()))
  return session
}

async function boot(): Promise<void> {
  const root = document.getElementById('root')
  if (!root) return
  const { design, welcome, notice } = await start(location.hash)
  history.replaceState(null, '', location.pathname + location.search)
  // A link pasted into an open studio changes only the hash: open it as a fresh visit would.
  window.addEventListener('hashchange', () => LINK.test(location.hash) && location.reload())
  // Lettering is painted on canvas, so the brand faces must be ready before the first paint.
  await Promise.all([
    document.fonts.load('24px Eczar'),
    document.fonts.load('24px "Tiro Devanagari Hindi"', 'मीरा'),
  ]).catch((error) => console.warn('Fonts did not load', error))
  const session = openSession(design)
  createRoot(root).render(
    <StrictMode>
      <Recovery>
        <Studio session={session} welcome={welcome} notice={notice} />
      </Recovery>
    </StrictMode>,
  )
}

void boot()
