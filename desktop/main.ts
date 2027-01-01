/** Wear My India Studio for the desktop: the studio page in a locked-down window, open to AI clients over MCP. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { app, BrowserWindow, nativeImage, protocol, safeStorage, session } from 'electron'
import type { McpStatus } from '../src/shared/bridge'
import { createAiControl } from './ai-control'
import { APP_SCHEME, contentSecurityPolicy, serveApp } from './app-protocol'
import { registerIpc } from './ipc'
import { createKeyStore, type Cipher } from './key-store'
import { createStudioLink } from './studio-link'
import { createStudioWindow, denyPermissions, guard, setMenu } from './window'

/** From VITE_ORDER_ENDPOINT at build time, the same setting the studio page is built with. */
declare const ORDER_ORIGIN: string

/** Claude Desktop refuses tool results over about 1 MB, so large pictures are made smaller. */
const MAX_IMAGE = 900_000

// WMI_WEB_DIR serves another folder while developing; an installed app always serves its own.
const webRoot = path.resolve((!app.isPackaged && process.env.WMI_WEB_DIR) || path.join(__dirname, '..', 'web'))

const cipher: Cipher = {
  // On Linux without a keyring Electron "encrypts" with a fixed key, which protects nothing.
  ready: async () =>
    (await safeStorage.isAsyncEncryptionAvailable()) &&
    !(process.platform === 'linux' && ['basic_text', 'unknown'].includes(safeStorage.getSelectedStorageBackend())),
  encrypt: (text) => safeStorage.encryptStringAsync(text),
  decrypt: async (data) => (await safeStorage.decryptStringAsync(data)).result,
}

function fitImage(dataUrl: string): string {
  if (dataUrl.length <= MAX_IMAGE) return dataUrl
  const image = nativeImage.createFromDataURL(dataUrl)
  const { width, height } = image.getSize()
  if (!width || !height) return dataUrl
  const scale = Math.min(1, 1600 / Math.max(width, height))
  const smaller = image.resize({ width: Math.round(width * scale), quality: 'best' })
  // PNG keeps a see-through background; JPEG would turn it black, so it is only the last resort.
  const png = smaller.toDataURL()
  return png.length <= MAX_IMAGE ? png : `data:image/jpeg;base64,${smaller.toJPEG(85).toString('base64')}`
}

/**
 * Puts the stdio bridge in the data folder and says how a client should start it. The path there stays the
 * same when the app updates, and an AppImage has no lasting path inside itself.
 */
async function installBridge(data: string): Promise<McpStatus['stdio']> {
  const script = path.join(data, 'mcp-stdio.cjs')
  await mkdir(data, { recursive: true })
  await writeFile(script, await readFile(path.join(__dirname, 'mcp-stdio.cjs')))
  const appImage = app.isPackaged ? process.env.APPIMAGE : undefined
  return {
    command: appImage || process.execPath,
    // On some Linux systems an AppImage's launcher puts --no-sandbox before the script, which Node refuses. It
    // leaves the command alone when the flag is already there, and after the script nothing reads it.
    args: appImage ? [script, '--no-sandbox'] : [script],
    env: { ELECTRON_RUN_AS_NODE: '1', WMI_MCP_CONFIG: path.join(data, 'mcp.json') },
  }
}

async function start(): Promise<void> {
  await app.whenReady()
  let studio: BrowserWindow | null = null
  const link = createStudioLink()
  const data = app.getPath('userData')

  function openStudio(): void {
    studio = createStudioWindow(path.join(__dirname, 'preload.cjs'))
    studio.webContents.on('render-process-gone', () => link.listening(null))
    studio.on('closed', () => {
      studio = null
      link.listening(null)
    })
  }

  denyPermissions(session.defaultSession)
  // No spellchecker: on Windows and Linux it fetches its dictionaries from Google.
  session.defaultSession.setSpellCheckerLanguages([])
  const policy = contentSecurityPolicy(ORDER_ORIGIN)
  protocol.handle(APP_SCHEME, (request) => serveApp(webRoot, request, policy))
  setMenu()
  const ai = createAiControl({
    configFile: path.join(data, 'mcp.json'),
    version: app.getVersion(),
    stdio: await installBridge(data),
    forward: async (call) => {
      const reply = await link.forward(call)
      return reply.ok && reply.image ? { ...reply, image: fitImage(reply.image) } : reply
    },
  })
  registerIpc({ studio: () => studio, link, ai, keys: createKeyStore(path.join(data, 'anthropic-key.bin'), cipher) })
  // Before the window opens, so the page never reads a switch that is still starting.
  await ai.resume()
  openStudio()

  app.on('second-instance', () => {
    if (!studio) return openStudio()
    if (studio.isMinimized()) studio.restore()
    studio.focus()
  })
  app.on('activate', () => {
    if (!studio) openStudio()
  })
  app.on('will-quit', () => ai.quit())
}

app.setName('Wear My India Studio')
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])
app.on('web-contents-created', (_event, contents) => guard(contents))
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// One copy at a time: two would fight over the AI connection.
if (app.requestSingleInstanceLock()) {
  start().catch((error: unknown) => {
    console.error('Wear My India Studio could not start', error)
    app.exit(1)
  })
} else {
  app.quit()
}
