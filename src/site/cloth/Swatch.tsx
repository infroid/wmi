import { useEffect, useRef, type CSSProperties } from 'react'
import { hintsFor } from '../../core/crafts'
import type { Design } from '../../core/design'
import type { Rect } from '../../core/layout'
import { paintCloth } from '../../render/cloth'
import { useBox, type Box } from './useBox'
import { useFontsReady } from './useFontsReady'

type Props = {
  design: Design
  /** The part of the flat cloth to show, in centimetres. */
  area: Rect
  /** What the picture shows, for people who cannot see it. Leave out for pure decoration. */
  label?: string
  /** Which part of `area` to keep when the box has another shape: 0 is left or top, 1 is right or bottom. */
  anchorX?: number
  anchorY?: number
  className?: string
}

function paint(canvas: HTMLCanvasElement, design: Design, area: Rect, anchor: [number, number], box: Box): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.round(box.width * dpr)
  const height = Math.round(box.height * dpr)
  const pxPerCm = Math.max(width / area.w, height / area.h)
  const x0 = area.x + (area.w - width / pxPerCm) * anchor[0]
  const y0 = area.y + (area.h - height / pxPerCm) * anchor[1]
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) paintCloth(ctx, design, hintsFor(design), { x0, y0, pxPerCm, width, height })
}

/** A piece of cloth painted live from a design. It fills its box, keeping `area`'s shape unless CSS says otherwise. */
export function Swatch({ design, area, label, anchorX = 0.5, anchorY = 0.5, className = '' }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useBox(frame)
  const fonts = useFontsReady()
  const { x, y, w, h } = area

  useEffect(() => {
    if (box && canvas.current) paint(canvas.current, design, { x, y, w, h }, [anchorX, anchorY], box)
  }, [design, x, y, w, h, anchorX, anchorY, box, fonts])

  const access = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const)
  return (
    <div ref={frame} className={`swatch ${className}`} style={{ '--shape': `${w} / ${h}` } as CSSProperties} {...access}>
      <canvas ref={canvas} />
    </div>
  )
}
