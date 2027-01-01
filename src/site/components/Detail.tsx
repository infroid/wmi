import { PLATES } from '../data/plates'
import { studioLink } from '../data/links'
import { ClothPlate, ZariPlate } from './detail/ClothPlates'
import { MotifPlate } from './detail/MotifPlate'
import { BodyPlate, BorderPlate, PalluPlate } from './detail/PatternPlates'
import { BlousePlate, FinishPlate, NamesPlate } from './detail/WearPlates'

export function Detail() {
  return (
    <section className="chapter detail" id="detail" aria-labelledby="detail-title">
      <header className="wrap chapter-head">
        <h2 id="detail-title">Decide it down to the thread.</h2>
        <p>
          A saree is many decisions. The studio lets you make each one, and says so when a choice needs the
          atelier&rsquo;s word.
        </p>
      </header>
      <div className="wrap detail-layout">
        <nav className="contents" aria-label="Parts of the saree">
          <ol>
            {Object.values(PLATES).map((plate) => (
              <li key={plate.id}>
                <a href={`#${plate.id}`}>{plate.title}</a>
              </li>
            ))}
          </ol>
          <a className="btn btn-primary" href={studioLink()}>Open the studio</a>
        </nav>
        <div className="plates">
          <ClothPlate />
          <ZariPlate />
          <BodyPlate />
          <BorderPlate />
          <PalluPlate />
          <NamesPlate />
          <MotifPlate />
          <BlousePlate />
          <FinishPlate />
        </div>
      </div>
    </section>
  )
}
