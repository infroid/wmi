/**
 * Paints the flat cloth from the design, thread detail included. The same painter feeds the flat view, the
 * zoomed view, the draped 3D textures (`zari` pass = where the metal is) and the atelier's preview images.
 */
import type { Hints, Process } from '../core/catalog'
import { isZari, mix, rgb, ZARI_SHADES, type Hex } from '../core/colour'
import type { Border, Design, PalluSection, TextMark } from '../core/design'
import { layoutOf, type Layout, type Rect } from '../core/layout'
import { CUSTOM_INKS, libraryMotif, type Ink } from '../core/motifs'

export type { Hints, Process }

export type Pass = 'colour' | 'zari'

export type View = { x0: number; y0: number; pxPerCm: number; width: number; height: number }

type Colours = { motif: Hex; accent: Hex; ground: Hex }

type Surface = HTMLCanvasElement | OffscreenCanvas

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

type Job = {
  ctx: Ctx
  design: Design
  hints: Hints
  pass: Pass
  view: View
  layout: Layout
  tiles: Map<string, Surface>
}

export const FONTS = {
  devanagari: '"Tiro Devanagari Hindi", "Noto Serif Devanagari", serif',
  latin: 'Eczar, Georgia, serif',
}

function surface(w: number, h: number): Surface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}

const context = (s: Surface) => s.getContext('2d') as Ctx

/** A small deterministic random number generator, so a design paints the same way every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

function ink(job: Job, hex: Hex): string {
  if (job.pass === 'zari') return isZari(hex) && job.design.zari !== 'none' ? '#ffffff' : '#000000'
  return hex
}

/** Paint for a flat stretch in cloth coordinates: zari gets bands of light, so it reads as metal. */
function solid(job: Job, hex: Hex): string | CanvasGradient {
  if (job.pass === 'zari' || job.design.zari === 'none' || !isZari(hex)) return ink(job, hex)
  const silver = ZARI_SHADES[hex.toUpperCase()] === 'silver'
  const light = silver ? '#F7F8FA' : '#FFF0C2'
  const dark = mix(hex, '#3A2708', silver ? 0.15 : 0.28)
  const bands = Math.max(3, Math.round(job.layout.length / 5))
  const g = job.ctx.createLinearGradient(0, 0, job.layout.length, job.layout.width * 0.4)
  for (let i = 0; i <= bands; i++) g.addColorStop(i / bands, i % 3 === 1 ? light : i % 3 === 2 ? dark : hex)
  return g
}

function fill(job: Job, r: Rect, hex: Hex): void {
  if (r.w <= 0 || r.h <= 0) return
  job.ctx.fillStyle = solid(job, hex)
  job.ctx.fillRect(r.x, r.y, r.w, r.h)
}

function visible(job: Job, r: Rect): boolean {
  const { x0, y0, pxPerCm, width, height } = job.view
  return r.x < x0 + width / pxPerCm && r.x + r.w > x0 && r.y < y0 + height / pxPerCm && r.y + r.h > y0
}

function clipped(job: Job, r: Rect, draw: () => void): void {
  if (r.w <= 0 || r.h <= 0 || !visible(job, r)) return
  job.ctx.save()
  job.ctx.beginPath()
  job.ctx.rect(r.x, r.y, r.w, r.h)
  job.ctx.clip()
  draw()
  job.ctx.restore()
}

/** Zari gets bands of light across it, so it reads as metal on a flat screen. */
function metal(ctx: Ctx, hex: Hex, w: number, h: number): CanvasGradient {
  const silver = ZARI_SHADES[hex.toUpperCase()] === 'silver'
  const light = silver ? '#F7F8FA' : '#FFF0C2'
  const dark = mix(hex, '#3A2708', silver ? 0.15 : 0.28)
  const g = ctx.createLinearGradient(0, 0, w, h)
  for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 3 === 1 ? light : i % 3 === 2 ? dark : hex)
  return g
}

function paintColour(job: Job, ctx: Ctx, which: Ink, colours: Colours, w: number, h: number): string | CanvasGradient {
  const hex = which === 'motif' ? colours.motif : which === 'accent' ? colours.accent : colours.ground
  if (job.pass === 'zari') return ink(job, hex)
  return isZari(hex) && which !== 'ground' && job.design.zari !== 'none' ? metal(ctx, hex, w, h) : hex
}

