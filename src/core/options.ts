/**
 * The choices offered for drape, blouse, finishing and fit. Measurement bounds are estimates that catch
 * typing slips, not a sizing standard: the atelier's master tailor confirms every measurement.
 */

export type Option = { id: string; name: string; about?: string }

export const DRAPES: readonly Option[] = [
  { id: 'nivi', name: 'Nivi', about: 'Front pleats, pallu over the left shoulder. The most common drape today.' },
  { id: 'nauvari', name: 'Nauvari', about: 'Nine yards, pleats passed between the legs. Maharashtra.' },
  { id: 'bengali', name: 'Bengali', about: 'Broad box pleat, long loose end over the left shoulder.' },
  { id: 'gujarati', name: 'Seedha pallu', about: 'Pallu comes over the right shoulder and shows in front.' },
  { id: 'madisar', name: 'Madisar', about: 'Nine yards, Tamil Brahmin, now mostly ceremonial.' },
  { id: 'coorgi', name: 'Kodava', about: 'Pleats at the back, end pinned at the right shoulder. Kodagu.' },
]

const list = (...names: [string, string][]): readonly Option[] => names.map(([id, name]) => ({ id, name }))

export const FRONT_NECKS = list(
  ['round', 'Round'], ['u', 'U'], ['v', 'V'], ['square', 'Square'], ['sweetheart', 'Sweetheart'], ['scoop', 'Scoop'],
  ['boat', 'Boat'], ['paan', 'Paan leaf'], ['keyhole', 'Keyhole'], ['high', 'High closed'], ['band-collar', 'Band collar'],
)
export const BACK_NECKS = list(
  ['round', 'Round'], ['deep-u', 'Deep U'], ['v', 'V'], ['square', 'Square'], ['boat', 'Boat'], ['high', 'High closed'],
  ['keyhole', 'Keyhole'], ['matka', 'Matka (pot)'], ['window', 'Window'], ['dori', 'Tie back with dori'],
)
export const SLEEVES = list(
  ['sleeveless', 'Sleeveless'], ['cap', 'Cap'], ['short', 'Short'], ['half', 'Half'], ['elbow', 'Elbow'],
  ['three-quarter', 'Three-quarter'], ['full', 'Full'], ['puff', 'Puff'], ['bell', 'Bell'],
)
export const OPENINGS = list(['front-hooks', 'Front hooks'], ['back-hooks', 'Back hooks'], ['side-zip', 'Side zip'], ['back-tie', 'Back tie (dori)'])
export const CUTS = list(['princess', 'Princess cut'], ['darted', 'Darted'], ['katori', 'Katori (cup)'])
export const PADDING = list(['none', 'No padding'], ['removable', 'Removable cups'], ['stitched', 'Stitched-in cups'])
export const LININGS = list(['cotton', 'Cotton'], ['shantoon', 'Shantoon'], ['crepe', 'Crepe'], ['none', 'Unlined'])
export const TASSELS = list(['none', 'No tassels'], ['knotted', 'Knotted'], ['kuchu', 'Kuchu'], ['beaded', 'Beaded kuchu'])
export const PETTICOATS = list(
  ['none', 'No petticoat'], ['six-panel', 'Six panel'], ['eight-panel', 'Eight panel'], ['fish-cut', 'Fish cut'], ['shaping', 'Shaping skirt'],
)
export const ZARI_OPTIONS: readonly Option[] = [
  { id: 'pure', name: 'Pure zari', about: 'Silver wire on a silk core, often gold-plated. Ask for its test certificate.' },
  { id: 'imitation', name: 'Imitation zari', about: 'Plated copper wire. Lighter on the budget and the shoulder.' },
  { id: 'metallic', name: 'Metallic yarn', about: 'A metallic film thread. Bright and very light.' },
  { id: 'none', name: 'No zari', about: 'Every gold or silver tone is dyed yarn.' },
]

export type MeasureGroup = 'body' | 'blouse' | 'petticoat' | 'pre-stitched'

export type Measure = { id: string; name: string; how: string; min: number; max: number; group: MeasureGroup }

const measure = (group: MeasureGroup, id: string, name: string, min: number, max: number, how: string): Measure => ({ group, id, name, min, max, how })

