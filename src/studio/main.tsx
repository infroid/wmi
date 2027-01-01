import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CRAFTS, startFrom } from '../core/crafts'
import type { Design } from '../core/design'
import { blankDesign } from '../core/parse'
import { Session } from '../core/session'
import '../shared/fonts'
import '../shared/tokens.css'
import { decodeLink, keep, loadCurrent, loadSaved } from './storage'
import { Studio } from './Studio'
import './studio.css'

type Start = { design: Design; welcome: boolean }

/** A shared link wins, then a craft chosen on the website, then the work in progress. */
async function start(hash: string): Promise<Start> {
  const params = new URLSearchParams(hash.slice(1))
  const shared = params.get('d')
  const saved = loadCurrent()
  const craft = params.get('craft')
  const design = shared ? await decodeLink(shared) : craft && CRAFTS.some((c) => c.id === craft) ? startFrom(craft, saved ?? blankDesign()) : null
  if (!design) return { design: saved ?? blankDesign(), welcome: !saved }
  // Opening a link must never cost the person the saree they were working on.
  if (saved) keep(loadSaved(), saved)
  return { design: { ...design, id: blankDesign().id }, welcome: false }
}

async function boot(): Promise<void> {
  const root = document.getElementById('root')
  if (!root) return
  const { design, welcome } = await start(location.hash)
  history.replaceState(null, '', location.pathname + location.search)
  // Lettering is painted on canvas, so the brand faces must be ready before the first paint.
  await Promise.all([
    document.fonts.load('24px Eczar'),
    document.fonts.load('24px "Tiro Devanagari Hindi"', 'मीरा'),
  ]).catch((error) => console.warn('Fonts did not load', error))
  createRoot(root).render(
    <StrictMode>
      <Studio session={new Session(design)} welcome={welcome} />
    </StrictMode>,
  )
}

void boot()