function drawVector(job: Job, ctx: Ctx, id: string, colours: Colours, size: number): boolean {
  const custom = id.startsWith('custom:') ? job.design.motifs.find((m) => m.id === id.slice(7)) : undefined
  if (custom) {
    const cols = Math.max(...custom.rows.map((row) => row.length))
    const cell = size / Math.max(cols, custom.rows.length)
    const offX = (size - cols * cell) / 2
    const offY = (size - custom.rows.length * cell) / 2
    custom.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const kind = CUSTOM_INKS[row[x]]
        if (!kind) continue
        const zariCell: Colours = { ...colours, motif: '#D2A862' }
        ctx.fillStyle = paintColour(job, ctx, kind === 'zari' ? 'motif' : kind, kind === 'zari' ? zariCell : colours, size, size)
        ctx.fillRect(offX + x * cell, offY + y * cell, cell + 0.5, cell + 0.5)
      }
    })
    return true
  }
  const motif = libraryMotif(id)
  if (!motif) return false
  ctx.save()
  ctx.scale(size / 100, size / 100)
  for (const layer of motif.layers) {
    ctx.fillStyle = paintColour(job, ctx, layer.ink, colours, 100, 100)
    ctx.fill(new Path2D(layer.d))
  }
  ctx.restore()
  return true
}

