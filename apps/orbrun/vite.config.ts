import { defineConfig } from 'vite'
import { gamedataProxy } from './gamedata-proxy'
import { engineFiles } from './engine-files'
import { menuReplayAssets } from './menu-replay-assets'
import { sitePages } from './site-pages'
import { keepShell } from './shell'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ENGINE_WORKER_POLICY } from './worker/engine-policy'

const headersFile = new URL('./public/_headers', import.meta.url)

export default defineConfig({
  plugins: [gamedataProxy(), engineFiles(), menuReplayAssets(), sitePages(), keepShell()],
  worker: { plugins: () => [{
    name: 'orbrun-version-offline-worker-policy',
    augmentChunkHash(chunk) {
      if (!chunk.fileName.startsWith('offline-worker/')) return
      // CacheStorage retains the CSP alongside the body. A header-only deploy
      // must not reuse an old worker URL or the response cached under it.
      return ENGINE_WORKER_POLICY + readFileSync(headersFile, 'utf8')
    },
  }], rollupOptions: { output: { entryFileNames: asset => asset.name === 'worker' &&
    asset.facadeModuleId?.includes('/packages/offline/') ? 'offline-worker/[name]-[hash].js' : 'assets/[name]-[hash].js' } } },
  server: { port: 5173 },
  preview: { port: 4173 },
  build: {
    target: 'es2022', sourcemap: true,
    rollupOptions: { input: {
      main: fileURLToPath(new URL('./index.html', import.meta.url)),
      connectionCheck: fileURLToPath(new URL('./connection-check.html', import.meta.url)),
    } },
  },
})
