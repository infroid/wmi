/** The 24 approved campaign images. All are concept art, never shown as merchandise. */
export type Shot = { src: string; alt: string; label: string }

const shot = (src: string, label: string, alt: string): Shot => ({ src: `campaign/${src}.webp`, label, alt })

export const HOUSE_WIDE = shot('women/hero-wide', 'Women', 'Woman in an ivory and deep lac sari standing in a sandstone hall')
export const SECOND_WIDE = shot('men/hero-wide', 'Men', 'Man in an ivory kurta and deep lac shawl leaning beside a sandstone doorway')

export const COLLECTIONS = [
  {
    name: 'Virasat',
    hindi: 'विरासत',
    role: 'The heirloom expression',
    thought: 'What we keep.',
    text: 'Rare textiles and exacting handwork, for pieces meant to be kept.',
    shots: [
      shot('women/virasat', 'Women', 'Woman in an ivory and deep lac heirloom sari in a carved hall'),
      shot('men/virasat', 'Men', 'Man in an ivory ceremonial sherwani with a deep lac shawl'),
    ],
  },
  {
    name: 'Kriti',
    hindi: 'कृति',
    role: 'The signature expression',
    thought: 'What we create.',
    text: 'Considered design and refined material, shaped into a modern, versatile wardrobe.',
    shots: [
      shot('women/kriti', 'Women', 'Woman in an ivory kurta with a deep lac woven stole'),
      shot('men/kriti', 'Men', 'Man in a finely worked ivory kurta with a deep lac stole'),
    ],
  },
  {
    name: 'Sahaj',
    hindi: 'सहज',
    role: 'The essential expression',
    thought: 'What we live in.',
    text: 'Breathable cloth and effortless silhouettes, made for every day.',
    shots: [
      shot('women/sahaj', 'Women', 'Woman in a soft ivory sari in natural courtyard light'),
      shot('men/sahaj', 'Men', 'Man in an understated ivory kurta and woven wrap'),
    ],
  },
]

export const CHILDREN: Shot[] = [
  shot('girls/virasat-lehenga', 'Virasat', 'Girl in an ivory and lac festive lehenga'),
  shot('boys/virasat-waistcoat', 'Virasat', 'Boy in an ivory kurta and textured waistcoat'),
  shot('girls/kriti-ivory-waistcoat', 'Kriti', 'Girl in an ivory kurta and embroidered waistcoat'),
  shot('boys/kriti-embroidered-kurta', 'Kriti', 'Boy in a finely embroidered ivory kurta'),
  shot('girls/sahaj-sage-set', 'Sahaj', 'Girl in a soft sage kurta set'),
  shot('boys/sahaj-sage-kurta', 'Sahaj', 'Boy in a relaxed sage kurta and ivory trousers'),
  shot('girls/sahaj-blue-set', 'Sahaj', 'Girl walking in a pale blue kurta set'),
  shot('boys/sahaj-blue-kurta', 'Sahaj', 'Boy in a pale blue kurta beside the water'),
]

export const MATURE: Shot[] = [
  shot('mature-women/hero', 'Garima', 'Woman with silver in her hair, in an ivory sari with a deep lac border'),
  shot('mature-men/hero', 'Garima', 'Man with a greying beard in an ivory kurta with a deep lac shawl'),
  shot('mature-women/virasat', 'Virasat', 'Mature woman in a deep lac silk sari'),
  shot('mature-men/virasat', 'Virasat', 'Mature man in a worked ivory sherwani with a deep lac shawl'),
  shot('mature-women/kriti', 'Kriti', 'Mature woman in a soft sage embroidered kurta set'),
  shot('mature-men/kriti', 'Kriti', 'Mature man in a pale sage kurta'),
  shot('mature-women/sahaj', 'Sahaj', 'Mature woman in a lightly woven ivory sari'),
  shot('mature-men/sahaj', 'Sahaj', 'Mature man in a minimal ivory kurta'),
]
