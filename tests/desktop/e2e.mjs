/**
 * Runs the real desktop app and drives it from outside: the page through Playwright, the AI side through the
 * MCP client. Needs a display:  npm run desktop:build && xvfb-run -a node tests/desktop/e2e.mjs
 * With WMI_APP=<packaged executable> it checks an installed build instead. Screenshots go to WMI_E2E_OUT.
 * The desktop-app workflow does that on macOS and Windows.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { buildStandIn } from './stand-in/build.mjs'

const require = createRequire(import.meta.url)
const { _electron, chromium } = require('playwright')

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const temp = mkdtempSync(path.join(tmpdir(), 'wmi-e2e-'))
const out = process.env.WMI_E2E_OUT ?? path.join(temp, 'out')
const data = path.join(temp, 'data')
const standIn = path.join(temp, 'web')
const packaged = process.env.WMI_APP
const executablePath = packaged ?? require('electron')
const appArgs = [
  ...(packaged ? [] : [repo]),
  `--user-data-dir=${data}`,
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
]
const env = { ...process.env, WMI_WEB_DIR: standIn }

let failures = 0
function check(what, ok, detail = '') {
  if (!ok) failures += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `  [${detail}]` : ''}`)
}

const words = (result) => result.content.map((c) => c.text ?? '').join('\n')

let launches = 0
/** Chromium's own record of what a run asked the network for, to catch anything the app fetches by itself. */
const netLog = () => `--log-net-log=${path.join(temp, `net-${++launches}.json`)}`

function checkOutsideRequests() {
  const logs = readdirSync(temp).filter((file) => file.startsWith('net-'))
  const urls = logs.flatMap((file) => readFileSync(path.join(temp, file), 'utf8').match(/(?<="url":")(https?|wss?):[^"]+/g) ?? [])
  const outside = [...new Set(urls)].filter((url) => new URL(url).hostname !== '127.0.0.1')
  check('the app asks nothing of outside hosts by itself', logs.length === launches && !outside.length, outside.join() || `${logs.length} runs`)
}

/** An installed app has no Node inspector (a fuse turns it off), so drive its page over Chromium's own port. */
async function launchInstalled() {
  const child = spawn(executablePath, [...appArgs, netLog(), '--remote-debugging-port=0'], { env, stdio: ['ignore', 'ignore', 'pipe'] })
  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    child.stderr.on('data', (chunk) => {
      log += chunk
      const found = /DevTools listening on (ws:\S+)/.exec(log)
      if (found) resolve(found[1])
    })
    child.on('exit', () => reject(new Error(`the app exited: ${log.slice(-2000)}`)))
  })
  const browser = await chromium.connectOverCDP(endpoint)
  const [context] = browser.contexts()
  const page = context.pages()[0] ?? (await context.waitForEvent('page'))
  await page.waitForLoadState('load')
  await page.waitForTimeout(1000)
  const close = async () => {
    const exited = new Promise((resolve) => child.once('exit', resolve))
    child.kill('SIGTERM')
    await exited
    await browser.close().catch(() => {})
  }
  return { app: { close }, page }
}

async function launch() {
  if (packaged) return launchInstalled()
  const app = await _electron.launch({ executablePath, args: [...appArgs, netLog()], env })
  const page = await app.firstWindow()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.waitForLoadState('load')
  await app.evaluate(({ shell }) => {
    globalThis.opened = []
    shell.openExternal = async (url) => void globalThis.opened.push(url)
  })
  return { app, page, errors }
}

async function connect(url, token) {
  const client = new Client({ name: 'e2e-client', version: '1.0.0' })
  const headers = { authorization: `Bearer ${token}` }
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }))
  return client
}

async function checkLockdown({ page, errors }) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(500)
  const globals = await page.evaluate(() => [typeof window.require, typeof window.process, Object.keys(window.wmiDesktop).sort().join()])
  check('no Node in the page, only the bridge', globals.join() === 'undefined,undefined,apiKey,mcp,onToolCall,saveFile', globals.join(' '))
  check('page loads from app:// without console errors', page.url() === 'app://wmi/studio.html' && !errors.length, errors.join('; ') || page.url())
  const fonts = await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').length))
  check('self-hosted fonts load under the policy', fonts > 0, `${fonts} faces`)
  const blocked = await page.evaluate(async () => {
    const outside = await fetch('https://example.com/').then(() => false, () => true)
    const inline = document.createElement('script')
    inline.textContent = 'window.inlineRan = true'
    document.body.append(inline)
    const escape = (await fetch('app://wmi/..%2f..%2fpackage.json')).status
    const noEval = window.evalBlocked()
    // Violation events arrive a moment after the block itself.
    await new Promise((resolve) => setTimeout(resolve, 100))
    return { outside, inline: Boolean(window.inlineRan), noEval, violations: [...new Set(window.violations)], escape }
  })
  const named = ['connect-src', 'script-src-elem', 'script-src'].every((d) => blocked.violations.includes(d))
  check('policy blocks other hosts, inline script and eval', blocked.outside && !blocked.inline && blocked.noEval && named, JSON.stringify(blocked))
  check('app:// does not leave web/', blocked.escape === 404)
  errors.length = 0
}

