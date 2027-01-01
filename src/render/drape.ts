/** The saree draped on a form, in 3D. Textures come from the same painter as the flat view. */
import {
  DirectionalLight, Group, HemisphereLight, InstancedMesh, Mesh, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, WebGLRenderer, type Material, type Object3D,
  type WebGLRenderTarget,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Hints } from '../core/catalog'
import type { Design } from '../core/design'
import { layoutOf } from '../core/layout'
import { FONTS } from './cloth'
import { buildBlouse } from './drape-blouse'
import { buildForm } from './drape-form'
import { buildPallu } from './drape-pallu'
import { drapeShown } from './drape-shown'
import { buildSkirt } from './drape-skirt'
import { clothMaterial, finish, paint, release } from './drape-textures'
import { createView, type Shot } from './drape-view'

export type DrapeFocus = 'saree' | 'pallu' | 'border' | 'body' | 'blouse'

export type Drape = {
  /** Repaint from the design. Cheap to call on every change; heavy work is deferred to the next frame. */
  update(design: Design, hints: Hints): void
  /** Move the camera to a part. The blouse is shown with the pallu set aside, so that none of it is hidden. */
  focus(target: DrapeFocus): void
  /** Turn the figure by this many radians. */
  turn(radians: number): void
  /** A PNG data URL of the current view. */
  picture(): string
  dispose(): void
}

/** How much of the cloth's length the pallu's texture covers; the rest of the drape uses the first stretch. */
const RIBBON_CM = 210
const DRAPED_CM = 390

const LABEL = 'Your saree on a dress form. Drag or use the arrow keys to turn it; scroll, pinch or press plus and minus to look closer.'

function shotFor(target: DrapeFocus, design: Design | null): Shot {
  const seedha = design !== null && drapeShown(design.fit.drape) === 'gujarati'
  const backLettering = design?.texts.some((t) => t.placement === 'blouse-back') ?? false
  const shots: Record<DrapeFocus, Shot> = {
    saree: { azimuth: -0.36, y: 72, height: 184, width: 88 },
    pallu: { azimuth: seedha ? 0.12 : Math.PI - 0.16, y: 92, height: 112, width: 66 },
    border: { azimuth: -0.3, y: 19, height: 52, width: 66 },
    body: { azimuth: 0.95, y: 57, height: 66, width: 50 },
    blouse: { azimuth: backLettering ? Math.PI + 0.5 : -0.5, y: 126, height: 50, width: 44 },
  }
  return shots[target]
}

function makeRenderer(): WebGLRenderer {
  try {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true })
    renderer.toneMapping = NeutralToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    return renderer
  } catch (cause) {
    throw new Error('The 3D view needs WebGL, which is not available in this browser.', { cause })
  }
}

function lights(): Group {
  const key = new DirectionalLight('#FFF1DE', 1.75)
  key.position.set(-120, 250, 170)
  key.target.position.set(0, 70, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -95, right: 95, top: 115, bottom: -115, near: 60, far: 520 })
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.9
  key.shadow.radius = 5
  const rim = new DirectionalLight('#E8EEF8', 1.1)
  rim.position.set(140, 180, -170)
  const fill = new DirectionalLight('#FFE9D4', 0.45)
  fill.position.set(170, 80, 90)
  const group = new Group()
  group.add(key, key.target, rim, fill, new HemisphereLight('#FFF7EC', '#7A6552', 0.65))
  return group
}

function environment(renderer: WebGLRenderer): WebGLRenderTarget {
  const room = new RoomEnvironment()
  const generator = new PMREMGenerator(renderer)
  const target = generator.fromScene(room, 0.04)
  generator.dispose()
  room.dispose()
  return target
}

/** Free a built part: its geometry, and any material that is not in `shared`. */
function discard(root: Object3D, shared: Set<Material>): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    const material = object.material as MeshStandardMaterial
    if (!shared.has(material)) {
      material.map?.dispose()
      material.dispose()
    }
    if (object instanceof InstancedMesh) object.dispose()
  })
  root.removeFromParent()
}

/** The cloth itself: the drape, the pallu, the blouse, and what stands in when there is no blouse piece. */
function wardrobe(anisotropy: number) {
  const main = clothMaterial()
  const ribbon = clothMaterial()
  const panels = clothMaterial()
  const plain = clothMaterial()
  const plainPanels = clothMaterial()
  const petticoat = new MeshStandardMaterial({ roughness: 0.85 })
  const shared = new Set<Material>([main, ribbon, panels, plain, plainPanels, petticoat])

  return {
    shared,
    paint(design: Design, hints: Hints): void {
      const { length } = layoutOf(design)
      paint(main, design, hints, { x: 0, w: DRAPED_CM }, 11, anisotropy)
      paint(ribbon, design, hints, { x: length - RIBBON_CM, w: RIBBON_CM }, 14, anisotropy)
      Object.assign(panels, { map: main.map, roughnessMap: main.roughnessMap, metalnessMap: main.metalnessMap })
      for (const material of [panels, plain, plainPanels]) {
        finish(material, design, hints)
        material.needsUpdate = true
      }
    },
    /** Plain colours, which need no repaint. */
    tint({ blouse, body, finishing }: Design): void {
      plain.color.set(blouse.colour)
      plainPanels.color.set(blouse.colour)
      petticoat.color.set(finishing.petticoat === 'none' ? body.warp : finishing.petticoatColour)
    },
    build(design: Design): { group: Group; pallu: Group } {
      const { cloth } = design
      const pallu = buildPallu(design, drapeShown(design.fit.drape), ribbon)
      const group = new Group()
      group.add(
        buildSkirt(cloth.widthCm, main, petticoat),
        pallu,
        buildBlouse(design, cloth.blousePiece ? panels : plainPanels, cloth.blousePiece ? main : plain),
      )
      return { group, pallu }
    },
    dispose(): void {
      release(main)
      release(ribbon)
      for (const material of [panels, plainPanels]) material.alphaMap?.dispose()
      for (const material of shared) material.dispose()
    },
  }
}

