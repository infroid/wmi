import { useEffect, useState, type RefObject } from 'react'

export type Box = { width: number; height: number }

/** The element's size, reported only once it comes near the screen, so far-off cloth is not painted. */
export function useBox(ref: RefObject<HTMLElement | null>): Box | null {
  const [near, setNear] = useState(false)
  const [box, setBox] = useState<Box | null>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { rootMargin: '300px' },
    )
    seen.observe(node)
    const sized = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setBox((old) => (old && old.width === width && old.height === height ? old : { width, height }))
    })
    sized.observe(node)
    return () => {
      seen.disconnect()
      sized.disconnect()
    }
  }, [ref])

  return near && box && box.width > 0 && box.height > 0 ? box : null
}