async function checkEscapes({ app, page }) {
  await page.evaluate(() => {
    window.open('https://example.com/new-window')
    window.open('file:///etc/passwd')
    location.href = 'https://example.com/navigate'
  })
  await page.waitForTimeout(500)
  const opened = await app.evaluate(() => globalThis.opened)
  const windows = app.windows().length
  check('no new windows and no navigation away', windows === 1 && page.url().startsWith('app://wmi/'), `${windows} window(s), ${page.url()}`)
  check('only https links go to the system browser', opened.join() === 'https://example.com/new-window,https://example.com/navigate', opened.join())
  const permissions = await page.evaluate(async () => ({
    geo: (await navigator.permissions.query({ name: 'geolocation' })).state,
    note: await Notification.requestPermission(),
    copy: await navigator.clipboard.writeText('copied').then(() => 'written', (e) => e.message),
  }))
  check('permissions denied, copying allowed', permissions.geo === 'denied' && permissions.note === 'denied' && permissions.copy === 'written', JSON.stringify(permissions))
}

async function checkFilesAndKey({ app, page }) {
  const target = path.join(temp, 'saved.txt')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async (_window, options) => {
      globalThis.suggested = options.defaultPath
      return { canceled: false, filePath }
    }
  }, target)
  const saved = await page.evaluate(() => window.wmiDesktop.saveFile('../../spec.txt', 'the spec'))
  const suggested = await app.evaluate(() => globalThis.suggested)
  check('saveFile writes where the person chose', saved && readFileSync(target, 'utf8') === 'the spec' && path.basename(suggested) === 'spec.txt', suggested)

  const result = await page.evaluate(() => window.wmiDesktop.apiKey.save('sk-ant-e2e-secret').then(() => 'saved', (e) => e.message))
  const file = path.join(data, 'anthropic-key.bin')
  const loaded = await page.evaluate(() => window.wmiDesktop.apiKey.load())
  if (result === 'saved') {
    check('API key stored encrypted', !readFileSync(file).includes('sk-ant') && loaded === 'sk-ant-e2e-secret')
    await page.evaluate(() => window.wmiDesktop.apiKey.save(null))
    check('API key can be removed', !existsSync(file))
  } else {
    check('API key refused without a keyring, nothing written', !existsSync(file) && loaded === null, result)
  }
}

async function checkRefusals(url, token) {
  const post = (headers) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{}' }).then((r) => r.status)
  const noToken = await post({})
  const badOrigin = await post({ authorization: `Bearer ${token}`, origin: 'https://evil.example' })
  check('401 without the token', noToken === 401, String(noToken))
  check('403 for a web origin', badOrigin === 403, String(badOrigin))
}

async function checkTools(url, token, page) {
  const client = await connect(url, token)
  const { tools } = await client.listTools()
  check('tools listed', tools.length > 20 && tools.some((t) => t.name === 'set_body'), `${tools.length} tools`)

  const set = await client.callTool({ name: 'set_body', arguments: { warp: 'panna', weft: 'panna', motif: 'lotus', motifSizeCm: 6, spacingCm: 11 } })
  const log = await page.locator('#log li').allTextContents()
  check('a change reaches the screen under the client’s name', !set.isError && log.includes('e2e-client: set_body (done)'), words(set).slice(0, 60))
  const read = await client.callTool({ name: 'get_design', arguments: {} })
  check('get_design returns the new state', words(read).includes('"motif":"lotus"'))

  const preview = await client.callTool({ name: 'render_preview', arguments: { view: 'flat' } })
  const image = preview.content.find((c) => c.type === 'image')
  check('render_preview returns a picture that fits', !!image && image.data.length < 900_000, image && `${image.mimeType}, ${Math.round(image.data.length / 1024)} kB`)
  if (image) writeFileSync(path.join(out, `preview.${image.mimeType.split('/')[1]}`), Buffer.from(image.data, 'base64'))

  const review = await client.callTool({ name: 'prepare_order', arguments: {} })
  check('prepare_order only opens the review', !review.isError && words(review).includes('sends it themselves'))
  await client.close()
}

