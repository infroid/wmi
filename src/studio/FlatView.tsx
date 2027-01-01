/** The flat cloth, close up: the part being edited fills the view; tap any part to edit it. */
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { hintsFor } from '../core/crafts'
import type { Design } from '../core/design'
import { layoutOf, partAt, type PartId, type Rect } from '../core/layout'
import { paintCloth } from '../render/cloth'

type Camera = { cx: number; cy: number; zoom: number } // centre in cm; zoom is CSS px per cm

type Size = { w: number; h: number }

const MAX_ZOOM = 40

const fitTo = (region: Rect, size: Size): Camera => ({
  cx: region.x + region.w / 2,
  cy: region.y + region.h / 2,
  // Never zero or less, however small the window leaves the view.
  zoom: Math.max(0.1, Math.min(MAX_ZOOM, (size.w - 24) / region.w, (size.h - 24) / region.h)),
})

function useSize(ref: RefObject<HTMLDivElement | null>): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return size
}

function draw(canvas: HTMLCanvasElement, design: Design, camera: Camera, size: Size): void {
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(size.w * ratio)
  canvas.height = Math.round(size.h * ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const pxPerCm = camera.zoom * ratio
  const view = { x0: camera.cx - size.w / 2 / camera.zoom, y0: camera.cy - size.h / 2 / camera.zoom, pxPerCm, width: canvas.width, height: canvas.height }
  paintCloth(ctx, design, hintsFor(design), view, 'colour')
}

/** Drag to move, wheel or pinch to zoom, tap to choose a part. */
function useGestures(camera: Camera, setCamera: (c: Camera) => void, size: Size, onTap: (x: number, y: number) => void) {
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(0)
  const pinch = () => {
    const [a, b] = [...fingers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.current.size === 1) moved.current = 0
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const last = fingers.current.get(e.pointerId)
      if (!last) return
      const before = fingers.current.size === 2 ? pinch() : 0
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      moved.current += Math.abs(dx) + Math.abs(dy)
      if (fingers.current.size === 2) setCamera({ ...camera, zoom: Math.min(MAX_ZOOM, Math.max(0.5, camera.zoom * (pinch() / before))) })
      else setCamera({ ...camera, cx: camera.cx - dx / camera.zoom, cy: camera.cy - dy / camera.zoom })
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const single = fingers.current.size === 1
      fingers.current.delete(e.pointerId)
      if (!single || moved.current > 6) return
      const box = e.currentTarget.getBoundingClientRect()
      onTap(camera.cx + (e.clientX - box.left - size.w / 2) / camera.zoom, camera.cy + (e.clientY - box.top - size.h / 2) / camera.zoom)
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => fingers.current.delete(e.pointerId),
  }
}

export function FlatView({ design, region, regionKey, onPick }: {
  design: Design
  region: Rect
  /** Changes when the camera should move to `region` again. */
  regionKey: string
  onPick: (part: PartId) => void
}) {
  const holder = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = useSize(holder)
  const [camera, setCamera] = useState<Camera>({ cx: 0, cy: 0, zoom: 1 })
  // Move the camera only when asked to or when the window changes, never on a colour change.
  const [fitted, setFitted] = useState('')
  const fitKey = `${regionKey}|${Math.round(size.w)}x${Math.round(size.h)}`
  if (size.w && fitted !== fitKey) {
    setFitted(fitKey)
    setCamera(fitTo(region, size))
  }
  useEffect(() => {
    // A canvas with no height cannot be painted.
    if (!size.w || !size.h || !canvas.current) return
    const frame = requestAnimationFrame(() => canvas.current && draw(canvas.current, design, camera, size))
    return () => cancelAnimationFrame(frame)
  }, [design, camera, size])
  const gestures = useGestures(camera, setCamera, size, (x, y) => {
    const part = partAt(design, x, y, 12 / camera.zoom)
    if (part) onPick(part)
  })
  const zoom = (factor: number) => setCamera({ ...camera, zoom: Math.min(MAX_ZOOM, Math.max(0.5, camera.zoom * factor)) })
  useEffect(() => {
    const node = holder.current
    if (!node) return
    const wheel = (e: globalThis.WheelEvent) => {
      e.preventDefault()
      setCamera((c) => ({ ...c, zoom: Math.min(MAX_ZOOM, Math.max(0.5, c.zoom * Math.exp(-e.deltaY / 500))) }))
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [])
  const layout = layoutOf(design)
  return (
    <div className="st-flat">
      <div
        ref={holder} className="st-flat-cloth" tabIndex={0} role="application"
        aria-label="Flat cloth. Drag to move, plus and minus to zoom, arrow keys to pan."
        {...gestures}
        onKeyDown={(e) => {
          const step = 40 / camera.zoom
          const pan: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
          if (e.key === '+' || e.key === '=') zoom(1.25)
          else if (e.key === '-') zoom(0.8)
          else if (pan[e.key]) setCamera({ ...camera, cx: camera.cx + pan[e.key][0], cy: camera.cy + pan[e.key][1] })
          else return
          e.preventDefault()
        }}
      >
        <canvas ref={canvas} />
      </div>
      <div className="st-zoom">
        <button type="button" aria-label="Zoom out" onClick={() => zoom(0.8)}>−</button>
        <button type="button" onClick={() => setCamera(fitTo({ x: 0, y: 0, w: layout.length, h: layout.width }, size))}>Whole saree</button>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.25)}>+</button>
      </div>
    </div>
  )
}
