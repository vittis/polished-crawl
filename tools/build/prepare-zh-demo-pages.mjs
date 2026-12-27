// Run after building the web app: node tools/build/prepare-zh-demo-pages.mjs [engine archive]
import { appendFileSync, copyFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { stageEngine } from '../../engine/package.mjs'

const dist = fileURLToPath(new URL('../../apps/orbrun/dist/', import.meta.url))
const archive = process.argv[2] ?? fileURLToPath(new URL('../../engine/dist/', import.meta.url))
const target = join(dist, 'engine')
// Publish only the current stable/trunk pair. Installed saves keep their local runtime.
stageEngine(archive, target)

for (const name of ['_routes.json', '_worker.js']) {
  copyFileSync(new URL(`./zh-demo/${name}`, import.meta.url), join(dist, name))
}

// Navigations use the network first and fall back to the offline shell. Make
// online refreshes revalidate the entry and SW, not the content-hashed bundles.
const headers = join(dist, '_headers')
const refreshRules = '\n# Standalone zh-demo refresh policy\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/offline\n  Cache-Control: no-cache\n/sw.js\n  Cache-Control: no-cache\n'
if (!readFileSync(headers, 'utf8').includes(refreshRules)) appendFileSync(headers, refreshRules)
