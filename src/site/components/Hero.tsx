import { useState } from 'react'
import { craftOf } from '../../core/crafts'
import { studioLink } from '../data/links'
import { craftLook, HERO_CRAFTS } from '../data/looks'
import { Bolt } from './Bolt'

function CraftPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <fieldset className="picker">
      <legend>See the cloth in</legend>
      {HERO_CRAFTS.map((id) => (
        <label key={id}>
          <input type="radio" name="hero-craft" checked={id === value} onChange={() => onChange(id)} />
          <span>{craftOf(id).name}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function Hero() {
  const [craftId, setCraftId] = useState<string>(HERO_CRAFTS[0])
  const craft = craftOf(craftId)

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-words">
        <div>
          <p className="kicker">Wear your roots. Wear My India.</p>
          <h1 id="hero-title">Design your own saree, made to order.</h1>
        </div>
        <div className="hero-side">
          <p>
            Choose the craft, the yarn and the zari. Set each band of the pallu, add a name, plan the blouse. The
            atelier confirms what can be made, the price and the time.
          </p>
          <p className="actions">
            <a className="btn btn-primary btn-large" href={studioLink()}>
              Design your saree
            </a>
            <a className="text-link" href="#detail">
              See what you can change
            </a>
          </p>
        </div>
      </div>
      <div className="wrap">
        <Bolt design={craftLook(craftId)} craft={craft} />
        <div className="hero-choose">
          <CraftPicker value={craftId} onChange={setCraftId} />
          <a className="text-link" href={studioLink(craftId)}>
            Start with {craft.name}
          </a>
        </div>
      </div>
    </section>
  )
}
