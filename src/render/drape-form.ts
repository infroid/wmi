/** The atelier's dress form: a linen torso with its seams, a turned wood neck cap and a low wood plinth. */
import {
  CanvasTexture, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  SRGBColorSpace, Vector2,
} from 'three'
import { grid, solid, type Vertex } from './drape-mesh'
import { formPoint, lerp } from './drape-shape'

const FOOT = 74
const TOP = 151

/** Woven linen with the tailor's seam lines, drawn around the form. */
function linen(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.fillStyle = '#CDBB9F'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 1024; i += 3) {
    ctx.fillStyle = (i * 7) % 5 > 2 ? 'rgba(255,248,232,0.16)' : 'rgba(92,72,48,0.1)'
    ctx.fillRect(0, i, 1024, 1)
    ctx.fillRect(i, 0, 1, 1024)
  }
  // Centre front and back, the side seams and the princess lines.
  ctx.strokeStyle = 'rgba(86,62,40,0.55)'
  ctx.lineWidth = 2.5
  for (const at of [0.002, 0.095, 0.25, 0.4, 0.5, 0.6, 0.75, 0.905, 0.998]) {
    ctx.beginPath()
    ctx.moveTo(at * 1024, 0)
    ctx.lineTo(at * 1024, 1024)
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

function torsoMesh() {
  const cols = 97
  const rows = 90
  const geometry = grid(
    cols,
    rows,
    (i, j): Vertex => {
      const y = lerp(TOP, FOOT, j / (rows - 1))
      const [x, z] = formPoint((i / (cols - 1)) * Math.PI * 2, y)
      return { x, y, z, u: i / (cols - 1), v: (y - FOOT) / (TOP - FOOT) }
    },
    { closed: true },
  )
  return solid(geometry, new MeshStandardMaterial({ map: linen(), roughness: 0.95 }))
}

const lathe = (profile: [number, number][], segments = 64) =>
  new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments)

function woodwork(): Group {
  const group = new Group()
  const wood = new MeshStandardMaterial({ color: '#3B2318', roughness: 0.4 })
  const cap = lathe([
    [0, TOP - 0.4], [5.5, TOP - 0.4], [5.9, TOP + 0.4], [5.4, TOP + 1.3], [2.4, TOP + 1.9], [1.1, TOP + 2.8],
    [1.2, TOP + 3.4], [2.1, TOP + 4.8], [1.9, TOP + 6], [1, TOP + 6.8], [0, TOP + 7],
  ])
  const plinth = lathe([
    [0, -5.2], [37.5, -5.2], [39, -4.6], [39, -3.4], [37.6, -2.8], [37.2, -1.6], [36.6, -0.5], [35.2, 0], [0, 0],
  ], 96)
  group.add(solid(cap, wood), solid(plinth, wood))
  return group
}

/** A soft pool of shade under the plinth, so the form stands on the page. */
function shadow(): Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const fade = ctx.createRadialGradient(128, 128, 20, 128, 128, 128)
  fade.addColorStop(0, 'rgba(40,18,10,0.5)')
  fade.addColorStop(0.55, 'rgba(40,18,10,0.28)')
  fade.addColorStop(1, 'rgba(40,18,10,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 256, 256)
  const plane = new Mesh(new PlaneGeometry(118, 118), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }))
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -5.3
  return plane
}

export function buildForm(): Group {
  const group = new Group()
  group.add(torsoMesh(), woodwork(), shadow())
  return group
}
