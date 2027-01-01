/** Builds the stand-in page the same way the real studio is built: vite, relative asset paths. */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

export const buildStandIn = (outDir) =>
  build({
    root,
    base: './',
    configFile: false,
    logLevel: 'warn',
    build: { outDir, emptyOutDir: true, rollupOptions: { input: path.join(root, 'studio.html') } },
  })
