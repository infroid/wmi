import { layoutOf } from '../../../core/layout'
import { MOTIFS } from '../../../core/motifs'
import { Swatch } from '../../cloth/Swatch'
import { BODY_SAMPLES, BORDER_SAMPLES, palluSample } from '../../data/looks'
import { PLATES } from '../../data/plates'
import { BAND_WORDS, BORDER_WORDS, sentence } from '../../data/words'
import { MotifGlyph } from '../MotifGlyph'
import { Plate } from './Plate'

export function BodyPlate() {
  return (
    <Plate part={PLATES.body}>
      <p className="plate-lede">
        The field of the saree: plain, patterned or striped, as offered for your craft. Size each motif from 0.8 to 20
        cm, space it, and set it in a grid, half-drop, brick, scatter or diagonal, mirrored if you like.
      </p>
      <ul className="samples">
        {BODY_SAMPLES.map((sample) => (
          <li key={sample.label}>
            <Swatch design={sample.design} area={{ x: 250, y: 30, w: 30, h: 30 }} label={`${sample.label} in lac and gold`} />
            <p>
              <strong>{sample.label}</strong> <span>shown in {sample.craft}</span>
            </p>
          </li>
        ))}
      </ul>
      <h4>Motifs in the library</h4>
      <div className="glyphs">
        {MOTIFS.map((motif) => (
          <MotifGlyph key={motif.id} id={motif.id} />
        ))}
      </div>
    </Plate>
  )
}

export function BorderPlate() {
  const width = layoutOf(BORDER_SAMPLES[0].design).width
  return (
    <Plate part={PLATES.border}>
      <p className="plate-lede">
        Match the two borders or let them differ. Each can be 1 to 30 cm wide, with up to five fine lines, measured
        in millimetres, between it and the body.
      </p>
      <ul className="strips">
        {BORDER_SAMPLES.map(({ style, design }) => (
          <li key={style}>
            <Swatch design={design} area={{ x: 250, y: width - 14, w: 80, h: 14 }} anchorY={1} />
            <p>{sentence([BORDER_WORDS[style]])}</p>
          </li>
        ))}
      </ul>
      <p className="plate-note">Shown in Kanchipuram silk, 10 cm wide.</p>
    </Plate>
  )
}

export function PalluPlate() {
  const layout = layoutOf(palluSample)
  const body = 12
  const area = { x: layout.pallu.x - body, y: 0, w: layout.pallu.w + body, h: layout.width }
  return (
    <Plate part={PLATES.pallu}>
      <div className="pallu">
        <figure>
          <Swatch design={palluSample} area={area} label="A Kanchipuram pallu built from four bands, numbered below" />
          <div className="bands" aria-hidden="true">
            <span style={{ flexGrow: body }} />
            {layout.sections.map((section, i) => (
              <span key={section.id} style={{ flexGrow: section.rect.w }}>
                {i + 1}
              </span>
            ))}
          </div>
        </figure>
        <div>
          <p className="plate-lede">
            Build the pallu from the body outwards. Each band has its own height, motif and threads.
          </p>
          <ol className="band-key">
            {palluSample.pallu.sections.map((section) => (
              <li key={section.id}>
                {sentence([BAND_WORDS[section.kind]])} <span>{section.heightCm} cm</span>
              </li>
            ))}
          </ol>
          <p className="plate-note">
            Up to 12 bands on a pallu of 30 to 120 cm: {Object.values(BAND_WORDS).join(', ')}, as offered for your
            craft. Add a corner motif if you wish.
          </p>
        </div>
      </div>
    </Plate>
  )
}
