import type { Craft } from '../../core/catalog'
import { totalLengthCm, type Design } from '../../core/design'
import { layoutOf, type Layout } from '../../core/layout'
import { Swatch } from '../cloth/Swatch'
import { useMedia } from '../cloth/useMedia'

const measure = (cm: number) => (cm >= 100 ? `${(cm / 100).toFixed(1)} m` : `${Math.round(cm)} cm`)

/** The named stretches of cloth that show from `from` onwards. */
function stretches(layout: Layout, from: number) {
  const parts = [
    { name: 'Blouse piece', start: 0, length: layout.blouse?.w ?? 0 },
    { name: 'Body', start: layout.body.x, length: layout.body.w },
    { name: 'Pallu', start: layout.pallu.x, length: layout.pallu.w },
  ]
  return parts
    .map((part) => ({ ...part, shown: part.start + part.length - Math.max(part.start, from) }))
    .filter((part) => part.shown > 0)
}

/** The whole saree laid flat, with its lengths. A narrow screen shows the pallu end, large enough to see. */
export function Bolt({ design, craft }: { design: Design; craft: Craft }) {
  const narrow = useMedia('(max-width: 640px)')
  const layout = layoutOf(design)
  const from = narrow ? layout.length - 210 : 0
  const area = { x: from, y: 0, w: layout.length - from, h: layout.width }

  return (
    <figure className="bolt">
      <Swatch
        design={design}
        area={area}
        label={`A ${craft.name} saree laid flat${narrow ? ', the pallu end' : ''}, with its borders and pallu`}
      />
      <ol className="ruler" aria-label="Lengths along the cloth">
        {stretches(layout, from).map((part) => (
          <li key={part.name} style={{ flexGrow: part.shown }}>
            <span>{part.name}</span> <span>{measure(part.length)}</span>
          </li>
        ))}
      </ol>
      <figcaption>
        {craft.name}, {craft.place}. {(totalLengthCm(design) / 100).toFixed(1)} m by {layout.width} cm, painted
        from the same design the studio edits. Screen colour is a guide: dyed yarn and zari look different in the hand.
      </figcaption>
    </figure>
  )
}
