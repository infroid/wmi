/** Build a surface from a grid of points. Columns run left to right and rows downward, as on the flat cloth. */
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Material } from 'three'

export type Vertex = {
  x: number
  y: number
  z: number
  /** Cloth coordinates in centimetres: along the length and across the width. */
  u?: number
  v?: number
  /** Soft self-shadow, 1 is fully lit. */
  shade?: number
}

type Options = {
  /** The last column meets the first: join their normals so no seam shows. */
  closed?: boolean
  /** A second set of coordinates, for a cut-out mask. */
  uv1?: (i: number, j: number) => [number, number]
}

function joinSeam(geometry: BufferGeometry, cols: number, rows: number): void {
  const normals = geometry.getAttribute('normal') as BufferAttribute
  const first = new Vector3()
  const last = new Vector3()
  for (let j = 0; j < rows; j++) {
    const a = j * cols
    const b = a + cols - 1
    first.fromBufferAttribute(normals, a).add(last.fromBufferAttribute(normals, b)).normalize()
    normals.setXYZ(a, first.x, first.y, first.z)
    normals.setXYZ(b, first.x, first.y, first.z)
  }
}

function indices(cols: number, rows: number): number[] {
  const out: number[] = []
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i
      const b = a + cols
      out.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  return out
}

export function grid(cols: number, rows: number, at: (i: number, j: number) => Vertex, options: Options = {}): BufferGeometry {
  const position = new Float32Array(cols * rows * 3)
  const colour = new Float32Array(cols * rows * 3)
  const uv = new Float32Array(cols * rows * 2)
  const uv1 = options.uv1 ? new Float32Array(cols * rows * 2) : null
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const n = j * cols + i
      const p = at(i, j)
      position.set([p.x, p.y, p.z], n * 3)
      colour.fill(p.shade ?? 1, n * 3, n * 3 + 3)
      uv.set([p.u ?? 0, p.v ?? 0], n * 2)
      if (uv1 && options.uv1) uv1.set(options.uv1(i, j), n * 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('color', new BufferAttribute(colour, 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  if (uv1) geometry.setAttribute('uv1', new BufferAttribute(uv1, 2))
  geometry.setIndex(indices(cols, rows))
  geometry.computeVertexNormals()
  if (options.closed) joinSeam(geometry, cols, rows)
  return geometry
}

/** A mesh that casts and takes soft shadows. `order` draws inner layers before outer ones, for sheer cloth. */
export function solid(geometry: BufferGeometry, material: Material, order = 0): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.renderOrder = order
  return mesh
}
