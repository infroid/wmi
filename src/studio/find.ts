/** "Find a setting": plain words to the part where it lives and the control that changes it. */
import type { Part } from '../core/spec'

export type Setting = {
  name: string
  part: Part
  /** How the control's label starts on screen. */
  at: string
  /** Where to go, and what to say, when the saree as it is has no such control. */
  needs?: { at: string; say: string }
}

const BLOUSE = { at: 'Stitched to measure', say: 'Necks, padding, lining and piping are for a blouse stitched to measure. Choose that first.' }
const MOTIF = { at: 'Pattern', say: 'Motifs sit on the butis and jaal patterns. Choose one of those first.' }

const set = (name: string, part: Part, at: string, needs?: Setting['needs']): Setting => ({ name, part, at, needs })

export const SETTINGS: readonly Setting[] = [
  set('Craft and weave', 'cloth', 'Craft'),
  set('Silk, cotton or other yarn', 'cloth', 'Yarn'),
  set('Zari, gold and silver thread', 'cloth', 'Zari'),
  set('Six or nine yards', 'cloth', 'Length'),
  set('Blouse piece', 'cloth', 'Weave a blouse piece'),
  set('Width and drape weight', 'cloth', 'Drape weight'),
  set('Body colour', 'body', 'Body colour'),
  set('Two-tone shot colour', 'body', 'Warp (along'),
  set('Motif, buti and jaal', 'body', 'Motif', MOTIF),
  set('Motif size and spacing', 'body', 'Motif size', MOTIF),
  set('Stripes and checks', 'body', 'Stripe colour', { at: 'Pattern', say: 'Choose a striped or checked pattern first.' }),
  set('Border style and width', 'border', 'Style'),
  set('Different upper and lower borders', 'border', 'Same border on both edges'),
  set('Fine lines beside the border', 'border', 'Fine lines', { at: 'Style', say: 'Choose a border first.' }),
  set('Pallu colour and length', 'pallu', 'Pallu colour'),
  set('Pallu bands', 'pallu', 'Bands'),
  set('Corner motif', 'pallu', 'Corner motif'),
  set('Names, initials and dates', 'names', 'A name, date'),
  set('Draw your own motif', 'names', 'Draw a new motif'),
  set('Blouse neck and sleeves', 'blouse', 'Front neck', BLOUSE),
  set('Blouse padding, lining and piping', 'blouse', 'Padding', BLOUSE),
  set('Tassels and kuchu', 'finish', 'Pallu tassels'),
  set('Fall and pico', 'finish', 'Cotton fall'),
  set('Petticoat', 'finish', 'Petticoat'),
  set('Pre-stitched saree', 'finish', 'Pre-stitched pleats'),
  set('Drape style', 'fit', 'Drape'),
  set('Measurements', 'fit', 'How we take your fit'),
]

/** What Enter picks: the setting named exactly, or else the first whose name holds the words. */
export function matchSetting(typed: string): Setting | undefined {
  const wanted = typed.trim().toLowerCase()
  if (!wanted) return undefined
  return SETTINGS.find((s) => s.name.toLowerCase() === wanted) ?? SETTINGS.find((s) => s.name.toLowerCase().includes(wanted))
}

/** Opens any folded group around the control labelled `at` and focuses it. False when it is not on screen. */
export function reveal(panel: HTMLElement, at: string): boolean {
  const named = [...panel.querySelectorAll<HTMLElement>('summary, .st-label, label, button')].find((n) => n.textContent?.startsWith(at))
  if (!named) return false
  for (let fold = named.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) fold.open = true
  const scope = named.matches('.st-label') ? (named.parentElement ?? named) : named
  const control = scope.matches('button, summary')
    ? scope
    : (scope.querySelector<HTMLElement>('input:checked, [aria-pressed="true"]') ?? scope.querySelector<HTMLElement>('input, select, button'))
  control?.focus()
  return control !== null
}
