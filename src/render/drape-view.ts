/** The camera and the turntable: framing a part, easing between parts, and drag, pinch, wheel and key control. */
import type { Object3D, PerspectiveCamera } from 'three'
import { clamp, lerp, smooth } from './drape-shape'

/** What to look at: the side (0 is the front, positive towards the wearer's left), the height and the framing. */
export type Shot = { azimuth: number; y: number; height: number; width: number }

type Pose = Shot & { zoom: number }

export type View = {
  show(shot: Shot): void
  turn(radians: number): void
  /** Place the camera for this moment; true while still moving. */
  step(now: number): boolean
  dispose(): void
}

const CENTRE = 75
const EASE_MS = 750
const ZOOM = [0.3, 1.4] as const

export function createView(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  figure: Object3D,
  first: Shot,
  changed: () => void,
  reducedMotion: boolean,
): View {
  let pose: Pose = { ...first, zoom: 1 }
  let tween: { from: Pose; to: Pose; start: number | null } | null = null

  const tan = () => Math.tan((camera.fov * Math.PI) / 360)
  const distance = (p: Pose) => (Math.max(p.height, p.width / camera.aspect) / 2 / tan()) * p.zoom

  const move = (change: (p: Pose) => void) => {
    tween = null
    change(pose)
    changed()
  }
  const turn = (radians: number) => move((p) => (p.azimuth -= radians))
  const zoom = (factor: number) => move((p) => (p.zoom = clamp(p.zoom * factor, ...ZOOM)))
  /** Move up or down the figure by `cm`, only as far as part of it is out of sight. */
  const pan = (cm: number) =>
    move((p) => {
      const slack = Math.max(0, 84 - distance(p) * tan())
      p.y = clamp(p.y + cm, Math.min(p.y, CENTRE - slack), Math.max(p.y, CENTRE + slack))
    })

  const stopListening = listen(canvas, {
    drag: (dx, dy) => {
      turn((dx * Math.PI * 1.8) / canvas.clientWidth)
      pan((dy * 2 * distance(pose) * tan()) / canvas.clientHeight)
    },
    zoom,
    turn,
    pan,
  })

  return {
    show(shot) {
      const short = Math.atan2(Math.sin(shot.azimuth - pose.azimuth), Math.cos(shot.azimuth - pose.azimuth))
      const to = { ...shot, azimuth: pose.azimuth + short, zoom: 1 }
      if (reducedMotion) pose = to
      else tween = { from: { ...pose }, to, start: null }
      changed()
    },
    turn,
    step(now) {
      if (tween) {
        tween.start ??= now
        const t = smooth(0, 1, (now - tween.start) / EASE_MS)
        const { from, to } = tween
        for (const key of Object.keys(to) as (keyof Pose)[]) pose[key] = lerp(from[key], to[key], t)
        if (t >= 1) tween = null
      }
      const d = distance(pose)
      camera.position.set(0, pose.y + d * 0.09, d)
      camera.lookAt(0, pose.y, 0)
      figure.rotation.y = -pose.azimuth
      return tween !== null
    },
    dispose: stopListening,
  }
}

type Gestures = { drag(dx: number, dy: number): void; zoom(factor: number): void; turn(radians: number): void; pan(cm: number): void }

const KEYS: Record<string, (to: Gestures) => void> = {
  ArrowLeft: (to) => to.turn(-0.26),
  ArrowRight: (to) => to.turn(0.26),
  ArrowUp: (to) => to.pan(6),
  ArrowDown: (to) => to.pan(-6),
  '+': (to) => to.zoom(0.85),
  '=': (to) => to.zoom(0.85),
  '-': (to) => to.zoom(1.18),
}

function listen(canvas: HTMLCanvasElement, to: Gestures): () => void {
  const pointers = new Map<number, { x: number; y: number }>()
  const spread = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const handlers = {
    pointerdown(e: PointerEvent) {
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      canvas.style.cursor = 'grabbing'
    },
    pointermove(e: PointerEvent) {
      const last = pointers.get(e.pointerId)
      if (!last) return
      const before = pointers.size === 2 ? spread() : 0
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) to.drag(e.clientX - last.x, e.clientY - last.y)
      else if (pointers.size === 2 && spread() > 0) to.zoom(before / spread())
    },
    pointerup(e: PointerEvent) {
      pointers.delete(e.pointerId)
      canvas.style.cursor = 'grab'
    },
    pointercancel(e: PointerEvent) {
      handlers.pointerup(e)
    },
    wheel(e: WheelEvent) {
      e.preventDefault()
      to.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0012))
    },
    keydown(e: KeyboardEvent) {
      const act = KEYS[e.key]
      if (!act || e.metaKey || e.ctrlKey) return
      e.preventDefault()
      // The key is used up: a wrapper with its own key handling must not turn the figure again.
      e.stopPropagation()
      act(to)
    },
  }
  const entries = Object.entries(handlers) as [string, EventListener][]
  for (const [name, handler] of entries) canvas.addEventListener(name, handler, { passive: false })
  return () => {
    for (const [name, handler] of entries) canvas.removeEventListener(name, handler)
  }
}
