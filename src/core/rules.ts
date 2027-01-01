/** What can be made as drawn, what the atelier must confirm, and what is only advice. */
import { contrast, mix } from './colour'
import { canLetter, craftOf, techniqueFor } from './crafts'
import { fibre, type Craft } from './catalog'
import type { Design, TextPlacement } from './design'
import { layoutOf } from './layout'
import { measuresFor } from './options'

export type Severity = 'cannot' | 'confirm' | 'tip'

export type Issue = { id: string; severity: Severity; part: 'cloth' | 'body' | 'border' | 'pallu' | 'blouse' | 'finish'; message: string }

type Add = (id: string, severity: Severity, part: Issue['part'], message: string) => void

function checkCloth(design: Design, craft: Craft, add: Add): void {
  if (!craft.fibres.includes(design.cloth.fibre)) {
    add('fibre', 'cannot', 'cloth', `This studio does not offer ${craft.name} in ${fibre(design.cloth.fibre)?.name ?? design.cloth.fibre}.`)
  }
  if (design.zari === 'none' && craft.zariRequired) add('zari', 'cannot', 'cloth', `This studio offers ${craft.name} only with zari.`)
  else if (design.zari === 'none' && design.cloth.fibre === 'tissue-silk') {
    add('zari', 'cannot', 'cloth', 'Tissue silk is woven with metallic yarn, so it cannot be made without zari.')
  }
  if (design.cloth.length === 'nine-yard') add('nine-yard', 'confirm', 'cloth', 'Nine yards needs a longer warp. Whether the loom can set it is still to be checked.')
  if (design.cloth.length === 'six-yard' && (design.fit.drape === 'nauvari' || design.fit.drape === 'madisar')) {
    add('drape-length', 'tip', 'cloth', 'This drape is traditionally worn in nine yards.')
  }
}

function checkBody(design: Design, add: Add): void {
  const body = design.body
  if (body.pattern === 'butis' && body.motifSizeCm > body.spacingCm * 1.05) {
    add('motif-crowding', 'tip', 'body', 'The motifs overlap at this spacing. Give them more room or make them smaller.')
  }
  if (body.pattern === 'butis' && body.motifSizeCm < 1.5) add('motif-small', 'confirm', 'body', 'Motifs under 1.5 cm lose their detail. The graph needs checking.')
  const ground = mix(body.warp, body.weft, 0.5)
  if (body.pattern !== 'plain' && body.pattern !== 'stripes' && body.pattern !== 'checks' && body.pattern !== 'bands' && contrast(ground, body.motifColour) < 1.4) {
    add('motif-faint', 'tip', 'body', 'The motif colour is close to the ground, so it will read very quietly.')
  }
}

function checkBorder(design: Design, add: Add): void {
  const layout = layoutOf(design)
  if (layout.borderTop.h + layout.borderBottom.h > design.cloth.widthCm * 0.4) {
    add('borders-heavy', 'confirm', 'border', 'The two borders take over 40% of the width. Drape and weight need checking.')
  }
  const sheer = fibre(design.cloth.fibre)?.sheer ?? 0
  if (sheer > 0.35 && design.zari !== 'none' && layout.borderBottom.h > 14) {
    add('sheer-heavy', 'confirm', 'border', 'A very wide zari border on sheer cloth can pull the fall.')
  }
}

/** Which part of the saree lettering in this place sits on. */
export const partOfPlacement = (placement: TextPlacement): Issue['part'] =>
  placement.startsWith('blouse') ? 'blouse' : placement === 'inner-end' ? 'body' : 'pallu'

function checkLettering(design: Design, craft: Craft, add: Add): void {
  for (const { id, text, placement, technique, heightCm } of design.texts) {
    const flag = (severity: Severity, message: string) => add(`text-${id}`, severity, partOfPlacement(placement), message)
    if (placement.startsWith('blouse') && !design.cloth.blousePiece) {
      flag('cannot', `"${text}" is on the blouse, but no blouse piece is woven with this saree. Add the blouse piece or move the lettering.`)
    } else if (!canLetter(craft, technique)) {
      flag('cannot', `"${text}": this studio does not offer ${technique} lettering on ${craft.name}. Choose ${techniqueFor(craft)} lettering.`)
    } else if (heightCm < 1.5) flag('confirm', `"${text}" is very small and may not stay legible.`)
    else flag('confirm', `"${text}": whether this lettering can be made is still to be checked.`)
  }
}

/** Names what is still to be measured, never a value: an AI reads these messages too. */
function checkFit(design: Design, add: Add): void {
  const { blouse, finishing, fit } = design
  const stitched = blouse.make === 'stitched'
  if (fit.method !== 'measurements') {
    if (stitched) add('fit', 'confirm', 'blouse', 'A stitched blouse needs your measurements before cutting.')
    return
  }
  const needed = measuresFor(stitched, blouse.sleeve === 'sleeveless', finishing.petticoat !== 'none', finishing.preStitched)
  const missing = needed.filter((m) => fit.measurements[m.id] === undefined && !(m.id === 'height' && fit.heightCm !== null))
  if (!missing.length) return
  const names = missing.map((m) => m.name.toLowerCase()).join(', ')
  add('measurements', 'confirm', stitched ? 'blouse' : 'finish', `Not yet measured: ${names}.`)
}

export function checkDesign(design: Design): Issue[] {
  const craft = craftOf(design.craft)
  const issues: Issue[] = []
  const add: Add = (id, severity, part, message) => issues.push({ id, severity, part, message })

  checkCloth(design, craft, add)
  checkBody(design, add)
  checkBorder(design, add)
  checkLettering(design, craft, add)
  if (design.motifs.some((m) => usesMotif(design, `custom:${m.id}`))) {
    add('own-motif', 'confirm', 'body', `Your own motif is ${craft.ownDrawing === 'woven' ? 'graphed for the loom' : craft.ownDrawing === 'painted' ? 'drawn by hand' : 'embroidered'}, if it can be made as drawn.`)
  }
  checkFit(design, add)
  const unusual = [design.body.motif, design.border.bottom.motif].filter((m) => !m.startsWith('custom:') && !craft.motifs.includes(m))
  if (design.body.pattern === 'butis' && unusual.length) {
    add('unusual-motif', 'confirm', 'body', `That motif is not one ${craft.name} is known for. Whether it can be made is still to be checked.`)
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