export const MEASURES: readonly Measure[] = [
  measure('body', 'height', 'Height', 135, 200, 'Barefoot, back to a wall, floor to the top of your head.'),
  measure('body', 'heel_height', 'Heel height', 0, 15, 'The heel you will wear with the saree. Enter 0 for flats.'),
  measure('blouse', 'bl_upper_bust', 'Upper bust', 66, 175, 'Under the arms, just above the fullest part of the bust.'),
  measure('blouse', 'bl_bust', 'Bust', 71, 188, 'Around the fullest part, in the bra you will wear. Snug, not tight.'),
  measure('blouse', 'bl_under_bust', 'Under bust', 60, 170, 'Around the ribcage, directly below the bust.'),
  measure('blouse', 'bl_waist', 'Waist at blouse hem', 55, 175, 'Around the body where the blouse should end.'),
  measure('blouse', 'bl_shoulder', 'Shoulder width', 30, 52, 'Across the back, shoulder tip to shoulder tip.'),
  measure('blouse', 'bl_apex_height', 'Shoulder to bust point', 20, 42, 'From where neck meets shoulder, down to the bust point.'),
  measure('blouse', 'bl_apex_distance', 'Bust point to bust point', 14, 32, 'Straight across.'),
  measure('blouse', 'bl_length', 'Blouse length, front', 30, 65, 'Shoulder beside the neck, over the bust point, to the hem.'),
  measure('blouse', 'bl_back_length', 'Blouse length, back', 30, 65, 'Shoulder beside the neck, straight down the back.'),
  measure('blouse', 'bl_front_neck_depth', 'Front neck depth', 4, 30, 'Neck and shoulder point, down to the lowest point of the neckline.'),
  measure('blouse', 'bl_back_neck_depth', 'Back neck depth', 2, 45, 'Neck and shoulder point, down to the lowest point at the back.'),
  measure('blouse', 'bl_armhole', 'Armhole round', 30, 65, 'Over the shoulder and under the arm, one finger inside the tape.'),
  measure('blouse', 'bl_sleeve_length', 'Sleeve length', 3, 65, 'Shoulder tip down the arm to where the sleeve ends.'),
  measure('blouse', 'bl_upper_arm', 'Upper arm round', 20, 60, 'Fullest part of the upper arm, arm relaxed.'),
  measure('blouse', 'bl_sleeve_end_round', 'Sleeve opening round', 12, 60, 'Around the arm where the sleeve finishes.'),
  measure('petticoat', 'pc_waist', 'Petticoat waist', 55, 175, 'Where you tie your petticoat and tuck in the saree.'),
  measure('petticoat', 'pc_hip', 'Hip', 75, 190, 'Feet together, around the fullest part.'),
  measure('petticoat', 'pc_length', 'Petticoat length', 80, 125, 'In your chosen footwear, tie line down to the hem.'),
  measure('pre-stitched', 'ps_waist_to_floor', 'Waist to floor', 80, 125, 'In your chosen footwear, from the saree waistline to the floor.'),
  measure('pre-stitched', 'ps_pallu_drop', 'Pallu drop', 50, 160, 'Top of the shoulder, down the back, to where the pallu ends.'),
]

export const measureOf = (id: string): Measure | undefined => MEASURES.find((m) => m.id === id)

/** Which measurements this design actually needs, so nobody is asked for more than that. */
export function measuresFor(blouseStitched: boolean, sleeveless: boolean, petticoat: boolean, preStitched: boolean): Measure[] {
  const blouse = ['bl_upper_bust', 'bl_bust', 'bl_under_bust', 'bl_waist', 'bl_shoulder', 'bl_apex_height', 'bl_apex_distance', 'bl_length', 'bl_back_length', 'bl_front_neck_depth', 'bl_back_neck_depth', 'bl_armhole']
  const sleeve = ['bl_sleeve_length', 'bl_upper_arm', 'bl_sleeve_end_round']
  const wanted = new Set<string>([
    ...(blouseStitched || petticoat || preStitched ? ['height', 'heel_height'] : []),
    ...(blouseStitched ? blouse : []),
    ...(blouseStitched && !sleeveless ? sleeve : []),
    ...(petticoat || preStitched ? ['pc_waist', 'pc_hip'] : []),
    ...(petticoat ? ['pc_length'] : []),
    ...(preStitched ? ['ps_waist_to_floor', 'ps_pallu_drop'] : []),
  ])
  return MEASURES.filter((m) => wanted.has(m.id))
}
