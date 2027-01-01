/** The parts of a saree the "what you can change" chapter walks through, in order. */
export const PLATES = {
  cloth: { id: 'detail-cloth', hindi: 'सूत', title: 'Yarn and length' },
  zari: { id: 'detail-zari', hindi: 'ज़री', title: 'Zari' },
  body: { id: 'detail-body', hindi: 'ज़मीन', title: 'Body' },
  border: { id: 'detail-border', hindi: 'किनारा', title: 'Borders' },
  pallu: { id: 'detail-pallu', hindi: 'पल्लू', title: 'Pallu, band by band' },
  names: { id: 'detail-names', hindi: 'नाम', title: 'Names and dates' },
  motif: { id: 'detail-motif', hindi: 'नक़्शा', title: 'Your own motif' },
  blouse: { id: 'detail-blouse', hindi: 'ब्लाउज़', title: 'Blouse to measure' },
  finish: { id: 'detail-finish', hindi: 'पहनावा', title: 'Finishing and drape' },
} as const

export type PlateInfo = (typeof PLATES)[keyof typeof PLATES]
