import { CHILDREN, COLLECTIONS, SECOND_WIDE, HOUSE_WIDE, MATURE, type Shot } from '../data/campaign'
import { Figure } from './Figure'

function Collections() {
  return (
    <div className="collections">
      {COLLECTIONS.map((collection) => (
        <article className="collection" key={collection.name} aria-labelledby={`collection-${collection.name}`}>
          <div className="collection-words">
            <p className="collection-hindi" lang="hi">{collection.hindi}</p>
            <h3 id={`collection-${collection.name}`}>{collection.name}</h3>
            <p className="collection-role">{collection.role}</p>
            <p className="collection-thought">{collection.thought}</p>
            <p>{collection.text}</p>
          </div>
          {collection.shots.map((shot) => (
            <Figure key={shot.src} shot={shot} />
          ))}
        </article>
      ))}
    </div>
  )
}

function Audience({ name, hindi, line, shots }: { name: string; hindi: string; line: string; shots: Shot[] }) {
  return (
    <div className="audience">
      <div className="audience-head">
        <h4>
          {name} <span lang="hi">{hindi}</span>
        </h4>
        <p>{line}</p>
      </div>
      <div className="audience-grid">
        {shots.map((shot) => (
          <Figure key={shot.src} shot={shot} />
        ))}
      </div>
    </div>
  )
}

export function House() {
  return (
    <section className="chapter house" id="house" aria-labelledby="house-title">
      <header className="wrap chapter-head">
        <h2 id="house-title">One India. Many ways to wear it.</h2>
        <p>Indian in substance, not merely in appearance: material, place and process, made clear.</p>
      </header>
      <div className="wrap">
        <p className="concept-note">
          These pictures are campaign concept art. They set the direction of the house; they are not photographs of
          available merchandise, or of real makers or places.
        </p>
        <Figure shot={HOUSE_WIDE} wide caption={false} />
        <Collections />
        <div className="house-frame">
          <Figure shot={SECOND_WIDE} wide caption={false} />
        </div>
        <div className="generations">
          <header className="generations-head">
            <h3>Every Generation</h3>
            <p>Play, presence and personal style, without costume.</p>
          </header>
          <Audience name="Ankur" hindi="अंकुर" line="Made to move. Made to remember." shots={CHILDREN} />
          <Audience name="Garima" hindi="गरिमा" line="Style gathers character." shots={MATURE} />
        </div>
      </div>
    </section>
  )
}
