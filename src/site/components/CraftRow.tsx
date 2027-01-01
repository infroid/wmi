import { fibre } from '../../core/catalog'
import { colourName } from '../../core/colour'
import type { Craft } from '../../core/catalog'
import { layoutOf } from '../../core/layout'
import { Swatch } from '../cloth/Swatch'
import { studioLink } from '../data/links'
import { craftLook } from '../data/looks'
import { BAND_WORDS, BORDER_WORDS, PATTERN_WORDS, sentence } from '../data/words'
import { Choices } from './Choices'
import { MotifGlyph } from './MotifGlyph'

const host = (url: string) => new URL(url).hostname.replace(/^www\./, '')

function zariWords(craft: Craft): string {
  if (!craft.zari) return 'Not offered here with zari'
  return craft.zariRequired ? 'Pure, imitation or metallic' : 'Pure, imitation, metallic or none'
}

/** Whether the studio lets this craft set motifs in its body; without that its motif list has no use to show. */
const placesMotifs = (craft: Craft) => craft.patterns.some((p) => p === 'butis' || p === 'jaal')

function personalise(craft: Craft): [string, string][] {
  const ground = craft.ground?.map((hex) => colourName(hex).toLowerCase())
  return [
    ['Yarn', craft.fibres.map((id) => fibre(id)?.name ?? id).join(', ')],
    ['Body', sentence(craft.patterns.map((p) => PATTERN_WORDS[p]))],
    ['Borders', sentence(craft.borders.map((b) => BORDER_WORDS[b]))],
    ['Pallu bands', sentence(craft.pallu.map((k) => BAND_WORDS[k]))],
    ['Zari', zariWords(craft)],
    ...(ground ? ([['Ground', `Stays within ${ground.join(', ')}`]] as [string, string][]) : []),
    ['Your own drawing or name', craft.ownDrawingNote],
  ]
}

function CraftFacts({ craft }: { craft: Craft }) {
  return (
    <div className="craft-facts">
      <p className="craft-technique">{craft.technique}</p>
      {craft.gi && (
        <p className="craft-gi">
          GI name: <strong>{craft.gi}</strong>. It goes on a finished saree only when its maker is a registered
          authorised user.
        </p>
      )}
      <ul className="craft-limits">
        {craft.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p className="craft-sources">
        Read the source:{' '}
        {craft.sources.map((source, i) => (
          <span key={source.url}>
            {i > 0 && '; '}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.claim} ({host(source.url)})
            </a>
          </span>
        ))}
      </p>
    </div>
  )
}

/** One craft in the register: closed, a strip of its cloth; open, everything it can and cannot do. */
export function CraftRow({ craft, open }: { craft: Craft; open: boolean }) {
  const design = craftLook(craft.id)
  const layout = layoutOf(design)
  const strip = { x: layout.pallu.x - 70, y: layout.width - 26, w: 150, h: 26 }
  const end = { x: layout.pallu.x - 25, y: 0, w: layout.pallu.w + 25, h: layout.width }

  return (
    <details className="craft" open={open}>
      <summary>
        <span className="craft-name">{craft.name}</span>
        <span className="craft-place">{craft.place}</span>
        <Swatch design={design} area={strip} anchorX={1} anchorY={1} />
        <span className="craft-mark" aria-hidden="true" />
      </summary>
      <div className="craft-body">
        <CraftFacts craft={craft} />
        <div className="craft-choose">
          <Choices rows={personalise(craft)} />
          {placesMotifs(craft) && (
            <div className="glyphs" aria-label={`Motifs the studio suggests for ${craft.name}`}>
              {craft.motifs.map((id) => (
                <MotifGlyph key={id} id={id} />
              ))}
            </div>
          )}
        </div>
        <div className="craft-cloth">
          <Swatch design={design} area={end} label={`The pallu of a ${craft.name} starting look`} />
          <a className="btn btn-primary" href={studioLink(craft.id)}>
            Start with {craft.name}
          </a>
        </div>
      </div>
    </details>
  )
}
