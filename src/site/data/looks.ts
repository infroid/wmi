/** The sample sarees shown on the site, built from the same craft looks the studio starts from. */
import { craftOf, startFrom } from '../../core/crafts'
import { newDesign, type Body, type BorderStyle, type Design, type TextMark } from '../../core/design'

const cache = new Map<string, Design>()

/** The starting look of a craft. Cached so a swatch keeps one object between renders. */
export function craftLook(craftId: string): Design {
  const known = cache.get(craftId)
  if (known) return known
  const design = startFrom(craftId, newDesign('site'))
  cache.set(craftId, design)
  return design
}

/** Crafts offered under the first screen: strong colour first, each unlike the others. */
export const HERO_CRAFTS = [
  'kanchipuram-silk', 'banarasi-kadhwa', 'paithani', 'uppada-jamdani', 'pochampally-ikat', 'kutch-ajrakh', 'leheriya',
] as const

const kanchi = craftLook('kanchipuram-silk')

const gold = '#D2A862'

const plain = (warp: string, weft: string): Design => ({ ...kanchi, body: { ...kanchi.body, warp, weft, pattern: 'plain' } })

const red = '#A3172A'
const blue = '#0E5A6E'

/** Shot cloth, taken apart: each yarn alone, then the two woven together. */
export const SHOT_SAMPLES = [
  { label: 'Warp: kumkum red', design: plain(red, red) },
  { label: 'Weft: peacock blue', design: plain(blue, blue) },
  { label: 'Woven together', design: plain(red, blue) },
]

function bodySample(craftId: string, over: Partial<Body>): Design {
  const base = craftLook(craftId)
  return { ...base, body: { ...base.body, ...over } }
}

const lac = { warp: '#6B1E33', weft: '#6B1E33', motifColour: gold, accent: '#0F6B52', stripeColour: gold }

/** One field pattern each, in a craft that offers it. */
export const BODY_SAMPLES: { label: string; craft: string; design: Design }[] = (
  [
    ['Butis', 'banarasi-kadhwa', { ...lac, pattern: 'butis', motif: 'ashrafi', motifSizeCm: 4, spacingCm: 9 }],
    ['Jaal', 'banarasi-kadhwa', { ...lac, pattern: 'jaal', motif: 'phool', motifSizeCm: 5, spacingCm: 9 }],
    ['Stripes', 'chanderi', { ...lac, pattern: 'stripes', stripeWidthCm: 1, stripeGapCm: 3 }],
    ['Checks', 'kanchipuram-silk', { ...lac, pattern: 'checks', stripeWidthCm: 0.7, stripeGapCm: 5 }],
    ['Bands', 'kanchipuram-silk', { ...lac, pattern: 'bands', stripeWidthCm: 2, stripeGapCm: 6 }],
    ['Leheriya waves', 'leheriya', { ...lac, pattern: 'leheriya', stripeWidthCm: 2, stripeGapCm: 4 }],
  ] as const
).map(([label, craft, over]) => ({ label, craft: craftOf(craft).name, design: bodySample(craft, over) }))

function borderSample(style: BorderStyle): Design {
  const motif = style === 'motif' ? 'parrot' : style === 'vine' ? 'phool' : 'gopuram'
  const edge = { ...kanchi.border.bottom, style, motif, widthCm: 10 }
  return { ...kanchi, border: { top: edge, bottom: edge, linked: true } }
}

/** The six border styles, all of them ones Kanchipuram silk is made with. */
export const BORDER_SAMPLES = (['temple', 'rudraksha', 'vine', 'motif', 'stripes', 'plain'] as const).map((style) => ({
  style,
  design: borderSample(style),
}))

/** A pallu whose band heights add up to its length, so the key matches the cloth. */
export const palluSample: Design = {
  ...kanchi,
  pallu: { ...kanchi.pallu, lengthCm: kanchi.pallu.sections.reduce((sum, s) => sum + s.heightCm, 0) },
}

const mark = (id: string, text: string, placement: TextMark['placement'], heightCm: number): TextMark => ({
  id, text, placement, heightCm, colour: gold, technique: 'woven',
})

export const palluWithoutZari: Design = { ...palluSample, zari: 'none' }

export const namedSample: Design = {
  ...kanchi,
  blouse: { ...kanchi.blouse, motif: 'none', sleeveBorder: false },
  texts: [mark('t1', 'अनन्या', 'blouse-back', 7), mark('t2', '14 · 11 · 2027', 'blouse-sleeve', 3.5)],
}

/** The example order sheet: a wedding saree with a stitched blouse. */
export const orderSample: Design = {
  ...palluSample,
  texts: [mark('t1', 'अनन्या', 'pallu-end', 4), mark('t2', '14 · 11 · 2027', 'blouse-back', 2.5)],
  blouse: { ...palluSample.blouse, make: 'stitched' },
  fit: { ...palluSample.fit, method: 'sample-blouse' },
}
