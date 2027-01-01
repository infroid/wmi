/** Everything to flag about a design: what the rules say, and what only the painter can measure. */
import type { Design } from '../core/design'
import { checkDesign, partOfPlacement, type Issue } from '../core/rules'
import { letteringFit } from '../render/cloth'

/** Lettering longer than its place runs over the border, into the blouse piece or off the cloth. */
export function longLettering(design: Design, measure?: (text: string) => number): Issue[] {
  return design.texts.flatMap((mark): Issue[] => {
    const fit = letteringFit(design, mark, measure)
    if (!fit || fit.needsCm <= fit.roomCm) return []
    const message = `"${mark.text}" is about ${Math.ceil(fit.needsCm)} cm long at this letter height, but its place holds ${Math.floor(fit.roomCm)} cm, so it runs over. Make the letters smaller, shorten it or move it.`
    return [{ id: `long-${mark.id}`, severity: 'cannot', part: partOfPlacement(mark.placement), message }]
  })
}

export const issuesOf = (design: Design): Issue[] => [...checkDesign(design), ...longLettering(design)]
