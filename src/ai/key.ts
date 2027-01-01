/**
 * The person's Claude API key. The desktop app keeps it encrypted by the operating system; a browser
 * keeps it in memory, and on this device only if the person asks.
 */
import { desktop } from '../shared/bridge'

const SLOT = 'wmi.assistant.key'

export type KeyState = { ready: boolean; key: string | null; warning: string | null }

let state: KeyState = { ready: false, key: null, warning: null }
const listeners = new Set<() => void>()

function set(next: Partial<KeyState>): void {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

/** Browser storage can be switched off or full; then the key simply stays in memory. */
function stored(value?: string | null): string | null {
  try {
    if (value === undefined) return localStorage.getItem(SLOT)
    if (value === null) localStorage.removeItem(SLOT)
    else localStorage.setItem(SLOT, value)
  } catch (error) {
    console.warn('Browser storage is unavailable', error)
  }
  return null
}

export const keyStore = {
  getState: (): KeyState => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  async load(): Promise<void> {
    if (state.ready) return
    const bridge = desktop()
    try {
      const key = bridge ? await bridge.apiKey.load() : stored()
      if (!state.ready) set({ ready: true, key })
    } catch (error) {
      console.warn('The saved key could not be read', error)
      set({ ready: true, warning: 'The saved key could not be read. Enter it again.' })
    }
  },

  async save(key: string, remember: boolean): Promise<void> {
    set({ ready: true, key, warning: null })
    const bridge = desktop()
    if (!bridge) {
      stored(remember ? key : null)
      return
    }
    try {
      await bridge.apiKey.save(key)
    } catch (error) {
      console.warn('The key could not be saved', error)
      set({ warning: 'The key could not be saved on this computer. It is kept until you quit.' })
    }
  },

  async forget(): Promise<void> {
    set({ ready: true, key: null, warning: null })
    stored(null)
    try {
      await desktop()?.apiKey.save(null)
    } catch (error) {
      console.warn('The saved key could not be removed', error)
      set({ warning: 'The saved key could not be removed from this computer.' })
    }
  },
}
