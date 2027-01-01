import { useState } from 'react'
import { CRAFTS } from '../../core/crafts'
import { CraftRow } from './CraftRow'

const KINDS = [...new Set(CRAFTS.map((craft) => craft.kind))]

export function Crafts() {
  // One craft stands open where there is room to read it beside the rest; decided once, then it is yours.
  const [wide] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  return (
    <section className="chapter crafts" id="crafts" aria-labelledby="crafts-title">
      <header className="wrap chapter-head">
        <h2 id="crafts-title">Choose how it is made.</h2>
        <p>
          {CRAFTS.length} crafts, each tied to a place. For each, the studio offers a set list of yarns, patterns,
          borders and pallu bands. A Geographical Indication (GI) name goes on a finished saree only when its maker is a
          registered authorised user.
        </p>
      </header>
      <div className="wrap">
        {KINDS.map((kind) => (
          <div className="kind" key={kind}>
            <h3>{kind}</h3>
            <div>
              {CRAFTS.filter((craft) => craft.kind === kind).map((craft) => (
                <CraftRow key={craft.id} craft={craft} open={wide && craft === CRAFTS[0]} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
