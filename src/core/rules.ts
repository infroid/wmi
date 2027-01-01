/** What can be made as drawn, what the atelier must confirm, and what is only advice. */
import { contrast, mix } from './colour'
import { craftOf } from './crafts'
import { fibre } from './catalog'
import type { Design } from './design'
import { layoutOf } from './layout'

export type Severity = 'cannot' | 'confirm' | 'tip'

export type Issue = { id: string; severity: Severity; part: 'cloth' | 'body' | 'border' | 'pallu' | 'blouse' | 'finish'; message: string }

export function checkDesign(design: Design): Issue[] {
  const craft = craftOf(design.craft)
  const issues: Issue[] = []
  const add = (id: string, severity: Severity, part: Issue['part'], message: string) => issues.push({ id, severity, part, message })

  if (!craft.fibres.includes(design.cloth.fibre)) {
    add('fibre', 'cannot', 'cloth', `${craft.name} is not made in ${fibre(design.cloth.fibre)?.name ?? design.cloth.fibre}.`)
  }
  if (design.cloth.length === 'nine-yard') add('nine-yard', 'confirm', 'cloth', 'Nine yards needs a longer warp. The atelier confirms the loom can set it.')
  if (design.cloth.length === 'six-yard' && (design.fit.drape === 'nauvari' || design.fit.drape === 'madisar')) {
    add('drape-length', 'tip', 'cloth', 'This drape is traditionally worn in nine yards.')
  }

  const body = design.body
  if (body.pattern === 'butis' && body.motifSizeCm > body.spacingCm * 1.05) {
    add('motif-crowding', 'tip', 'body', 'The motifs overlap at this spacing. Give them more room or make them smaller.')
  }
  if (body.pattern === 'butis' && body.motifSizeCm < 1.5) add('motif-small', 'confirm', 'body', 'Motifs under 1.5 cm lose their detail. The atelier will confirm the graph.')
  const ground = mix(body.warp, body.weft, 0.5)
  if (body.pattern !== 'plain' && body.pattern !== 'stripes' && body.pattern !== 'checks' && body.pattern !== 'bands' && contrast(ground, body.motifColour) < 1.4) {
    add('motif-faint', 'tip', 'body', 'The motif colour is close to the ground, so it will read very quietly.')
  }

  const layout = layoutOf(design)
  if (layout.borderTop.h + layout.borderBottom.h > design.cloth.widthCm * 0.4) {
    add('borders-heavy', 'confirm', 'border', 'The two borders take over 40% of the width. The atelier confirms the drape and weight.')
  }
  const sheer = fibre(design.cloth.fibre)?.sheer ?? 0
  if (sheer > 0.35 && design.zari !== 'none' && layout.borderBottom.h > 14) {
    add('sheer-heavy', 'confirm', 'border', 'A very wide zari border on sheer cloth can pull the fall.')
  }

  for (const text of design.texts) {
    if (text.technique === 'woven' && craft.ownDrawing !== 'woven') {
      add(`text-${text.id}`, 'cannot', 'pallu', `"${text.text}" cannot be woven or dyed in ${craft.name}. Add it as embroidery.`)
    } else if (text.heightCm < 1.5) {
      add(`text-${text.id}`, 'confirm', 'pallu', `"${text.text}" is very small. The atelier confirms it will stay legible.`)
    } else {
      add(`text-${text.id}`, 'confirm', 'pallu', `"${text.text}": the atelier checks that this lettering can be made.`)
    }
  }
  if (design.motifs.some((m) => usesMotif(design, `custom:${m.id}`))) {
    add('own-motif', 'confirm', 'body', `Your own motif is ${craft.ownDrawing === 'woven' ? 'graphed for the loom' : craft.ownDrawing === 'painted' ? 'drawn by hand' : 'embroidered'}. The atelier checks that it can be made.`)
  }
  if (design.zari === 'pure') {
    add('pure-zari', 'confirm', 'cloth', 'Pure zari: ask for its test certificate before you accept the price.')
  }
  if (design.blouse.make === 'stitched' && design.fit.method === 'later') {
    add('fit', 'confirm', 'blouse', 'A stitched blouse needs your measurements or a sample blouse before cutting.')
  }
  const { pc_waist: waist, ps_waist_to_floor: drop } = design.fit.measurements
  if (design.finishing.preStitched && (waist === undefined || drop === undefined) && design.fit.method === 'measurements') {
    add('prestitch-waist', 'confirm', 'finish', 'A pre-stitched saree needs your waist and waist-to-floor measurements.')
  }
  const unusual = [design.body.motif, design.border.bottom.motif].filter((m) => !m.startsWith('custom:') && !craft.motifs.includes(m))
  if (design.body.pattern === 'butis' && unusual.length) {
    add('unusual-motif', 'confirm', 'body', `That motif is not one ${craft.name} is known for. The atelier confirms it can be made.`)
  }
  return issues
}

export function usesMotif(design: Design, id: string): boolean {
  return (
    design.body.motif === id ||
    design.border.top.motif === id ||
    design.border.bottom.motif === id ||
    design.pallu.corner === id ||
    design.pallu.sections.some((s) => s.motif === id) ||
    design.blouse.motif === id
  )
}
