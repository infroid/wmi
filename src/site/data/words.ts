/** The design model's ids, said in plain words. */
import type { BodyPattern, BorderStyle, PalluSectionKind } from '../../core/design'

export const PATTERN_WORDS: Record<BodyPattern, string> = {
  plain: 'plain',
  butis: 'butis',
  jaal: 'jaal',
  stripes: 'stripes',
  checks: 'checks',
  bands: 'bands',
  leheriya: 'leheriya waves',
}

export const BORDER_WORDS: Record<BorderStyle, string> = {
  none: 'no border',
  plain: 'plain',
  stripes: 'stripes',
  temple: 'temple',
  vine: 'vine',
  motif: 'motif repeat',
  rudraksha: 'rudraksha beads',
}

export const BAND_WORDS: Record<PalluSectionKind, string> = {
  plain: 'plain',
  stripes: 'stripes',
  'motif-row': 'motif row',
  panel: 'centre panel',
  jaal: 'jaal',
  temple: 'temple spires',
}

export const sentence = (words: string[]) => {
  const text = words.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
