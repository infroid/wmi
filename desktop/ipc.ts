/** What the studio page may ask of the main process. Every message is checked to come from the app itself. */
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { app, dialog, ipcMain, type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import type { AiControl } from './ai-control'
import { isAppUrl } from './app-protocol'
import { CHANNEL } from './channels'
import type { KeyStore } from './key-store'
import { safeName } from './safe-name'
import type { StudioLink } from './studio-link'

type Parts = { studio: () => BrowserWindow | null; link: StudioLink; ai: AiControl; keys: KeyStore }

/** True when the sender is the top frame of the studio window, showing one of the app's own pages. */
function fromStudio(studio: Parts['studio'], event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame
  return event.sender === studio()?.webContents && !!frame && frame.parent === null && isAppUrl(frame.url)
}

async function saveFile(window: BrowserWindow, name: unknown, data: unknown): Promise<boolean> {
  if (typeof name !== 'string' || !(typeof data === 'string' || data instanceof Uint8Array)) throw new Error('There is nothing to save.')
  const defaultPath = path.join(app.getPath('downloads'), safeName(name))
  const { canceled, filePath } = await dialog.showSaveDialog(window, { defaultPath })
  if (canceled || !filePath) return false
  await writeFile(filePath, data)
  return true
}

export function registerIpc({ studio, link, ai, keys }: Parts): void {
  const handle = (channel: string, run: (...args: unknown[]) => unknown) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!fromStudio(studio, event)) throw new Error('Refused: the request did not come from the studio.')
      return run(...args)
    })
  const on = (channel: string, run: (event: IpcMainEvent, ...args: unknown[]) => void) =>
    ipcMain.on(channel, (event, ...args) => {
      if (fromStudio(studio, event)) run(event, ...args)
    })

  on(CHANNEL.toolListening, (event, listening) => link.listening(listening === true ? event.sender : null))
  on(CHANNEL.toolReply, (_event, id, reply) => link.reply(id, reply))
  handle(CHANNEL.mcpStatus, () => ai.status())
  handle(CHANNEL.mcpSetEnabled, (enabled) => ai.setEnabled(enabled === true))
  handle(CHANNEL.mcpNewKey, () => ai.newKey())
  handle(CHANNEL.keyLoad, () => keys.load())
  handle(CHANNEL.keySave, (key) => keys.save(key))
  handle(CHANNEL.saveFile, (name, data) => saveFile(studio()!, name, data))
}
