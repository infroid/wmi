/** Dye colours offered by name. People and AI can ask for a name; any hex is also accepted. */

export type Hex = string

export type Dye = { id: string; name: string; hex: Hex; family: Family }

export type Family = 'Zari' | 'Reds' | 'Pinks' | 'Yellows' | 'Greens' | 'Blues' | 'Purples' | 'Neutrals' | 'Earths'

/** A thread colour equal to one of these is specified and painted as zari; any other is silk or cotton. */
export const ZARI_SHADES: Record<string, 'gold' | 'silver'> = { '#D2A862': 'gold', '#A8874E': 'gold', '#C9CCD1': 'silver' }

export const isZari = (hex: Hex): boolean => hex.toUpperCase() in ZARI_SHADES

export const DYES: readonly Dye[] = [
  { id: 'zari-gold', name: 'Gold zari', hex: '#D2A862', family: 'Zari' },
  { id: 'zari-antique', name: 'Antique gold zari', hex: '#A8874E', family: 'Zari' },
  { id: 'zari-silver', name: 'Silver zari', hex: '#C9CCD1', family: 'Zari' },
  { id: 'lac', name: 'Lac maroon', hex: '#6B1E33', family: 'Reds' },
  { id: 'kumkum', name: 'Kumkum red', hex: '#A3172A', family: 'Reds' },
  { id: 'anar', name: 'Anar', hex: '#B83A3A', family: 'Reds' },
  { id: 'sindoor', name: 'Sindoor', hex: '#C2451E', family: 'Reds' },
  { id: 'wine', name: 'Deep lacquer', hex: '#3A1420', family: 'Reds' },
  { id: 'rani', name: 'Rani pink', hex: '#B0175F', family: 'Pinks' },
  { id: 'gulab', name: 'Gulab', hex: '#C9607A', family: 'Pinks' },
  { id: 'kamal', name: 'Lotus blush', hex: '#E3A5A8', family: 'Pinks' },
  { id: 'haldi', name: 'Haldi', hex: '#D89A1C', family: 'Yellows' },
  { id: 'genda', name: 'Marigold', hex: '#D9731D', family: 'Yellows' },
  { id: 'nimbu', name: 'Lime pith', hex: '#D9D27A', family: 'Yellows' },
  { id: 'mehendi', name: 'Mehendi', hex: '#6E7038', family: 'Greens' },
  { id: 'panna', name: 'Panna emerald', hex: '#0F6B52', family: 'Greens' },
  { id: 'bottle', name: 'Forest', hex: '#1F4535', family: 'Greens' },
  { id: 'neem', name: 'Neem sage', hex: '#8A9481', family: 'Greens' },
  { id: 'tota', name: 'Parrot green', hex: '#4E9A3C', family: 'Greens' },
  { id: 'neel', name: 'Neel indigo', hex: '#1F2F5C', family: 'Blues' },
  { id: 'monsoon', name: 'Monsoon teal', hex: '#1D3339', family: 'Blues' },
  { id: 'mayur', name: 'Peacock blue', hex: '#0E5A6E', family: 'Blues' },
  { id: 'aakash', name: 'Sky', hex: '#7FA7C4', family: 'Blues' },
  { id: 'firozi', name: 'Firozi', hex: '#1E8F91', family: 'Blues' },
  { id: 'jamun', name: 'Jamun', hex: '#4B2352', family: 'Purples' },
  { id: 'baingani', name: 'Aubergine', hex: '#5C2A4A', family: 'Purples' },
  { id: 'lavender', name: 'Lavender', hex: '#9C8BB4', family: 'Purples' },
  { id: 'kora', name: 'Kora ivory', hex: '#F1E9DA', family: 'Neutrals' },
  { id: 'shankh', name: 'Shell white', hex: '#F8F5EE', family: 'Neutrals' },
  { id: 'kajal', name: 'Kajal black', hex: '#1A1512', family: 'Neutrals' },
  { id: 'slate', name: 'Slate', hex: '#55585C', family: 'Neutrals' },
  { id: 'dhool', name: 'Dove grey', hex: '#B9B2A8', family: 'Neutrals' },
  { id: 'mitti', name: 'Mitti sandstone', hex: '#C9A987', family: 'Earths' },
  { id: 'geru', name: 'Geru', hex: '#8E4124', family: 'Earths' },
  { id: 'khaki', name: 'Tussar gold', hex: '#B48A55', family: 'Earths' },
  { id: 'kattha', name: 'Kattha brown', hex: '#5A3324', family: 'Earths' },
]

const HEX = /^#[0-9a-fA-F]{6}$/

/** Accept `#rrggbb`, a dye id or a dye name; return an upper-case hex, or null. */
export function toHex(input: string): Hex | null {
  const value = input.trim()
  if (HEX.test(value)) return value.toUpperCase()
  const key = value.toLowerCase()
  const dye = DYES.find((d) => d.id === key || d.name.toLowerCase() === key)
  return dye ? dye.hex.toUpperCase() : null
}

export function rgb(hex: Hex): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function hexOf(r: number, g: number, b: number): Hex {
  const part = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase()
}

export function mix(a: Hex, b: Hex, t: number): Hex {
  const [ar, ag, ab] = rgb(a)
  const [br, bg, bb] = rgb(b)
  return hexOf(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t)
}

/** WCAG relative luminance, 0 to 1. */
export function luminance(hex: Hex): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: Hex, b: Hex): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** The closest named dye, with how it differs, so the atelier has words beside every hex. */
export function colourName(hex: Hex): string {
  const [r, g, b] = rgb(hex)
  let best = DYES[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const dye of DYES) {
    const [dr, dg, db] = rgb(dye.hex)
    const meanRed = (r + dr) / 2
    const distance = (2 + meanRed / 256) * (r - dr) ** 2 + 4 * (g - dg) ** 2 + (2 + (255 - meanRed) / 256) * (b - db) ** 2
    if (distance < bestDistance) {
      best = dye
      bestDistance = distance
    }
  }
  return bestDistance < 40 ? best.name : `near ${best.name}`
}
