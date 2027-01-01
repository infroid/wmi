/** "Find a setting": plain words to the part where it lives. */
import type { Part } from '../core/spec'

export const SETTINGS: readonly [string, Part][] = [
  ['Craft and weave', 'cloth'], ['Silk, cotton or other yarn', 'cloth'], ['Zari, gold and silver thread', 'cloth'],
  ['Six or nine yards', 'cloth'], ['Blouse piece', 'cloth'], ['Width and drape weight', 'cloth'],
  ['Body colour', 'body'], ['Two-tone shot colour', 'body'], ['Motif, buti and jaal', 'body'], ['Motif size and spacing', 'body'],
  ['Stripes and checks', 'body'], ['Border style and width', 'border'], ['Different upper and lower borders', 'border'],
  ['Fine lines beside the border', 'border'], ['Pallu colour and length', 'pallu'], ['Pallu bands', 'pallu'], ['Corner motif', 'pallu'],
  ['Names, initials and dates', 'names'], ['Draw your own motif', 'names'],
  ['Blouse neck and sleeves', 'blouse'], ['Blouse padding, lining and piping', 'blouse'],
  ['Tassels and kuchu', 'finish'], ['Fall and pico', 'finish'], ['Petticoat', 'finish'], ['Pre-stitched saree', 'finish'],
  ['Drape style', 'fit'], ['Measurements', 'fit'],
]
