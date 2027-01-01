/** The commission file: one self-contained page the atelier can read and print, and the studio can open again. */
import { craftOf } from '../core/crafts'
import type { Design } from '../core/design'
import { fromJson } from '../core/parse'
import { PARTS, specRows } from '../core/spec'
import { issuesOf } from './checks'
import { clothPicture } from './pictures'

export type Contact = { name: string; reach: string; city: string }

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const picture = (src: string, caption: string) => `<figure><img src="${src}" alt="${caption}"><figcaption>${caption}</figcaption></figure>`

function pictures(design: Design): string {
  const shots = [
    picture(clothPicture(design, 'flat'), 'The whole cloth'),
    picture(clothPicture(design, 'pallu'), 'Pallu'),
    picture(clothPicture(design, 'border'), 'Border'),
    picture(clothPicture(design, 'body'), 'Body'),
  ]
  if (design.blouse.make !== 'none' && design.cloth.blousePiece) shots.push(picture(clothPicture(design, 'blouse'), 'Blouse piece'))
  return shots.join('')
}

function table(design: Design): string {
  const rows = specRows(design)
  return PARTS.filter((p) => rows.some((r) => r.part === p.id))
    .map((p) => {
      const body = rows.filter((r) => r.part === p.id).map((r) => `<tr><th>${escape(r.label)}</th><td>${escape(r.value)}</td></tr>`).join('')
      return `<h2>${p.name}</h2><table>${body}</table>`
    })
    .join('')
}

export function dossierHtml(design: Design, contact: Contact): string {
  const craft = craftOf(design.craft)
  const checks = issuesOf(design).map((i) => `<li><b>${i.severity === 'cannot' ? 'Cannot be made as drawn' : i.severity === 'confirm' ? 'To confirm' : 'Note'}:</b> ${escape(i.message)}</li>`)
  const who = [contact.name, contact.reach, contact.city].filter(Boolean).map(escape).join(' · ')
  // `<` is escaped so that no value can close the script element early.
  const data = JSON.stringify(design).replaceAll('<', '\\u003c')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(design.name)} | Wear My India commission</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,sans-serif;color:#1a1512;max-width:860px;margin:2rem auto;padding:0 1rem}
h1,h2{font-family:Georgia,serif;font-weight:400}h2{border-bottom:1px solid #d7c3a7;padding-bottom:.25rem}
img{max-width:100%;border:1px solid #d7c3a7}figure{margin:1rem 0}figcaption{color:#65705f;font-size:13px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:.35rem 0;border-bottom:1px solid #eee}th{width:34%;font-weight:500}</style></head><body>
<h1>${escape(design.name)}</h1>
<p>Commission file · ${escape(craft.name)} · design ${escape(design.id)}</p>
<p>${who || 'Contact not filled in'}</p>
${design.occasion ? `<p>Occasion: ${escape(design.occasion)}</p>` : ''}
${design.notes ? `<p>Notes: ${escape(design.notes)}</p>` : ''}
<p><i>Design study. Woven cloth will differ from the screen in colour and texture.</i></p>
${checks.length ? `<h2>For the atelier</h2><ul>${checks.join('')}</ul>` : ''}
${pictures(design)}
${table(design)}
<script type="application/json" id="wmi-design">${data}</script>
</body></html>`
}

/** The design held in a commission file saved from this studio, or null. */
export function designIn(file: string): Design | null {
  // `<` is escaped inside the data, so the first closing tag ends it.
  const data = /<script type="application\/json" id="wmi-design">([\s\S]*?)<\/script>/.exec(file)?.[1]
  return data ? fromJson(data) : null
}

export const fileName = (design: Design): string =>
  `wmi-${design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'saree'}.html`

/** Where commissions go, when an intake service has been set up for this build. */
export const ORDER_ENDPOINT: string = import.meta.env?.VITE_ORDER_ENDPOINT ?? ''

export async function sendCommission(design: Design, contact: Contact): Promise<string> {
  const response = await fetch(ORDER_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ design, contact, consent: true }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`The atelier service answered ${response.status}.`)
  const { reference } = (await response.json()) as { reference?: string }
  if (!reference) throw new Error('The atelier service did not return a reference.')
  return reference
}
