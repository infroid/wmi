import { layoutOf } from '../../../core/layout'
import {
  BACK_NECKS, CUTS, DRAPES, FRONT_NECKS, LININGS, measureOf, OPENINGS, PADDING, PETTICOATS, SLEEVES, TASSELS,
  type Option,
} from '../../../core/options'
import { Swatch } from '../../cloth/Swatch'
import { namedSample } from '../../data/looks'
import { PLATES } from '../../data/plates'
import { Choices } from '../Choices'
import { Plate } from './Plate'

const names = (options: readonly Option[]) => options.map((o) => o.name).join(', ')

const SHEET = ['bl_bust', 'bl_waist', 'bl_shoulder', 'bl_back_neck_depth', 'bl_armhole', 'bl_sleeve_length']

export function NamesPlate() {
  const blouse = layoutOf(namedSample).blouse
  if (!blouse) return null
  const area = { x: 8, y: blouse.y + blouse.h * 0.3 - 11, w: 64, h: blouse.h * 0.48 + 20 }
  return (
    <Plate part={PLATES.names}>
      <div className="split">
        <figure>
          <Swatch design={namedSample} area={area} label="The name अनन्या and the date 14 · 11 · 2027 woven into a blouse piece" />
          <figcaption>Example lettering, on the blouse piece.</figcaption>
        </figure>
        <div>
          <p className="plate-lede">A name, a date, a short line, in any script.</p>
          <Choices
            rows={[
              ['Where', 'Pallu end, pallu corner, inner end, back of the blouse, sleeve'],
              ['How', 'Woven, embroidered or painted, as the craft allows'],
              ['How much', 'Up to six pieces of lettering, 40 characters each, 0.8 to 15 cm high'],
            ]}
          />
          <p className="plate-note">The atelier checks that your lettering can be made.</p>
        </div>
      </div>
    </Plate>
  )
}

export function BlousePlate() {
  return (
    <Plate part={PLATES.blouse}>
      <p className="plate-lede">Unstitched cloth, or a blouse cut to your measure.</p>
      <div className="split">
        <Choices
          rows={[
            ['Front neck', names(FRONT_NECKS)],
            ['Back neck', names(BACK_NECKS)],
            ['Sleeve', names(SLEEVES)],
            ['Opening', names(OPENINGS)],
            ['Cut', names(CUTS)],
            ['Padding', names(PADDING)],
            ['Lining', names(LININGS)],
            ['Details', 'Colour, motif, sleeve border, piping, latkan tassels'],
          ]}
        />
        <div className="sheet">
          <h4>From the measurement sheet</h4>
          <dl>
            {SHEET.map((id) => {
              const measure = measureOf(id)
              return (
                <div key={id}>
                  <dt>
                    {measure?.name} <span aria-hidden="true">cm</span>
                  </dt>
                  <dd>{measure?.how}</dd>
                </div>
              )
            })}
          </dl>
          <p className="plate-note">
            The studio asks only for what your design needs. Or send a blouse that fits, ask for a video fitting, or
            decide with the atelier.
          </p>
        </div>
      </div>
    </Plate>
  )
}

export function FinishPlate() {
  return (
    <Plate part={PLATES.finish}>
      <p className="plate-lede">The last decisions are the ones you feel when you wear it.</p>
      <div className="split">
        <Choices
          rows={[
            ['Fall', 'Colour of your choice, or none'],
            ['Hem', 'Pico, or left plain'],
            ['Pallu tassels', `${names(TASSELS)}. 2 to 20 cm, in your colour`],
            ['Petticoat', names(PETTICOATS)],
            ['Pre-stitched', 'For a saree you can step into'],
          ]}
        />
        <div>
          <h4>The drape you will wear</h4>
          <ul className="drapes">
            {DRAPES.map((drape) => (
              <li key={drape.id}>
                <strong>{drape.name}</strong> {drape.about}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Plate>
  )
}
