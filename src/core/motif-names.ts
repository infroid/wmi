import type { Design, MotifRef } from './design'
import { libraryMotif } from './motifs'

/** The name to show for a library motif or one the customer drew. */
export function motifName(design: Design, ref: MotifRef): string {
  if (ref.startsWith('custom:')) return design.motifs.find((m) => `custom:${m.id}` === ref)?.name ?? 'Own motif'
  return libraryMotif(ref)?.name ?? ref
}