async function bridgeClient(stdio) {
  const client = new Client({ name: 'stdio-client', version: '1.0.0' })
  // Without FUSE (containers) an AppImage has to be told to unpack itself first.
  const unpack = process.env.APPIMAGE_EXTRACT_AND_RUN ? { APPIMAGE_EXTRACT_AND_RUN: '1' } : {}
  await client.connect(new StdioClientTransport({ command: stdio.command, args: stdio.args, env: { ...stdio.env, ...unpack } }))
  return client
}

async function secondCopyExits() {
  const child = spawn(executablePath, appArgs, { env, stdio: 'ignore' })
  const code = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      resolve('still running')
    }, 15_000)
    child.on('exit', (status) => {
      clearTimeout(timer)
      resolve(status)
    })
  })
  check('a second copy exits at once', code === 0, String(code))
}

async function main() {
  mkdirSync(out, { recursive: true })
  await buildStandIn(standIn)
  let running = await launch()
  const { page } = running
  const config = path.join(data, 'mcp.json')
  const off = await page.evaluate(() => window.wmiDesktop.mcp.status())
  check('AI control starts off', off.enabled === false && off.url === null && off.token === null && !existsSync(config))

  if (packaged) {
    const title = await page.title()
    check('the installed app serves its own page, not WMI_WEB_DIR', title !== 'Stand-in studio (test page)', title)
  } else {
    await checkLockdown(running)
    await checkEscapes(running)
    await checkFilesAndKey(running)
  }

  const on = await page.evaluate(() => window.wmiDesktop.mcp.setEnabled(true))
  check('AI control turns on, on this computer only', on.enabled && on.url.startsWith('http://127.0.0.1:') && !on.error, on.url)
  // Windows has no owner-only mode bits; there the file is protected by the user's own profile folder.
  if (process.platform !== 'win32') check('mcp.json is private', (statSync(config).mode & 0o777) === 0o600, (statSync(config).mode & 0o777).toString(8))
  await checkRefusals(on.url, on.token)
  // The stand-in's log is what shows a change arriving; an installed app is checked through the bridge below.
  if (!packaged) await checkTools(on.url, on.token, page)
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(out, packaged ? 'packaged.png' : 'studio.png') })

  const bridge = await bridgeClient(on.stdio)
  const viaStdio = await bridge.callTool({ name: 'get_design', arguments: {} })
  check('stdio bridge, started as McpStatus says, reaches the app', !viaStdio.isError && words(viaStdio).includes('"design"'), `${on.stdio.command} ${on.stdio.args.join(' ')}`)
  if (!packaged) await secondCopyExits()

  const rekeyed = await page.evaluate(() => window.wmiDesktop.mcp.newKey())
  check('a new key keeps the address', rekeyed.url === on.url && rekeyed.token !== on.token && !rekeyed.error, rekeyed.error ?? '')
  const oldKey = await fetch(on.url, { method: 'POST', headers: { authorization: `Bearer ${on.token}` }, body: '{}' })
  check('the old key is refused', oldKey.status === 401, String(oldKey.status))
  const newKeyCall = await bridge.callTool({ name: 'get_design', arguments: {} })
  check('the same bridge process picks up the new key', !newKeyCall.isError, words(newKeyCall).slice(0, 60))

  await running.app.close()
  const closed = await bridge.callTool({ name: 'get_design', arguments: {} })
  check('bridge says the app is closed', closed.isError && words(closed).includes('not open'), words(closed))

  running = await launch()
  await running.page.waitForTimeout(1000)
  const resumed = await running.page.evaluate(() => window.wmiDesktop.mcp.status())
  check('AI control comes back with the same address and token', resumed.url === on.url && resumed.token === rekeyed.token)
  const again = await bridge.callTool({ name: 'get_design', arguments: {} })
  check('the same bridge process works after a restart', !again.isError)

  await running.page.evaluate(() => window.wmiDesktop.mcp.setEnabled(false))
  const disabled = await bridge.callTool({ name: 'get_design', arguments: {} })
  check('bridge says AI control is off', disabled.isError && words(disabled).includes('AI control is off'))
  const reachable = await fetch(on.url).then(() => true, () => false)
  check('nothing listens once turned off', !reachable)
  await bridge.close()
  await running.app.close()
  checkOutsideRequests()
}

try {
  await main()
} catch (error) {
  failures += 1
  console.error(error)
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed')
if (!process.env.WMI_E2E_KEEP) rmSync(temp, { recursive: true, force: true })
process.exit(failures ? 1 : 0)