/** Everything in the design that changes a texture, and everything that changes a shape. */
const paintKey = (d: Design, hints: Hints) =>
  JSON.stringify([d.craft, d.cloth, d.body, d.zari, d.border, d.pallu, d.motifs, d.texts, d.blouse.colour, d.blouse.motif, d.blouse.sleeveBorder, hints])

const shapeKey = (d: Design) => {
  const { borderTop, borderBottom } = layoutOf(d)
  const cut = { ...d.blouse, colour: null, motif: null }
  const borders = [borderTop.h, borderBottom.h, d.border.bottom.style === 'none', d.border.bottom.widthCm]
  return JSON.stringify([drapeShown(d.fit.drape), d.cloth, d.zari === 'none', d.pallu.lengthCm, borders, cut, d.finishing])
}

/** Lettering painted before its font has arrived is painted again once it has. */
function awaitFonts(design: Design, repaint: () => void): void {
  for (const { text } of design.texts) {
    const font = `40px ${/[\u0900-\u097F]/.test(text) ? FONTS.devanagari : FONTS.latin}`
    if (!document.fonts.check(font, text)) void document.fonts.load(font, text).then(repaint)
  }
}

function makeCanvas(renderer: WebGLRenderer, container: HTMLElement): HTMLCanvasElement {
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab'
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'application')
  canvas.setAttribute('aria-label', LABEL)
  container.append(canvas)
  return canvas
}

/** Create the view inside `container`, which it fills and follows when resized. Throws if WebGL is unavailable. */
export function createDrape(container: HTMLElement, options: { reducedMotion?: boolean } = {}): Drape {
  const renderer = makeRenderer()
  const canvas = makeCanvas(renderer, container)
  const scene = new Scene()
  const figure = new Group()
  const form = buildForm()
  figure.add(form)
  scene.add(figure, lights())
  scene.environmentIntensity = 0.42
  let room = environment(renderer)
  scene.environment = room.texture

  const camera = new PerspectiveCamera(22, 1, 20, 2000)
  const clothes = wardrobe(renderer.capabilities.getMaxAnisotropy())
  let design: Design | null = null
  let pending: { design: Design; hints: Hints } | null = null
  let painted = ''
  let shaped = ''
  let garments: ReturnType<typeof clothes.build> | null = null
  let looking: DrapeFocus = 'saree'
  let frame = 0
  let disposed = false

  const apply = () => {
    if (!pending) return
    const next = pending
    pending = null
    const colours = paintKey(next.design, next.hints)
    if (colours !== painted) {
      painted = colours
      clothes.paint(next.design, next.hints)
    }
    const shape = shapeKey(next.design)
    if (shape !== shaped) {
      shaped = shape
      if (garments) discard(garments.group, clothes.shared)
      garments = clothes.build(next.design)
      figure.add(garments.group)
    }
    clothes.tint(next.design)
    if (garments) garments.pallu.visible = looking !== 'blouse'
  }
  const draw = (now: number) => {
    apply()
    const moving = view.step(now)
    if (canvas.width && canvas.height) renderer.render(scene, camera)
    return moving
  }
  const request = () => {
    if (frame || disposed) return
    frame = requestAnimationFrame((now) => {
      frame = 0
      if (draw(now)) request()
    })
  }
  const view = createView(canvas, camera, figure, shotFor('saree', null), request, options.reducedMotion ?? false)

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const resize = () => {
    fit()
    // Draw at once: a resized canvas is blank until the next render.
    if (draw(performance.now())) request()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)

  const restore = () => {
    room.dispose()
    room = environment(renderer)
    scene.environment = room.texture
    request()
  }
  canvas.addEventListener('webglcontextrestored', restore)

  return {
    update(next, hints) {
      design = next
      pending = { design: next, hints }
      awaitFonts(next, () => {
        if (disposed || design !== next) return
        painted = ''
        pending = { design: next, hints }
        request()
      })
      request()
    },
    focus(target) {
      looking = target
      if (garments) garments.pallu.visible = target !== 'blouse'
      view.show(shotFor(target, design))
    },
    turn: (radians) => view.turn(radians),
    picture() {
      // A caller may ask before the observer has reported a size, as when drawing off screen.
      fit()
      draw(performance.now())
      return canvas.toDataURL('image/png')
    },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      view.dispose()
      canvas.removeEventListener('webglcontextrestored', restore)
      if (garments) discard(garments.group, clothes.shared)
      discard(form, new Set())
      clothes.dispose()
      room.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
