/** Where the studio lives, relative so the site works on any path. */
export const studioLink = (craftId?: string) => (craftId ? `./studio.html#craft=${craftId}` : './studio.html')

export const asset = (path: string) => `${import.meta.env.BASE_URL}images/${path}`

export const SECTIONS = [
  { id: 'detail', label: 'What you can change' },
  { id: 'crafts', label: 'Crafts' },
  { id: 'order', label: 'How it works' },
  { id: 'house', label: 'The house' },
  { id: 'desktop', label: 'Desktop' },
] as const
