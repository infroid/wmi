/** Bundles the desktop app into desktop-dist/. Each file is self-contained: no node_modules at run time. */
import { readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { loadEnv } from 'vite'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))

/** The one extra host the app may reach: where the studio sends orders, if this build has such a service. */
function orderOrigin() {
  const endpoint = loadEnv('production', root, 'VITE_').VITE_ORDER_ENDPOINT
  return endpoint?.startsWith('https://') ? new URL(endpoint).origin : ''
}

export function bundle(outdir, names = ['main', 'preload', 'mcp-stdio']) {
  return build({
    entryPoints: names.map((name) => path.join(root, 'desktop', `${name}.ts`)),
    outdir,
    outExtension: { '.js': '.cjs' },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
    define: { APP_VERSION: JSON.stringify(version), ORDER_ORIGIN: JSON.stringify(orderOrigin()) },
    logLevel: 'warning',
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outdir = path.join(root, 'desktop-dist')
  rmSync(outdir, { recursive: true, force: true })
  await bundle(outdir)
}
