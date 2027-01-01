/**
 * The crafts a customer can commission, with what each can honestly make. Facts and limits come from the
 * sources listed on each craft and in docs/findings/saree-craft-research.md. A GI name goes on a finished
 * saree only when its maker is a registered authorised user; the atelier confirms that on every order.
 */
import { fibre, type Craft, type FibreInfo, type Hints, type Process, type Source } from './catalog'
import { isZari } from './colour'
import type { Border, BodyPattern, BorderStyle, Design, PalluSection, PalluSectionKind, TextMark, ZariKind } from './design'

const GOLD = '#D2A862'
const SILVER = '#C9CCD1'

const ALL_PALLU: PalluSectionKind[] = ['plain', 'stripes', 'motif-row', 'panel', 'jaal', 'temple']
const SIMPLE_PALLU: PalluSectionKind[] = ['plain', 'stripes', 'motif-row']

// Check each title, status and expiry on the live GI registry before real orders (docs/findings/saree-craft-research.md).
/** Lists handloom GIs only, so it backs the woven crafts. */
const GI_TITLES: Source = {
  claim: 'GI titles, from a written answer in Parliament',
  url: 'https://eparlib.nic.in/bitstream/123456789/957752/1/AU1975.pdf',
}

/** The print, paint, tie-dye and embroidery titles. */
const GI_REGISTER: Source = {
  claim: 'GI registrations, IP India',
  url: 'https://www.ipindia.gov.in/storage/uploads/docs-operator/aa9ef4c8-ae0e-4717-9181-52b6a9479b82.pdf',
}

function hints(process: Process, threadsPerCm = 9): Hints {
  return { process, threadsPerCm, sheen: 0.6, sheer: 0 }
}

type Palette = { body: string; weft?: string; motif: string; accent: string; edge: string; thread: string; pallu: string }

type Look = {
  fibre: string
  zari: ZariKind
  palette: Palette
  pattern: BodyPattern
  motif: string
  size: number
  spacing: number
  border: BorderStyle
  borderCm: number
  borderMotif?: string
  sections: [PalluSectionKind, number, string?][]
  corner?: string
  stripe?: [number, number, string]
}

/** Build a complete starting saree from a short description of the look. */
function look(craft: string, spec: Look): (design: Design) => Design {
  return (design) => {
    const { palette } = spec
    // Motif details in the ground's own colour would vanish, so the border then takes the body's.
    const borderAccent = palette.accent === palette.edge ? palette.body : palette.accent
    const border: Border = {
      style: spec.border,
      widthCm: spec.borderCm,
      ground: palette.edge,
      thread: palette.thread,
      accent: borderAccent,
      motif: spec.borderMotif ?? spec.motif,
      lines: spec.border === 'none' ? [] : [{ widthMm: 4, colour: palette.thread }, { widthMm: 2, colour: palette.accent }],
    }
    const sections: PalluSection[] = spec.sections.map(([kind, heightCm, motif], i) => ({
      id: `s${i + 1}`,
      kind,
      heightCm,
      motif: motif ?? spec.motif,
      thread: palette.thread,
      accent: palette.accent,
    }))
    const [stripeWidthCm, stripeGapCm, stripeColour] = spec.stripe ?? [1, 5, palette.thread]
    return {
      ...design,
      craft,
      zari: spec.zari,
      cloth: { ...design.cloth, fibre: spec.fibre },
      body: {
        ...design.body,
        warp: palette.body,
        weft: palette.weft ?? palette.body,
        pattern: spec.pattern,
        motif: spec.motif,
        motifSizeCm: spec.size,
        spacingCm: spec.spacing,
        motifColour: palette.motif,
        accent: palette.accent,
        stripeWidthCm,
        stripeGapCm,
        stripeColour,
      },
      border: { top: border, bottom: { ...border }, linked: true },
      pallu: {
        ...design.pallu,
        ground: palette.pallu,
        sections,
        corner: spec.corner ?? 'none',
      },
      blouse: {
        ...design.blouse,
        colour: palette.edge,
        motif: spec.pattern === 'plain' || spec.pattern === 'leheriya' ? 'none' : spec.motif,
        piping: false,
        pipingColour: palette.thread,
      },
      finishing: { ...design.finishing, fallColour: palette.body, tasselColour: palette.thread, petticoatColour: palette.body },
    }
  }
}