/** A motif tile, `px` pixels square, made the way the craft would make it. */
function tile(job: Job, id: string, colours: Colours, sizeCm: number): Surface {
  const px = Math.max(8, Math.min(640, Math.round(sizeCm * job.view.pxPerCm)))
  const { process, threadsPerCm } = job.hints
  const key = [id, colours.motif, colours.accent, colours.ground, px, Math.round(sizeCm * 10), process].join('|')
  const cached = job.tiles.get(key)
  if (cached) return cached

  const out = surface(px, px)
  const ctx = context(out)
  // Ikat is dyed in bundles of yarn, so its graph is much coarser than a brocade's.
  const cells = process === 'ikat' ? Math.max(8, Math.round(sizeCm * 3)) : Math.max(10, Math.round(sizeCm * threadsPerCm))
  if ((process === 'weave' || process === 'ikat') && cells < px) {
    const graph = surface(cells, cells)
    const graphCtx = context(graph)
    drawVector(job, graphCtx, id, colours, cells)
    ctx.imageSmoothingEnabled = false
    if (process === 'ikat') {
      // Tied yarns never dye to the same edge twice: each weft row slips a little.
      const random = seeded(cells * 31 + id.length)
      const row = px / cells
      for (let i = 0; i < cells; i++) {
        const slip = Math.round((random() - 0.5) * 3) * row
        ctx.drawImage(graph, 0, i, cells, 1, slip, i * row, px, row + 0.6)
      }
    } else {
      ctx.drawImage(graph, 0, 0, px, px)
    }
  } else if (process === 'tie-dye') {
    const dots = Math.max(8, Math.round(sizeCm * 2.4))
    const mask = surface(dots, dots)
    const maskCtx = context(mask)
    drawVector(job, maskCtx, id, colours, dots)
    const data = maskCtx.getImageData(0, 0, dots, dots).data
    const step = px / dots
    for (let y = 0; y < dots; y++) {
      for (let x = 0; x < dots; x++) {
        if (data[(y * dots + x) * 4 + 3] < 120) continue
        ctx.fillStyle = ink(job, colours.motif)
        ctx.beginPath()
        ctx.arc((x + 0.5) * step, (y + 0.5) * step, step * 0.42, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = ink(job, colours.ground)
        ctx.beginPath()
        ctx.arc((x + 0.5) * step, (y + 0.5) * step, step * 0.14, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (process === 'embroidery') {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = px * 0.04
    ctx.shadowOffsetY = px * 0.02
    drawVector(job, ctx, id, colours, px)
    ctx.shadowColor = 'transparent'
    if (job.pass === 'colour' && px > 40) {
      ctx.globalCompositeOperation = 'source-atop'
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = Math.max(1, px / 90)
      for (let d = -px; d < px; d += Math.max(3, px / 22)) {
        ctx.beginPath()
        ctx.moveTo(d, 0)
        ctx.lineTo(d + px, px)
        ctx.stroke()
      }
    }
  } else {
    if (process === 'paint') {
      ctx.shadowColor = ink(job, colours.motif)
      ctx.shadowBlur = px * 0.025
    }
    drawVector(job, ctx, id, colours, px)
    if (process === 'print' && job.pass === 'colour') {
      ctx.globalCompositeOperation = 'destination-out'
      const random = seeded(px + id.length)
      for (let i = 0; i < px * 2; i++) ctx.fillRect(random() * px, random() * px, 1.4, 1.4)
    }
  }
  job.tiles.set(key, out)
  return out
}

function stamp(job: Job, id: string, colours: Colours, cx: number, cy: number, size: number, flipX = false, turn = 0): void {
  const box = { x: cx - size, y: cy - size, w: size * 2, h: size * 2 }
  if (size <= 0 || !visible(job, box)) return
  const image = tile(job, id, colours, size)
  const ctx = job.ctx
  ctx.save()
  ctx.translate(cx, cy)
  if (turn) ctx.rotate(turn)
  if (flipX) ctx.scale(-1, 1)
  ctx.drawImage(image, -size / 2, -size / 2, size, size)
  ctx.restore()
}

/** Call `place` for every repeat of a pattern over `r`, skipping what is off screen. */
function repeats(job: Job, r: Rect, step: number, arrangement: string, place: (x: number, y: number, col: number, row: number) => void): void {
  const { x0, y0, pxPerCm, width, height } = job.view
  const rowStep = arrangement === 'scatter' || arrangement === 'grid' ? step : step * 0.9
  const first = Math.max(-1, Math.floor((x0 - r.x) / step) - 2)
  const last = Math.min(Math.ceil(r.w / step) + 1, Math.ceil((x0 + width / pxPerCm - r.x) / step) + 2)
  const top = Math.max(-1, Math.floor((y0 - r.y) / rowStep) - 2)
  const bottom = Math.min(Math.ceil(r.h / rowStep) + 1, Math.ceil((y0 + height / pxPerCm - r.y) / rowStep) + 2)
  for (let col = first; col <= last; col++) {
    for (let row = top; row <= bottom; row++) {
      let x = r.x + (col + 0.5) * step
      let y = r.y + (row + 0.5) * rowStep
      if (arrangement === 'half-drop' && col & 1) y += rowStep / 2
      if (arrangement === 'brick' && row & 1) x += step / 2
      if (arrangement === 'diagonal') x += (((row % 4) + 4) % 4) * (step / 4)
      if (arrangement === 'scatter') {
        const random = seeded((col + 977) * 7919 + (row + 131) * 104729)
        x += (random() - 0.5) * step * 0.5
        y += (random() - 0.5) * rowStep * 0.5
      }
      place(x, y, col, row)
    }
  }
}

function jaal(job: Job, r: Rect, step: number, motif: string, colours: Colours, turn = 0): void {
  const { ctx } = job
  ctx.strokeStyle = solid(job, colours.motif)
  ctx.lineWidth = Math.max(0.12, step * 0.035)
  const { x0, pxPerCm, width } = job.view
  const from = Math.max(r.x - r.h, x0 - r.h - step)
  const to = Math.min(r.x + r.w + r.h, x0 + width / pxPerCm + r.h)
  const start = r.x + Math.floor((from - r.x) / step) * step
  ctx.beginPath()
  for (let x = start; x <= to; x += step) {
    ctx.moveTo(x, r.y)
    ctx.lineTo(x + r.h, r.y + r.h)
    ctx.moveTo(x, r.y)
    ctx.lineTo(x - r.h, r.y + r.h)
  }
  ctx.stroke()
  // A flower in every diamond, a bead at every crossing.
  for (let row = 0; row * (step / 2) <= r.h + step; row++) {
    for (let col = Math.floor((start - r.x) / step); r.x + col * step <= to; col++) {
      const y = r.y + row * (step / 2)
      const x = r.x + col * step + (row & 1 ? 0 : step / 2)
      stamp(job, motif, colours, x, y, step * 0.56, false, turn)
      stamp(job, 'ashrafi', colours, x + step / 2, y, step * 0.14)
    }
  }
}

function lines(job: Job, r: Rect, period: number, thickness: number, hex: Hex, alongWidth: boolean): void {
  const { ctx } = job
  ctx.fillStyle = solid(job, hex)
  const span = alongWidth ? r.w : r.h
  const count = Math.ceil(span / period)
  for (let i = 0; i < count; i++) {
    const at = i * period + period / 2 - thickness / 2
    if (alongWidth) ctx.fillRect(r.x + at, r.y, thickness, r.h)
    else ctx.fillRect(r.x, r.y + at, r.w, thickness)
  }
}

/** Leheriya: diagonal waves from pleating, rolling and tying the whole cloth. */
function waves(job: Job, r: Rect, period: number, thickness: number, hex: Hex): void {
  const { ctx } = job
  ctx.strokeStyle = ink(job, hex)
  ctx.lineWidth = thickness
  const { x0, pxPerCm, width } = job.view
  const from = Math.max(r.x - r.h, x0 - r.h - period)
  const to = Math.min(r.x + r.w + r.h, x0 + width / pxPerCm + r.h)
  for (let x = r.x + Math.floor((from - r.x) / period) * period; x <= to; x += period) {
    ctx.beginPath()
    for (let t = 0; t <= r.h + 2; t += 2) {
      const wobble = Math.sin(t / 2.6) * period * 0.12
      if (t === 0) ctx.moveTo(x + wobble, r.y)
      else ctx.lineTo(x + t + wobble, r.y + t)
    }
    ctx.stroke()
  }
}

/** The khat: the fine square check that the density of Kota's yarns makes. */
function khat(job: Job): void {
  const r = { x: 0, y: 0, w: job.layout.length, h: job.layout.width }
  const light = 'rgba(255,250,235,0.16)'
  if (job.pass === 'zari' || job.view.pxPerCm < 3) return
  job.ctx.fillStyle = light
  const step = 0.7
  const { x0, pxPerCm, width } = job.view
  for (let x = Math.floor(x0 / step) * step; x < Math.min(r.w, x0 + width / pxPerCm); x += step) job.ctx.fillRect(x, 0, step * 0.18, r.h)
  for (let y = 0; y < r.h; y += step) job.ctx.fillRect(x0, y, width / pxPerCm, step * 0.18)
}

function paintBody(job: Job): void {
  const { body } = job.design
  const r = job.layout.body
  const ground = mix(body.warp, body.weft, 0.5)
  const colours = { motif: body.motifColour, accent: body.accent, ground }
  fill(job, r, ground)
  clipped(job, r, () => {
    if (body.pattern === 'butis') {
      repeats(job, r, body.spacingCm, body.arrangement, (x, y, col) =>
        stamp(job, body.motif, colours, x, y, body.motifSizeCm, body.mirror && (col & 1) === 1),
      )
    } else if (body.pattern === 'jaal') {
      jaal(job, r, Math.max(body.spacingCm, body.motifSizeCm * 1.5), body.motif, colours)
    } else if (body.pattern === 'stripes') {
      lines(job, r, body.stripeWidthCm + body.stripeGapCm, body.stripeWidthCm, body.stripeColour, true)
    } else if (body.pattern === 'bands') {
      lines(job, r, body.stripeWidthCm + body.stripeGapCm, body.stripeWidthCm, body.stripeColour, false)
    } else if (body.pattern === 'leheriya') {
      waves(job, r, body.stripeWidthCm + body.stripeGapCm, body.stripeWidthCm, body.stripeColour)
    } else if (body.pattern === 'checks') {
      const period = body.stripeWidthCm + body.stripeGapCm
      lines(job, r, period, body.stripeWidthCm, body.stripeColour, true)
      lines(job, r, period, body.stripeWidthCm, body.stripeColour, false)
    }
  })
}

function teeth(job: Job, x: number, y: number, length: number, size: number, direction: 1 | -1, hex: Hex, horizontal: boolean): void {
  const { ctx } = job
  ctx.fillStyle = solid(job, hex)
  const count = Math.max(1, Math.round(length / size))
  const step = length / count
  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const a = i * step
    if (horizontal) {
      ctx.moveTo(x + a, y)
      // stepped temple spire
      ctx.lineTo(x + a + step * 0.2, y + direction * size * 0.35)
      ctx.lineTo(x + a + step * 0.34, y + direction * size * 0.35)
      ctx.lineTo(x + a + step * 0.5, y + direction * size)
      ctx.lineTo(x + a + step * 0.66, y + direction * size * 0.35)
      ctx.lineTo(x + a + step * 0.8, y + direction * size * 0.35)
      ctx.lineTo(x + a + step, y)
    } else {
      ctx.moveTo(x, y + a)
      ctx.lineTo(x + direction * size * 0.35, y + a + step * 0.2)
      ctx.lineTo(x + direction * size * 0.35, y + a + step * 0.34)
      ctx.lineTo(x + direction * size, y + a + step * 0.5)
      ctx.lineTo(x + direction * size * 0.35, y + a + step * 0.66)
      ctx.lineTo(x + direction * size * 0.35, y + a + step * 0.8)
      ctx.lineTo(x, y + a + step)
    }
  }
  ctx.fill()
}

/** `atTop` borders have their selvedge at the top and face the body downwards. */
function paintBorder(job: Job, border: Border, r: Rect, atTop: boolean): void {
  if (r.h <= 0 || !visible(job, r)) return
  const lineTotal = border.lines.reduce((sum, l) => sum + l.widthMm / 10, 0)
  const band: Rect = { x: r.x, w: r.w, h: r.h - lineTotal, y: atTop ? r.y : r.y + lineTotal }
  const colours = { motif: border.thread, accent: border.accent, ground: border.ground }
  fill(job, r, border.ground)

  // Fine lines between the border and the body, outermost first.
  let edge = atTop ? band.y + band.h : band.y
  for (const line of border.lines) {
    const h = line.widthMm / 10
    fill(job, { x: r.x, w: r.w, y: atTop ? edge : edge - h, h }, line.colour)
    edge += atTop ? h : -h
  }

  const rim = Math.max(0.25, band.h * 0.07)
  clipped(job, band, () => {
    const mid = band.y + band.h / 2
    const inner = atTop ? band.y + band.h : band.y
    const toward = atTop ? -1 : 1
    if (border.style !== 'plain') {
      fill(job, { x: band.x, w: band.w, y: band.y + rim * 0.9, h: rim * 0.45 }, border.thread)
      fill(job, { x: band.x, w: band.w, y: band.y + band.h - rim * 1.35, h: rim * 0.45 }, border.thread)
    }
    if (border.style === 'stripes') {
      const stripe = band.h / 11
      for (let i = 2; i < 10; i += 2) {
        fill(job, { x: band.x, w: band.w, y: band.y + i * stripe, h: stripe * (i % 4 === 0 ? 1.1 : 0.55) }, i % 4 === 0 ? border.accent : border.thread)
      }
    } else if (border.style === 'temple') {
      // Temple points rise from the border towards the body, as on a korvai edge.
      const height = band.h * 0.54
      teeth(job, band.x, inner + toward * height, band.w, height, -toward as 1 | -1, border.thread, true)
      const step = band.w / Math.max(1, Math.round(band.w / (band.h * 0.58)))
      repeats(job, { x: band.x, y: atTop ? band.y : inner, w: band.w, h: 1 }, step, 'grid', (x) =>
        stamp(job, border.motif, colours, x - step / 2, mid + toward * band.h * 0.23, band.h * 0.26),
      )
    } else if (border.style === 'vine') {
      const wave = band.h * 2.2
      const { ctx } = job
      ctx.strokeStyle = solid(job, border.thread)
      ctx.lineWidth = band.h * 0.07
      const { x0, pxPerCm, width } = job.view
      const start = band.x + Math.floor(Math.max(0, x0 - band.x) / wave) * wave
      const end = Math.min(band.x + band.w, x0 + width / pxPerCm) + wave
      ctx.beginPath()
      for (let x = start; x <= end; x += wave / 24) {
        const y = mid + Math.sin(((x - band.x) / wave) * Math.PI * 2) * band.h * 0.2
        if (x === start) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      for (let x = start; x <= end; x += wave / 2) {
        const crest = Math.floor((x - band.x) / (wave / 2)) & 1 ? 1 : -1
        stamp(job, border.motif, colours, x + wave / 4, mid - crest * band.h * 0.05, band.h * 0.42)
        stamp(job, 'patti', { ...colours, motif: border.accent }, x, mid + crest * band.h * 0.2, band.h * 0.22, false, crest * 0.9)
      }
    } else if (border.style === 'motif' || border.style === 'rudraksha') {
      const motif = border.style === 'rudraksha' ? 'rudraksha' : border.motif
      const size = band.h * (border.style === 'rudraksha' ? 0.5 : 0.68)
      repeats(job, { x: band.x, y: band.y, w: band.w, h: 1 }, size * 1.15, 'grid', (x, _y, col) =>
        stamp(job, motif, colours, x, mid, size, (col & 1) === 1 && border.style === 'motif'),
      )
    }
  })
  if (border.style !== 'none') {
    // The selvedge, as woven.
    fill(job, { x: r.x, w: r.w, y: atTop ? r.y : r.y + r.h - 0.35, h: 0.35 }, mix(border.ground, border.thread, 0.5))
  }
}

/** Pallu motifs stand upright when the pallu hangs: their heads point back along the length, to the shoulder. */
const HANGING = -Math.PI / 2

function paintSection(job: Job, section: PalluSection, r: Rect): void {
  const ground = job.design.pallu.ground
  const colours = { motif: section.thread, accent: section.accent, ground }
  clipped(job, r, () => {
    const edge = Math.min(0.6, r.w * 0.08)
    if (section.kind === 'stripes') {
      const period = Math.max(1.2, r.w / 5)
      lines(job, r, period, period * 0.34, section.thread, true)
      lines(job, { ...r, x: r.x + period * 0.5 }, period, period * 0.1, section.accent, true)
      return
    }
    if (section.kind === 'plain') return
    fill(job, { x: r.x, y: r.y, w: edge, h: r.h }, section.thread)
    fill(job, { x: r.x + r.w - edge, y: r.y, w: edge, h: r.h }, section.thread)
    if (section.kind === 'temple') {
      teeth(job, r.x + r.w - edge, r.y, r.h, Math.min(r.w * 0.8, 12), -1, section.thread, false)
    } else if (section.kind === 'motif-row') {
      const size = Math.min(r.w * 0.78, r.h / 3)
      const count = Math.max(1, Math.floor(r.h / (size * 1.08)))
      for (let i = 0; i < count; i++) {
        stamp(job, section.motif, colours, r.x + r.w / 2, r.y + ((i + 0.5) * r.h) / count, size, (i & 1) === 1, HANGING)
      }
    } else if (section.kind === 'panel') {
      const size = Math.min(r.w * 0.86, r.h * 0.56)
      const cx = r.x + r.w / 2
      const cy = r.y + r.h / 2
      stamp(job, section.motif, colours, cx, cy, size, false, HANGING)
      const small = size * 0.34
      for (const side of [-1, 1]) {
        stamp(job, section.motif, colours, cx, cy + side * (size * 0.5 + small * 0.75), small, side > 0, HANGING)
      }
      repeats(job, { x: r.x, y: r.y, w: r.w, h: r.h }, Math.max(3.5, small * 0.7), 'brick', (x, y) => {
        if (Math.abs(y - cy) > size * 0.5 + small * 1.35) stamp(job, 'ashrafi', colours, x, y, 2.4)
      })
    } else if (section.kind === 'jaal') {
      jaal(job, r, Math.max(6, Math.min(11, r.w / 3)), section.motif, colours, HANGING)
    }
  })
}

function paintPallu(job: Job): void {
  const { pallu } = job.design
  const r = job.layout.pallu
  fill(job, r, pallu.ground)
  for (const { id, rect } of job.layout.sections) {
    const section = pallu.sections.find((s) => s.id === id)
    if (section) paintSection(job, section, rect)
  }
  const first = pallu.sections[0]
  if (pallu.corner !== 'none' && first) {
    const size = Math.min(pallu.cornerSizeCm, r.h / 3)
    const colours = { motif: first.thread, accent: first.accent, ground: pallu.ground }
    for (const top of [true, false]) {
      const y = top ? r.y + size * 0.62 : r.y + r.h - size * 0.62
      const x = r.x - size * 0.45
      // The brocade leaves a little open ground around a corner motif.
      job.ctx.fillStyle = ink(job, mix(job.design.body.warp, job.design.body.weft, 0.5))
      job.ctx.beginPath()
      job.ctx.arc(x, y, size * 0.58, 0, Math.PI * 2)
      job.ctx.fill()
      stamp(job, pallu.corner, colours, x, y, size, false, top ? 0.75 : -0.75 + Math.PI)
    }
  }
}

function paintBlouse(job: Job): void {
  const r = job.layout.blouse
  if (!r) return
  const { blouse, border } = job.design
  const source = border.bottom
  const colours = { motif: source.thread, accent: source.accent, ground: blouse.colour }
  fill(job, r, blouse.colour)
  clipped(job, r, () => {
    if (blouse.motif !== 'none') {
      repeats(job, r, 10, 'half-drop', (x, y) => stamp(job, blouse.motif as string, colours, x, y, 3.2))
    }
    if (blouse.sleeveBorder && source.style !== 'none') {
      // Two bands across the piece become the sleeve ends when it is cut.
      const h = Math.min(source.widthCm, 10)
      for (const x of [r.x + 4, r.x + r.w - h - 4]) {
        fill(job, { x, y: r.y, w: h, h: r.h }, source.ground)
        fill(job, { x: x + h * 0.08, y: r.y, w: h * 0.07, h: r.h }, source.thread)
        fill(job, { x: x + h * 0.85, y: r.y, w: h * 0.07, h: r.h }, source.thread)
        repeats(job, { x, y: r.y, w: 1, h: r.h }, h * 0.7, 'grid', (_x, y) => stamp(job, source.motif, { ...colours, ground: source.ground }, x + h / 2, y, h * 0.55))
      }
    }
  })
}

/** Where a piece of lettering sits on the cloth, and how it is turned. */
export function textSpot(layout: Layout, mark: TextMark): { x: number; y: number; turn: number } | null {
  const h = mark.heightCm
  switch (mark.placement) {
    case 'pallu-end':
      return { x: layout.length - h * 1.1, y: layout.pallu.y + layout.pallu.h / 2, turn: -Math.PI / 2 }
    case 'pallu-corner':
      return { x: layout.length - h * 1.1 - 2, y: layout.pallu.y + layout.pallu.h - Math.max(10, h * 5), turn: -Math.PI / 2 }
    case 'inner-end':
      return { x: layout.body.x + h * 2 + 6, y: layout.body.y + layout.body.h - h * 2, turn: 0 }
    case 'blouse-back':
      return layout.blouse ? { x: layout.blouse.x + layout.blouse.w / 2, y: layout.blouse.y + layout.blouse.h * 0.3, turn: 0 } : null
    case 'blouse-sleeve':
      return layout.blouse ? { x: layout.blouse.x + layout.blouse.w / 2, y: layout.blouse.y + layout.blouse.h * 0.78, turn: 0 } : null
  }
}

/* A mark's type size, in letter heights, and the room its panel adds at both ends, in type sizes. */
const TYPE = 1.4
const PANEL = 0.6

const fontFor = (text: string, px: number) => `${px}px ${/[\u0900-\u097F]/.test(text) ? FONTS.devanagari : FONTS.latin}`

/** Text width in type sizes, measured with the face it is painted in. */
function widthInEms(text: string): number {
  const probe = context(surface(4, 4))
  probe.font = fontFor(text, 100)
  return probe.measureText(text).width / 100
}

/** The longest mark each place holds, along the line of the lettering. */
function roomFor(layout: Layout, placement: TextMark['placement'], at: { x: number; y: number }): number {
  const { pallu, body, blouse } = layout
  if (placement === 'pallu-end') return pallu.h
  if (placement === 'pallu-corner') return 2 * Math.min(at.y - pallu.y, pallu.y + pallu.h - at.y)
  if (placement === 'inner-end') return 2 * (at.x - body.x)
  return blouse?.w ?? 0
}

/** How long a mark is on the cloth, panel and all, and how much its place holds. Null if it is not drawn. */
export function letteringFit(design: Design, mark: TextMark, measure = widthInEms): { needsCm: number; roomCm: number } | null {
  const layout = layoutOf(design)
  const at = textSpot(layout, mark)
  if (!at) return null
  return { needsCm: (measure(mark.text) + PANEL) * mark.heightCm * TYPE, roomCm: roomFor(layout, mark.placement, at) }
}

/** A plain panel behind lettering, so a name stays readable over brocade. */
function cartouche(job: Job, mark: TextMark, w: number, h: number): void {
  const { pallu, blouse, body } = job.design
  const ground = mark.placement.startsWith('blouse') ? blouse.colour : mark.placement === 'inner-end' ? mix(body.warp, body.weft, 0.5) : pallu.ground
  const ctx = job.ctx
  ctx.fillStyle = ink(job, ground)
  ctx.strokeStyle = ink(job, mark.colour)
  ctx.lineWidth = 0.18
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.35)
  ctx.fill()
  ctx.stroke()
}

function paintText(job: Job, mark: TextMark): void {
  const at = textSpot(job.layout, mark)
  if (!at) return
  const px = Math.max(10, Math.min(900, Math.round(mark.heightCm * job.view.pxPerCm * TYPE)))
  const font = fontFor(mark.text, px)
  const w = Math.ceil((widthInEms(mark.text) + PANEL) * px)
  const h = Math.ceil(px * 1.7)
  const out = surface(w, h)
  const ctx = context(out)
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = paintColour(job, ctx, 'motif', { motif: mark.colour, accent: mark.colour, ground: mark.colour }, w, h)
  ctx.fillText(mark.text, w / 2, h / 2)
  if (mark.technique === 'embroidered' && job.pass === 'colour') {
    ctx.strokeStyle = mix(mark.colour, '#ffffff', 0.45)
    ctx.setLineDash([px * 0.07, px * 0.05])
    ctx.lineWidth = Math.max(1, px * 0.025)
    ctx.strokeText(mark.text, w / 2, h / 2)
  }
  const cm = (mark.heightCm * TYPE) / px
  const main = job.ctx
  main.save()
  main.translate(at.x, at.y)
  main.rotate(at.turn)
  cartouche(job, mark, w * cm, h * cm)
  if (mark.technique === 'woven') {
    // Woven lettering steps along the graph, thread by thread.
    const cells = Math.max(12, Math.round(mark.heightCm * TYPE * job.hints.threadsPerCm))
    const graph = surface(Math.max(1, Math.round((w * cells) / h)), cells)
    context(graph).drawImage(out, 0, 0, graph.width, graph.height)
    main.imageSmoothingEnabled = false
    main.drawImage(graph, (-w * cm) / 2, (-h * cm) / 2, w * cm, h * cm)
  } else {
    main.shadowColor = 'rgba(0,0,0,0.4)'
    main.shadowBlur = mark.technique === 'painted' ? 5 : 2
    main.drawImage(out, (-w * cm) / 2, (-h * cm) / 2, w * cm, h * cm)
  }
  main.restore()
}

/** Warp and weft: visible threads when close, a soft grain from afar. Shot cloth keeps both yarn colours. */
function paintWeave(job: Job): void {
  const { ctx, design, hints, view } = job
  const threadPx = view.pxPerCm / hints.threadsPerCm
  const size = 64
  const pattern = surface(size, size)
  const p = context(pattern)
  const threads = 8
  const cell = size / threads
  const random = seeded(7)
  const [warp, weft] = [design.body.warp, design.body.weft]
  const shot = warp !== weft
  for (let y = 0; y < threads; y++) {
    for (let x = 0; x < threads; x++) {
      const warpUp = (x + y) % 2 === 0
      const alpha = threadPx >= 3 ? 0.2 : 0.08
      p.fillStyle = warpUp ? `rgba(255,244,222,${alpha * (0.5 + random() * 0.7)})` : `rgba(20,8,4,${alpha * (0.5 + random() * 0.8)})`
      p.fillRect(x * cell, y * cell, cell, cell)
      if (shot) {
        const [r, g, b] = rgb(warpUp ? warp : weft)
        p.fillStyle = `rgba(${r},${g},${b},0.26)`
        p.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2)
      }
    }
  }
  const paint = ctx.createPattern(pattern, 'repeat')
  if (!paint) return
  const tileCm = (threads / hints.threadsPerCm) * (threadPx < 2 ? 2 / Math.max(threadPx, 0.35) : 1)
  paint.setTransform(new DOMMatrix().scale(tileCm / size))
  ctx.fillStyle = paint
  ctx.fillRect(0, 0, job.layout.length, job.layout.width)
}

/** Light across silk: broad soft bands, stronger on glossier cloth. */
function paintSheen(job: Job): void {
  const { ctx, layout, hints } = job
  if (hints.sheen <= 0) return
  const g = ctx.createLinearGradient(0, 0, layout.length, 0)
  const bands = 14
  for (let i = 0; i <= bands; i++) {
    g.addColorStop(i / bands, i % 2 ? `rgba(255,236,206,${0.16 * hints.sheen})` : `rgba(12,4,2,${0.1 * hints.sheen})`)
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, layout.length, layout.width)
}

export function paintCloth(ctx: Ctx, design: Design, hints: Hints, view: View, pass: Pass = 'colour'): void {
  const job: Job = { ctx, design, hints, pass, view, layout: layoutOf(design), tiles: new Map() }
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, view.width, view.height)
  ctx.setTransform(view.pxPerCm, 0, 0, view.pxPerCm, -view.x0 * view.pxPerCm, -view.y0 * view.pxPerCm)
  ctx.beginPath()
  ctx.rect(0, 0, job.layout.length, job.layout.width)
  ctx.clip()
  paintBody(job)
  paintBlouse(job)
  paintPallu(job)
  paintBorder(job, design.border.top, job.layout.borderTop, true)
  paintBorder(job, design.border.bottom, job.layout.borderBottom, false)
  for (const mark of design.texts) paintText(job, mark)
  if (design.craft === 'kota-doria') khat(job)
  if (pass === 'colour') {
    paintWeave(job)
    paintSheen(job)
  }
  ctx.restore()
}

/** Render a region to a new canvas: previews, thumbnails, textures. */
export function renderCloth(design: Design, hints: Hints, pxPerCm: number, pass: Pass = 'colour', region?: Rect): HTMLCanvasElement {
  const layout = layoutOf(design)
  const r = region ?? { x: 0, y: 0, w: layout.length, h: layout.width }
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(r.w * pxPerCm))
  canvas.height = Math.max(1, Math.round(r.h * pxPerCm))
  const ctx = canvas.getContext('2d')
  if (ctx) paintCloth(ctx, design, hints, { x0: r.x, y0: r.y, pxPerCm, width: canvas.width, height: canvas.height }, pass)
  return canvas
}
