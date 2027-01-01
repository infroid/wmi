/** The studio window, and the rules every page in the app lives by. */
import { BrowserWindow, Menu, shell, type Session, type WebContents } from 'electron'
import { isAppUrl, STUDIO_URL } from './app-protocol'

/** Web links open in the person's browser; nothing else leaves the app. */
function openOutside(url: string): void {
  if (url.startsWith('https://')) void shell.openExternal(url)
}

export function guard(contents: WebContents): void {
  const stay = (event: { preventDefault(): void }, url: string) => {
    if (isAppUrl(url)) return
    event.preventDefault()
    openOutside(url)
  }
  contents.on('will-navigate', (event) => stay(event, event.url))
  contents.on('will-frame-navigate', (event) => {
    if (!event.isMainFrame && !isAppUrl(event.url)) event.preventDefault()
  })
  contents.on('will-redirect', (event) => stay(event, event.url))
  contents.on('will-attach-webview', (event) => event.preventDefault())
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
}

/** No camera, microphone, location or notifications. Copying text the person asked to copy is allowed. */
export function denyPermissions(session: Session): void {
  const allowed = (permission: string) => permission === 'clipboard-sanitized-write'
  session.setPermissionRequestHandler((_contents, permission, done) => done(allowed(permission)))
  session.setPermissionCheckHandler((_contents, permission) => allowed(permission))
  session.setDevicePermissionHandler(() => false)
}

export function setMenu(): void {
  const mac = process.platform === 'darwin'
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac ? [{ role: 'appMenu' as const }] : []),
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]),
  )
}

export function createStudioWindow(preload: string): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'Wear My India Studio',
    backgroundColor: '#F3EDE2',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false },
  })
  window.once('ready-to-show', () => window.show())
  window.loadURL(STUDIO_URL).catch((error: unknown) => console.error('the studio did not load', error))
  return window
}