export const CRAFTS: readonly Craft[] = [
  {
    id: 'banarasi-kadhwa',
    name: 'Banarasi kadhwa',
    kind: 'Handloom weave',
    place: 'Varanasi region, Uttar Pradesh',
    gi: 'Banaras Brocades and Sarees',
    technique: 'Each motif is woven with its own extra weft that turns back inside the motif, so nothing is cut away.',
    hints: hints('weave', 10),
    fibres: ['katan-silk', 'kora-silk', 'tissue-silk', 'georgette'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['none', 'plain', 'temple', 'vine', 'motif', 'stripes'],
    pallu: ALL_PALLU,
    motifs: ['ashrafi', 'paisley', 'lotus', 'phool', 'mogra', 'patti', 'peacock', 'elephant'],
    ownDrawing: 'woven',
    ownDrawingNote: 'Your motif or lettering is graphed thread by thread and set up on the loom for your saree.',
    zari: true,
    notes: ['Curves and letters step along the thread grid.', 'Warp colour is set for a whole warp, so the exact shade needs checking.'],
    sources: [
      { claim: 'Kadhwa technique (weaver-retailer description)', url: 'https://khinkhwab.com/blogs/news/what-is-kadwa-weaving' },
      { claim: 'Motifs, borders and fabric bases', url: 'https://en.wikipedia.org/wiki/Banarasi_sari' },
      GI_TITLES,
    ],
    look: look('banarasi-kadhwa', {
      fibre: 'katan-silk', zari: 'pure',
      palette: { body: '#6B1E33', motif: GOLD, accent: '#0F6B52', edge: '#3A1420', thread: GOLD, pallu: '#3A1420' },
      pattern: 'butis', motif: 'ashrafi', size: 3.5, spacing: 9, border: 'temple', borderCm: 9, borderMotif: 'paisley',
      sections: [['stripes', 10], ['motif-row', 14, 'paisley'], ['jaal', 52, 'lotus'], ['temple', 14]], corner: 'paisley',
    }),
  },
  {
    id: 'banarasi-cutwork',
    name: 'Banarasi cutwork',
    kind: 'Handloom weave',
    place: 'Varanasi region, Uttar Pradesh',
    gi: 'Banaras Brocades and Sarees',
    technique: 'The pattern weft runs from edge to edge and the loose threads behind are cut after weaving.',
    hints: hints('weave', 10),
    fibres: ['katan-silk', 'kora-silk', 'georgette'],
    patterns: ['plain', 'butis', 'jaal', 'stripes'],
    borders: ['plain', 'vine', 'motif', 'stripes', 'temple'],
    pallu: ALL_PALLU,
    motifs: ['phool', 'ashrafi', 'mogra', 'patti', 'paisley'],
    ownDrawing: 'woven',
    ownDrawingNote: 'A repeating motif can be graphed. Very small isolated letters are a poor fit for cutwork.',
    zari: true,
    notes: ['The reverse shows clipped thread ends.', 'Treat it gently: cut ends can loosen with hard wear.'],
    sources: [
      { claim: 'Cutwork (katrawan) structure', url: 'https://en.wikipedia.org/wiki/Silk_industry_in_the_Indian_subcontinent' },
      GI_TITLES,
    ],
    look: look('banarasi-cutwork', {
      fibre: 'kora-silk', zari: 'imitation',
      palette: { body: '#E3A5A8', motif: '#F8F5EE', accent: '#8A9481', edge: '#E3A5A8', thread: SILVER, pallu: '#E3A5A8' },
      pattern: 'jaal', motif: 'phool', size: 4, spacing: 9, border: 'vine', borderCm: 7, borderMotif: 'mogra',
      sections: [['stripes', 10], ['jaal', 66, 'phool'], ['motif-row', 14, 'mogra']],
    }),
  },
  {
    id: 'kanchipuram-silk',
    name: 'Kanchipuram silk',
    kind: 'Handloom weave',
    place: 'Kanchipuram, Tamil Nadu',
    gi: 'Kancheepuram Silk',
    technique: 'Three shuttles interlock a contrast border with the body, and a contrast pallu is joined on a second warp.',
    hints: hints('weave', 10),
    fibres: ['mulberry-silk'],
    patterns: ['plain', 'butis', 'stripes', 'checks', 'bands'],
    borders: ['plain', 'temple', 'stripes', 'rudraksha', 'motif', 'vine'],
    pallu: ALL_PALLU,
    motifs: ['gopuram', 'rudraksha', 'peacock', 'phool', 'parrot', 'elephant', 'ashrafi'],
    ownDrawing: 'woven',
    ownDrawingNote: 'A new motif or monogram is graphed and set on the jacquard before weaving.',
    zari: true,
    notes: ['The pallu join stays faintly visible. That is how it is made.', 'Warp colour is shared by a long warp, so the exact shade needs checking.'],
    sources: [
      { claim: 'Korvai, petni and jacquards', url: 'https://en.vikaspedia.in/social-welfare/entrepreneurship/indian-handloom/kancheepuram-silk-sarees' },
      { claim: 'Border motifs and three shuttles', url: 'https://kancheepuram.nic.in/about-district/gi-tag-product-kancheevaram-silks-and-sarees/' },
      GI_TITLES,
    ],
    look: look('kanchipuram-silk', {
      fibre: 'mulberry-silk', zari: 'pure',
      palette: { body: '#0F6B52', motif: GOLD, accent: '#A3172A', edge: '#A3172A', thread: GOLD, pallu: '#A3172A' },
      pattern: 'butis', motif: 'rudraksha', size: 2.6, spacing: 8, border: 'temple', borderCm: 13, borderMotif: 'gopuram',
      sections: [['temple', 14], ['stripes', 16], ['panel', 40, 'peacock'], ['stripes', 16]],
    }),
  },
  {
    id: 'paithani',
    name: 'Paithani',
    kind: 'Handloom weave',
    place: 'Paithan and Yeola, Maharashtra',
    gi: 'Paithani Sarees and Fabrics',
    technique: 'Coloured figures are built by hand in tapestry weave with interlocked wefts, so the face is nearly reversible.',
    hints: hints('weave', 9),
    fibres: ['mulberry-silk'],
    patterns: ['plain', 'butis'],
    borders: ['plain', 'motif', 'vine', 'stripes'],
    pallu: ALL_PALLU,
    motifs: ['peacock', 'parrot', 'lotus', 'ashrafi', 'paisley'],
    ownDrawing: 'woven',
    ownDrawingNote: 'Tapestry weaving can follow a new drawing or monogram. Every added colour is placed by hand.',
    zari: true,
    notes: ['Flat colour with stepped edges: no hairlines or shading.', 'A warp is usually set for two sarees.'],
    sources: [{ claim: 'Technique, motifs and borders', url: 'https://en.wikipedia.org/wiki/Paithani' }, GI_TITLES],
    look: look('paithani', {
      fibre: 'mulberry-silk', zari: 'pure',
      palette: { body: '#4B2352', motif: GOLD, accent: '#4E9A3C', edge: '#0E5A6E', thread: GOLD, pallu: '#B48A55' },
      pattern: 'butis', motif: 'ashrafi', size: 2.8, spacing: 11, border: 'motif', borderCm: 11, borderMotif: 'parrot',
      sections: [['stripes', 12], ['motif-row', 16, 'parrot'], ['panel', 46, 'peacock'], ['motif-row', 16, 'lotus']],
    }),
  },
  {
    id: 'chanderi',
    name: 'Chanderi',
    kind: 'Handloom weave',
    place: 'Chanderi, Madhya Pradesh',
    gi: 'Chanderi Sarees',
    technique: 'A sheer weave, typically of raw silk warp and very fine cotton weft, with patterns lifted by an extra weft.',
    hints: hints('weave', 11),
    fibres: ['silk-cotton', 'mulberry-silk', 'fine-cotton'],
    patterns: ['plain', 'butis', 'stripes', 'checks'],
    borders: ['plain', 'stripes', 'temple'],
    pallu: ['plain', 'stripes', 'motif-row', 'panel'],
    motifs: ['ashrafi', 'phool', 'peacock', 'mogra', 'patti'],
    ownDrawing: 'woven',
    ownDrawingNote: 'A small butti or monogram can be woven. The border takes only simple repeats.',
    zari: true,
    notes: ['The sheer ground suits light, open patterns.', 'The border cannot carry drawings or lettering.'],
    sources: [{ claim: 'Yarns, sheerness and extra weft', url: 'https://en.vikaspedia.in/social-welfare/entrepreneurship/indian-handloom/chanderi-saree-and-cotton-silk-dress-material' }, GI_TITLES],
    look: look('chanderi', {
      fibre: 'silk-cotton', zari: 'imitation',
      palette: { body: '#F1E9DA', motif: GOLD, accent: '#C9607A', edge: '#C9A987', thread: GOLD, pallu: '#F1E9DA' },
      pattern: 'butis', motif: 'ashrafi', size: 2.4, spacing: 10, border: 'stripes', borderCm: 7,
      sections: [['stripes', 14], ['motif-row', 14, 'phool'], ['plain', 34], ['motif-row', 14, 'phool'], ['stripes', 14]],
    }),
  },
  {
    id: 'maheshwari',
    name: 'Maheshwari',
    kind: 'Handloom weave',
    place: 'Maheshwar, Madhya Pradesh',
    gi: 'Maheshwar Sarees & Fabrics',
    technique: 'A silk warp and fine cotton weft, with a border that reads much the same on both sides.',
    hints: hints('weave', 10),
    fibres: ['silk-cotton'],
    patterns: ['plain', 'butis', 'stripes', 'checks'],
    borders: ['plain', 'stripes'],
    pallu: SIMPLE_PALLU,
    motifs: ['vanki', 'tara', 'phool'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'The loom makes small geometric repeats only. A drawing or name is added by hand embroidery.',
    zari: true,
    notes: ['Borders are small geometric repeats.', 'A long warp carries several sarees, so its colour is shared.'],
    sources: [{ claim: 'Yarns and border', url: 'https://en.vikaspedia.in/social-welfare/entrepreneurship/indian-handloom/maheshwari-sarees-and-cotton-silk-dress-materials' }, GI_TITLES],
    look: look('maheshwari', {
      fibre: 'silk-cotton', zari: 'imitation',
      palette: { body: '#5C2A4A', weft: '#0E5A6E', motif: GOLD, accent: '#D89A1C', edge: '#D89A1C', thread: GOLD, pallu: '#5C2A4A' },
      pattern: 'plain', motif: 'vanki', size: 2, spacing: 8, border: 'stripes', borderCm: 7,
      sections: [['stripes', 22], ['plain', 20], ['stripes', 22], ['motif-row', 14, 'vanki'], ['stripes', 12]],
    }),
  },
  {
    id: 'uppada-jamdani',
    name: 'Uppada jamdani',
    kind: 'Handloom weave',
    place: 'Uppada, Andhra Pradesh',
    gi: 'Uppada Jamdani Sarees',
    technique: 'Motifs are laid into a fine plain ground with a thicker extra weft, so the design reads on both sides.',
    hints: hints('weave', 10),
    fibres: ['mulberry-silk', 'silk-cotton', 'fine-cotton'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['plain', 'motif', 'vine', 'stripes'],
    pallu: ALL_PALLU,
    motifs: ['phool', 'patti', 'parrot', 'mogra', 'lotus'],
    ownDrawing: 'woven',
    ownDrawingNote: 'A drawing or monogram can be graphed and inlaid. Very fine lettering is limited by the weft.',
    zari: true,
    notes: ['Motifs may be inlaid by hand or by jacquard.'],
    sources: [{ claim: 'Technique and motifs', url: 'https://en.vikaspedia.in/social-welfare/entrepreneurship/indian-handloom/uppada-jamdani-silk-saree' }, GI_TITLES],
    look: look('uppada-jamdani', {
      fibre: 'mulberry-silk', zari: 'pure',
      palette: { body: '#1E8F91', motif: '#F8F5EE', accent: GOLD, edge: '#0E5A6E', thread: GOLD, pallu: '#1E8F91' },
      pattern: 'butis', motif: 'mogra', size: 5, spacing: 12, border: 'motif', borderCm: 8, borderMotif: 'phool',
      sections: [['stripes', 10], ['jaal', 56, 'phool'], ['motif-row', 14, 'parrot'], ['stripes', 10]],
    }),
  },
  {
    id: 'kota-doria',
    name: 'Kota doria',
    kind: 'Handloom weave',
    place: 'Kota region, Rajasthan',
    gi: 'Kota Doria',
    technique: 'Cotton and silk yarns of differing density make a fine square check, with motifs added by extra weft.',
    hints: hints('weave', 7),
    fibres: ['silk-cotton', 'fine-cotton'],
    patterns: ['plain', 'butis', 'checks', 'stripes'],
    borders: ['plain', 'stripes', 'motif'],
    pallu: SIMPLE_PALLU,
    motifs: ['ashrafi', 'tara', 'phool'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'The open check takes small buttis. A larger drawing or a name is added by embroidery.',
    zari: true,
    notes: ['The open, airy ground cannot carry dense patterning.'],
    sources: [{ claim: 'Khat check', url: 'https://en.wikipedia.org/wiki/Kota_Doria' }, GI_TITLES],
    look: look('kota-doria', {
      fibre: 'silk-cotton', zari: 'imitation',
      palette: { body: '#D9D27A', motif: GOLD, accent: '#D9731D', edge: '#D9731D', thread: GOLD, pallu: '#D9D27A' },
      pattern: 'butis', motif: 'tara', size: 2.2, spacing: 12, border: 'stripes', borderCm: 6,
      sections: [['stripes', 30], ['motif-row', 14, 'phool'], ['stripes', 30]],
    }),
  },
  {
    id: 'kerala-kasavu',
    name: 'Kerala kasavu',
    kind: 'Handloom weave',
    place: 'Balaramapuram, Kerala',
    gi: 'Balaramapuram Sarees and Fine Cotton Fabrics',
    technique: 'Fine cotton woven on pit looms with a zari border.',
    hints: hints('weave', 9),
    fibres: ['fine-cotton', 'handloom-cotton'],
    patterns: ['plain', 'butis'],
    borders: ['plain', 'stripes'],
    pallu: SIMPLE_PALLU,
    motifs: ['ashrafi', 'mogra', 'peacock', 'elephant'],
    ownDrawing: 'woven',
    ownDrawingNote: 'A single butta or monogram can be inlaid by hand along a printed outline.',
    zari: true,
    zariRequired: true,
    ground: ['#F1E9DA', '#F8F5EE'],
    notes: ['The ground stays off-white: that is what makes it kasavu.'],
    sources: [{ claim: 'Pit looms and zari border', url: 'https://en.wikipedia.org/wiki/Balaramapuram_handlooms' }, GI_TITLES],
    look: look('kerala-kasavu', {
      fibre: 'fine-cotton', zari: 'pure',
      palette: { body: '#F1E9DA', motif: GOLD, accent: '#0F6B52', edge: '#F1E9DA', thread: GOLD, pallu: '#F1E9DA' },
      pattern: 'plain', motif: 'ashrafi', size: 2.5, spacing: 14, border: 'stripes', borderCm: 9,
      sections: [['stripes', 30], ['plain', 20], ['motif-row', 14, 'mogra'], ['stripes', 26]],
    }),
  },
  {
    id: 'pochampally-ikat',
    name: 'Pochampally ikat',
    kind: 'Ikat',
    place: 'Pochampally region, Telangana',
    gi: 'Pochampally Ikat',
    technique: 'Yarn is tied and dyed to a planned pattern before weaving, so the design appears from the threads.',
    hints: hints('ikat', 9),
    fibres: ['mulberry-silk', 'silk-cotton', 'handloom-cotton'],
    patterns: ['plain', 'butis', 'stripes', 'checks'],
    borders: ['plain', 'stripes', 'temple'],
    pallu: ['stripes', 'motif-row', 'panel', 'temple', 'plain'],
    motifs: ['vanki', 'tara', 'elephant', 'parrot', 'phool', 'fish'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'Here, a name or your own drawing is added to this ikat by hand embroidery.',
    zari: true,
    notes: ['Edges are stepped and softly feathered.', 'Colours are fixed once the yarn is dyed.'],
    sources: [{ claim: 'Tie-and-dye before weaving', url: 'https://en.wikipedia.org/wiki/Pochampally_Saree' }, GI_TITLES],
    look: look('pochampally-ikat', {
      fibre: 'silk-cotton', zari: 'none',
      palette: { body: '#1A1512', motif: '#F1E9DA', accent: '#A3172A', edge: '#A3172A', thread: '#F1E9DA', pallu: '#A3172A' },
      pattern: 'butis', motif: 'vanki', size: 6, spacing: 10, border: 'stripes', borderCm: 9,
      sections: [['stripes', 20], ['motif-row', 16, 'elephant'], ['stripes', 18], ['motif-row', 16, 'elephant'], ['stripes', 20]],
    }),
  },
  {
    id: 'kutch-bandhani',
    name: 'Kutch bandhani',
    kind: 'Tie-and-dye',
    place: 'Kutch, Gujarat',
    gi: 'Kutch Bandhani',
    technique: 'Points of cloth are tied tightly with thread before dyeing, so they resist the dye and form dots.',
    hints: hints('tie-dye', 8),
    fibres: ['fine-cotton', 'mulberry-silk', 'georgette', 'chiffon'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['none', 'plain', 'motif', 'stripes'],
    pallu: ['plain', 'motif-row', 'panel', 'jaal', 'stripes'],
    motifs: ['phool', 'tara', 'vanki', 'ashrafi', 'elephant'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'Tied dots suit bold shapes; a name or fine drawing is added by hand embroidery.',
    zari: false,
    notes: ['Every shape is made of dots; there are no solid fine lines.'],
    sources: [{ claim: 'Technique', url: 'https://en.wikipedia.org/wiki/Bandhani' }, GI_REGISTER],
    look: look('kutch-bandhani', {
      fibre: 'georgette', zari: 'none',
      palette: { body: '#A3172A', motif: '#F1E9DA', accent: '#D89A1C', edge: '#1F4535', thread: '#D89A1C', pallu: '#A3172A' },
      pattern: 'jaal', motif: 'phool', size: 6, spacing: 14, border: 'plain', borderCm: 6,
      sections: [['stripes', 8], ['panel', 60, 'phool'], ['motif-row', 14, 'tara'], ['stripes', 8]],
    }),
  },
  {
    id: 'leheriya',
    name: 'Leheriya',
    kind: 'Tie-and-dye',
    place: 'Rajasthan',
    gi: null,
    technique: 'Cloth is rolled diagonally, tied at intervals and dyed, which leaves slanting waves of colour.',
    hints: hints('weave', 8),
    fibres: ['chiffon', 'georgette', 'fine-cotton'],
    patterns: ['leheriya', 'checks', 'plain'],
    borders: ['none', 'plain', 'stripes'],
    pallu: ['plain', 'stripes'],
    motifs: ['vanki'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'The waves come from rolling the whole cloth. A name or drawing is added by embroidery.',
    zari: false,
    notes: ['Choose stripe width, spacing and colour; every length varies a little.'],
    sources: [{ claim: 'Technique', url: 'https://en.wikipedia.org/wiki/Leheria' }],
    look: look('leheriya', {
      fibre: 'chiffon', zari: 'none',
      palette: { body: '#B0175F', motif: '#F8F5EE', accent: '#D89A1C', edge: '#B0175F', thread: '#D89A1C', pallu: '#B0175F' },
      pattern: 'leheriya', motif: 'vanki', size: 3, spacing: 8, border: 'plain', borderCm: 3,
      stripe: [2, 4, '#D89A1C'], sections: [['stripes', 45], ['plain', 15], ['stripes', 30]],
    }),
  },
  {
    id: 'kutch-ajrakh',
    name: 'Kutch ajrakh',
    kind: 'Block print',
    place: 'Kutch, Gujarat',
    gi: 'Kutch Ajrakh',
    technique: 'Repeated rounds of block-printed resist, mordant and dye build dense geometric patterns.',
    hints: hints('print', 8),
    fibres: ['handloom-cotton', 'fine-cotton', 'mulberry-silk'],
    patterns: ['jaal', 'butis', 'plain'],
    borders: ['plain', 'motif', 'stripes', 'vine'],
    pallu: ['plain', 'stripes', 'motif-row', 'panel', 'jaal'],
    motifs: ['tara', 'vanki', 'phool', 'ashrafi'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'A new printed motif needs newly carved blocks; ask in your notes. Names are embroidered.',
    zari: false,
    ground: ['#1F2F5C', '#8E4124', '#A3172A', '#1A1512', '#F1E9DA'],
    notes: ['Colours follow the dye process: indigo, madder, black and white.', 'Small shifts between blocks are part of hand printing.'],
    sources: [{ claim: 'Process', url: 'https://en.wikipedia.org/wiki/Ajrak' }, GI_REGISTER],
    look: look('kutch-ajrakh', {
      fibre: 'handloom-cotton', zari: 'none',
      palette: { body: '#1F2F5C', motif: '#F1E9DA', accent: '#A3172A', edge: '#8E4124', thread: '#F1E9DA', pallu: '#1F2F5C' },
      pattern: 'jaal', motif: 'tara', size: 5, spacing: 9, border: 'motif', borderCm: 8, borderMotif: 'vanki',
      sections: [['stripes', 14], ['motif-row', 14, 'phool'], ['jaal', 40, 'tara'], ['motif-row', 14, 'phool'], ['stripes', 8]],
    }),
  },
  {
    id: 'srikalahasti-kalamkari',
    name: 'Srikalahasti kalamkari',
    kind: 'Hand painting',
    place: 'Srikalahasti, Andhra Pradesh',
    gi: 'Srikalahasthi Kalamkari',
    technique: 'The design is drawn freehand with a bamboo pen and coloured by hand with natural dyes.',
    hints: hints('paint', 8),
    fibres: ['fine-cotton', 'handloom-cotton', 'mulberry-silk'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['plain', 'vine', 'motif', 'stripes'],
    pallu: ['plain', 'motif-row', 'panel', 'jaal', 'stripes'],
    motifs: ['peacock', 'paisley', 'lotus', 'parrot', 'elephant', 'patti'],
    ownDrawing: 'painted',
    ownDrawingNote: 'Your drawing, monogram or date can be drawn in by the artist.',
    zari: false,
    notes: ['Natural-dye colours cannot match a screen exactly.', 'The traditional process treats cloth with buffalo milk.'],
    sources: [{ claim: 'Freehand pen and natural dyes', url: 'https://en.wikipedia.org/wiki/Kalamkari' }, GI_REGISTER],
    look: look('srikalahasti-kalamkari', {
      fibre: 'mulberry-silk', zari: 'none',
      palette: { body: '#C9A987', motif: '#5A3324', accent: '#8E4124', edge: '#8E4124', thread: '#F1E9DA', pallu: '#C9A987' },
      pattern: 'butis', motif: 'patti', size: 4, spacing: 12, border: 'vine', borderCm: 9, borderMotif: 'lotus',
      sections: [['motif-row', 14, 'lotus'], ['panel', 62, 'peacock'], ['motif-row', 14, 'lotus']],
    }),
  },
  {
    id: 'lucknow-chikankari',
    name: 'Lucknow chikankari',
    kind: 'Hand embroidery',
    place: 'Lucknow, Uttar Pradesh',
    gi: 'Lucknow Chikan Craft',
    technique: 'The design is block-printed in washable ink, embroidered by hand in fine stitches, then washed.',
    hints: hints('embroidery', 9),
    fibres: ['fine-cotton', 'georgette', 'chiffon', 'silk-cotton'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['none', 'plain', 'vine', 'motif'],
    pallu: ['plain', 'motif-row', 'panel', 'jaal'],
    motifs: ['mogra', 'paisley', 'patti', 'phool'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'Your drawing or monogram is traced on the cloth and stitched by hand.',
    zari: false,
    notes: ['Keep lettering large enough for the stitch.'],
    sources: [{ claim: 'Process and stitches', url: 'https://en.wikipedia.org/wiki/Chikan_(embroidery)' }, GI_REGISTER],
    look: look('lucknow-chikankari', {
      fibre: 'georgette', zari: 'none',
      palette: { body: '#9C8BB4', motif: '#F8F5EE', accent: '#F8F5EE', edge: '#9C8BB4', thread: '#F8F5EE', pallu: '#9C8BB4' },
      pattern: 'butis', motif: 'mogra', size: 4.5, spacing: 10, border: 'vine', borderCm: 6, borderMotif: 'paisley',
      sections: [['jaal', 60, 'phool'], ['motif-row', 16, 'paisley'], ['motif-row', 14, 'mogra']],
    }),
  },
  {
    id: 'zardozi',
    name: 'Zardozi',
    kind: 'Hand embroidery',
    place: 'Lucknow, Uttar Pradesh',
    gi: 'Lucknow Zardozi',
    technique: 'Metal threads, coils and sequins are worked by hand onto cloth stretched on a frame.',
    hints: hints('embroidery', 9),
    fibres: ['mulberry-silk', 'katan-silk'],
    patterns: ['plain', 'butis', 'jaal'],
    borders: ['plain', 'vine', 'motif', 'temple'],
    pallu: ['plain', 'motif-row', 'panel', 'jaal'],
    motifs: ['paisley', 'lotus', 'peacock', 'ashrafi'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'Any outline can be pricked onto the cloth and worked in metal thread.',
    zari: true,
    zariRequired: true,
    notes: ['Heavy work adds weight, so how much the cloth will carry needs checking.'],
    sources: [{ claim: 'Technique', url: 'https://en.wikipedia.org/wiki/Zardozi' }, GI_REGISTER],
    look: look('zardozi', {
      fibre: 'mulberry-silk', zari: 'imitation',
      palette: { body: '#1A1512', motif: GOLD, accent: '#6B1E33', edge: '#1A1512', thread: GOLD, pallu: '#1A1512' },
      pattern: 'butis', motif: 'ashrafi', size: 2.5, spacing: 14, border: 'vine', borderCm: 10, borderMotif: 'paisley',
      sections: [['motif-row', 14, 'paisley'], ['panel', 60, 'lotus'], ['motif-row', 14, 'paisley']], corner: 'paisley',
    }),
  },
  {
    id: 'kantha',
    name: 'Kantha stitch',
    kind: 'Hand embroidery',
    place: 'West Bengal',
    gi: null,
    technique: 'A running stitch outlines and fills pictures and lettering by hand.',
    hints: hints('embroidery', 8),
    fibres: ['tussar-silk', 'mulberry-silk', 'handloom-cotton'],
    patterns: ['plain', 'butis', 'stripes'],
    borders: ['plain', 'stripes', 'vine', 'motif'],
    pallu: ['plain', 'motif-row', 'panel', 'jaal', 'stripes'],
    motifs: ['fish', 'lotus', 'elephant', 'patti', 'peacock', 'shankha'],
    ownDrawing: 'embroidery',
    ownDrawingNote: 'Drawings, names and dates are traced and stitched at a readable size.',
    zari: false,
    notes: ['Dense filling adds weight; the reverse shows the stitches.'],
    sources: [{ claim: 'Running stitch tradition', url: 'https://en.wikipedia.org/wiki/Kantha' }],
    look: look('kantha', {
      fibre: 'tussar-silk', zari: 'none',
      palette: { body: '#B48A55', motif: '#6B1E33', accent: '#1F2F5C', edge: '#6B1E33', thread: '#F1E9DA', pallu: '#B48A55' },
      pattern: 'butis', motif: 'fish', size: 5, spacing: 14, border: 'stripes', borderCm: 7,
      sections: [['motif-row', 16, 'elephant'], ['panel', 52, 'lotus'], ['motif-row', 16, 'elephant']],
    }),
  },
]

export function craftOf(id: string): Craft {
  return CRAFTS.find((c) => c.id === id) ?? CRAFTS[0]
}

/** How the painter and the 3D drape should treat this design. */
export function hintsFor(design: Design): Hints {
  const craft = craftOf(design.craft)
  const yarn: FibreInfo | undefined = fibre(design.cloth.fibre)
  return { ...craft.hints, sheen: yarn?.sheen ?? 0.4, sheer: yarn?.sheer ?? 0 }
}

/** How a craft makes lettering of the customer's own. */
export const techniqueFor = (craft: Craft): TextMark['technique'] => (craft.ownDrawing === 'embroidery' ? 'embroidered' : craft.ownDrawing)

/** Embroidery suits every craft; lettering is woven or painted only where the craft does that. */
export const canLetter = (craft: Craft, technique: TextMark['technique']): boolean => technique === 'embroidered' || technique === craft.ownDrawing

/** Starting sarees shown first: one look per craft. Lettering the person already has is kept. */
export function startFrom(craftId: string, design: Design): Design {
  const craft = craftOf(craftId)
  const next = craft.look(design)
  const texts = next.texts.map((t) => (canLetter(craft, t.technique) ? t : { ...t, technique: techniqueFor(craft) }))
  return { ...next, texts, zari: craft.zari ? next.zari : 'none' }
}

export const usesZariShade = isZari
