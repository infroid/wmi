import type { Shot } from '../data/campaign'
import { asset } from '../data/links'

/** A campaign image, always whole: its own shape, never cropped. */
export function Figure({ shot, wide = false, caption = true }: { shot: Shot; wide?: boolean; caption?: boolean }) {
  return (
    <figure className={wide ? 'shot shot-wide' : 'shot'}>
      <img
        src={asset(shot.src)}
        alt={shot.alt}
        width={wide ? 1672 : 1122}
        height={wide ? 941 : 1402}
        loading="lazy"
        decoding="async"
      />
      {caption && <figcaption>{shot.label}</figcaption>}
    </figure>
  )
}
