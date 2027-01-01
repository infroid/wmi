/** A test page in place of the studio: the real session and cloth painter, answering the desktop bridge. */
import '../../../src/shared/fonts'
import '../../../src/shared/tokens.css'
import './studio.css'
import { craftOf } from '../../../src/core/crafts'
import { blankDesign } from '../../../src/core/parse'
import { Session } from '../../../src/core/session'
import { renderCloth } from '../../../src/render/cloth'
import { desktop } from '../../../src/shared/bridge'

const byId = (id: string) => document.getElementById(id)!
const session = new Session(blankDesign())
const paint = (pxPerCm: number) => renderCloth(session.design, craftOf(session.design.craft).hints, pxPerCm)
const draw = () => byId('cloth').replaceChildren(paint(2))

function note(text: string): void {
  const item = document.createElement('li')
  item.textContent = text
  byId('log').append(item)
}

session.attach({
  show: (view) => note(`showing ${view}`),
  // Deliberately large, so the app has to make it fit an MCP result.
  picture: async () => paint(6).toDataURL('image/png'),
})

/** Asked by the page's own script, because checks run from outside are not held to the policy. */
function evalBlocked(): boolean {
  try {
    new Function('return 1')()
    return false
  } catch {
    return true
  }
}

const violations: string[] = []
document.addEventListener('securitypolicyviolation', (e) => violations.push(e.effectiveDirective))
Object.assign(window, { violations, evalBlocked })

draw()
const bridge = desktop()
bridge?.onToolCall(async ({ name, args, client }) => {
  const reply = await session.run(name, args, { kind: 'ai', name: client })
  draw()
  note(`${client}: ${name} (${reply.ok ? 'done' : 'refused'})`)
  return reply
})
byId('status').textContent = bridge ? 'Listening for AI clients' : 'No desktop bridge'
