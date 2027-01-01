import { useEffect, useState } from 'react'

let loaded: Promise<unknown> | null = null

/** Lettering on a canvas needs its font before it is painted; ask for both scripts once. */
const load = () =>
  (loaded ??= Promise.allSettled([
    document.fonts.load('32px Eczar', 'Aa 12'),
    document.fonts.load('32px "Tiro Devanagari Hindi"', 'अनन्या'),
  ]))

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    void load().then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [])
  return ready
}
