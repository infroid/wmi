import type { ReactNode } from 'react'
import type { PlateInfo } from '../../data/plates'

/** One part of the saree: its names, then the words and cloth that show it. */
export function Plate({ part, children }: { part: PlateInfo; children: ReactNode }) {
  return (
    <article className="plate" id={part.id} aria-labelledby={`${part.id}-title`}>
      <header className="plate-head">
        <p lang="hi">{part.hindi}</p>
        <h3 id={`${part.id}-title`}>{part.title}</h3>
      </header>
      {children}
    </article>
  )
}
