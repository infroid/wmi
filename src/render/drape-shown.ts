/** Only Nivi and seedha pallu are modelled; other drapes are shown as Nivi. Free of three.js on purpose. */
export type Shown = 'nivi' | 'gujarati'

export const drapeShown = (drapeId: string): Shown => (drapeId === 'gujarati' ? 'gujarati' : 'nivi')
