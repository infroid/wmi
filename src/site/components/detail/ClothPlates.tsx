import { FIBRES } from '../../../core/catalog'
import { BLOUSE_PIECE_CM, LENGTH_CM } from '../../../core/design'
import { layoutOf } from '../../../core/layout'
import { ZARI_OPTIONS } from '../../../core/options'
import { Swatch } from '../../cloth/Swatch'
import { palluSample, palluWithoutZari, SHOT_SAMPLES } from '../../data/looks'
import { PLATES } from '../../data/plates'
import { Choices } from '../Choices'
import { Plate } from './Plate'

const metres = (cm: number) => (cm / 100).toFixed(1)

export function ClothPlate() {
  return (
    <Plate part={PLATES.cloth}>
      <p className="plate-lede">
        Pick the yarn, the weight, the length and the width. Give warp and weft different colours and the cloth
        shifts as it moves.
      </p>
      <div className="trio">
        {SHOT_SAMPLES.map((sample) => (
          <figure key={sample.label}>
            <Swatch design={sample.design} area={{ x: 300, y: 50, w: 6, h: 5 }} label={`${sample.label}, seen close`} />
            <figcaption>{sample.label}</figcaption>
          </figure>
        ))}
      </div>
      <Choices rows={FIBRES.map((f) => [f.name, f.about])} />
      <p className="plate-note">
        Six yards ({metres(LENGTH_CM['six-yard'])} m) or nine ({metres(LENGTH_CM['nine-yard'])} m), with or without an{' '}
        {BLOUSE_PIECE_CM} cm blouse piece, 100 to 125 cm wide. The studio lists the yarns it offers for each craft.
      </p>
    </Plate>
  )
}

/** The middle of the centre panel, where the peacock sits. */
function peacock() {
  const panel = layoutOf(palluSample).sections[2].rect
  return { x: panel.x + panel.w / 2 - 19, y: panel.y + panel.h / 2 - 19, w: 38, h: 38 }
}

export function ZariPlate() {
  const area = peacock()
  return (
    <Plate part={PLATES.zari}>
      <p className="plate-lede">Say what the gold and silver threads are made of, or leave them out.</p>
      <div className="pair">
        <figure>
          <Swatch design={palluSample} area={area} label="A peacock woven with zari, catching the light" />
          <figcaption>With zari</figcaption>
        </figure>
        <figure>
          <Swatch design={palluWithoutZari} area={area} label="The same peacock in dyed gold yarn, without shine" />
          <figcaption>Without: the same gold, in dyed yarn</figcaption>
        </figure>
      </div>
      <Choices rows={ZARI_OPTIONS.map((z) => [z.name, z.about])} />
      <p className="plate-note">
        On screen the three zaris are drawn alike; they differ in what the thread is made of. The studio offers some
        crafts only with zari, and others only without.
      </p>
    </Plate>
  )
}
