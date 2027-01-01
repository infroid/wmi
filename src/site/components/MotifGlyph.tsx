import { libraryMotif } from '../../core/motifs'

/** A library motif drawn small, with its name. */
export function MotifGlyph({ id }: { id: string }) {
  const motif = libraryMotif(id)
  if (!motif) return null
  return (
    <figure className="glyph">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {motif.layers.map((layer, i) => (
          <path key={i} d={layer.d} className={`ink-${layer.ink}`} />
        ))}
      </svg>
      <figcaption>{motif.name}</figcaption>
    </figure>
  )
}
