/** Gives the studio page `window.wmiDesktop`, and nothing else of Electron or Node. */
import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopBridge, ToolCall } from '../src/shared/bridge'
import { CHANNEL } from './channels'

type Handler = Parameters<DesktopBridge['onToolCall']>[0]

let handler: Handler | null = null

// Every new page starts out deaf, whatever the page before it had registered.
ipcRenderer.send(CHANNEL.toolListening, false)

ipcRenderer.on(CHANNEL.toolCall, async (_event, id: string, call: ToolCall) => {
  let reply: Awaited<ReturnType<Handler>>
  try {
    reply = handler ? await handler(call) : { ok: false, message: 'The studio is not ready. Try again in a moment.' }
  } catch (error) {
    console.error(`tool call ${call.name} failed`, error)
    reply = { ok: false, message: 'The studio could not do that. Call get_design to see where it stands.' }
  }
  ipcRenderer.send(CHANNEL.toolReply, id, reply)
})

/** `invoke`, with Electron's "Error invoking remote method" wrapping taken off the message. */
const ask = (channel: string, ...args: unknown[]) =>
  ipcRenderer.invoke(channel, ...args).catch((error: Error) => {
    throw new Error(error.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, ''))
  })

const bridge: DesktopBridge = {
  onToolCall(next) {
    handler = next
    ipcRenderer.send(CHANNEL.toolListening, true)
    return () => {
      if (handler !== next) return
      handler = null
      ipcRenderer.send(CHANNEL.toolListening, false)
    }
  },
  mcp: {
    status: () => ask(CHANNEL.mcpStatus),
    setEnabled: (enabled) => ask(CHANNEL.mcpSetEnabled, enabled),
    newKey: () => ask(CHANNEL.mcpNewKey),
  },
  apiKey: {
    load: () => ask(CHANNEL.keyLoad),
    save: (key) => ask(CHANNEL.keySave, key),
  },
  saveFile: (suggestedName, data) => ask(CHANNEL.saveFile, suggestedName, data),
}

contextBridge.exposeInMainWorld('wmiDesktop', bridge)
