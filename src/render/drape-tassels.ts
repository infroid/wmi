/** Tassels, drawn once and repeated: for the end of the pallu and the ties of a blouse. */
import {
  CylinderGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
  type BufferGeometry, type Material,
} from 'three'
import { isZari, ZARI_SHADES, type Hex } from '../core/colour'
import type { Finishing } from '../core/design'

export type TasselStyle = Exclude<Finishing['tassels'], 'none'>

/** `metal` is false on a saree without zari, where a gold or silver tone is only dyed yarn. */
const thread = (colour: Hex, metal = isZari(colour)) =>
  new MeshStandardMaterial({ color: colour, roughness: metal ? 0.38 : 0.62, metalness: metal ? 0.75 : 0, flatShading: true })

type Part = { geometry: BufferGeometry; drop: number; aside?: number; lean?: number }

/** The pieces of one tassel, each hung `drop` centimetres below the hem. */
function parts(style: TasselStyle, length: number): Part[] {
  if (style === 'knotted') {
    const strand = (aside: number): Part => ({ geometry: new CylinderGeometry(0.1, 0.1, length, 5), drop: length / 2, aside, lean: aside * 0.5 })
    return [{ geometry: new SphereGeometry(0.34, 8, 6), drop: 0.2 }, strand(-0.28), strand(0), strand(0.28)]
  }
  const skirtLength = Math.max(1, length - 1.6)
  return [
    { geometry: new CylinderGeometry(0.12, 0.12, 1, 5), drop: 0.5 },
    { geometry: new SphereGeometry(0.46, 9, 7), drop: 1.25 },
    { geometry: new CylinderGeometry(0.3, 0.72, skirtLength, 9), drop: 1.6 + skirtLength / 2 },
  ]
}

function instances(part: Part, material: Material, points: Vector3[]): InstancedMesh {
  const mesh = new InstancedMesh(part.geometry, material, points.length)
  const matrix = new Matrix4()
  const tilt = new Quaternion()
  const size = new Vector3(1, 1, 1)
  points.forEach((point, i) => {
    // A little disorder, the same every time, so they hang like thread and not like pegs.
    const sway = Math.sin(i * 12.9898) * 0.09
    tilt.setFromAxisAngle(new Vector3(0, 0, 1), sway + (part.lean ?? 0) * 0.25)
    const at = new Vector3(point.x + (part.aside ?? 0) + sway * part.drop, point.y - part.drop, point.z)
    mesh.setMatrixAt(i, matrix.compose(at, tilt, size))
  })
  mesh.castShadow = true
  return mesh
}

export function tassels(points: Vector3[], style: TasselStyle, length: number, colour: Hex, zari: boolean): Group {
  const group = new Group()
  const material = thread(colour, zari && isZari(colour))
  for (const part of parts(style, length)) group.add(instances(part, material, points))
  if (style === 'beaded') {
    // A metal bead above each head, gold unless the thread is silver.
    const metal = ZARI_SHADES[colour.toUpperCase()] === 'silver' ? '#C9CCD1' : '#D2A862'
    group.add(instances({ geometry: new SphereGeometry(0.55, 10, 8), drop: 0.55 }, thread(metal), points))
  }
  return group
}
