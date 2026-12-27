import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const npm = process.env.npm_execpath
if (!npm) throw new Error('Run through npm run deploy:zh-demo.')
const commands = (args, env) => execFileSync(process.execPath, args, {
  cwd: root,
  stdio: 'inherit',
  env: env ? { ...process.env, ...env } : process.env,
})
const archive = resolve(process.argv[2] ?? process.env.ZH_DEMO_ENGINE_ARCHIVE ?? resolve(root, 'engine/dist'))
for (const channel of ['stable', 'trunk']) {
  if (!existsSync(resolve(archive, channel, 'engine.json'))) throw new Error(`Missing ${channel} engine in ${archive}`)
}
const buildTemp = resolve(root, 'node_modules/.cache/esbuild')
mkdirSync(buildTemp, { recursive: true })

commands([npm, 'run', 'typecheck'])
commands([npm, 'test', '--', ...['describe-popup', 'menu-columns', 'i18n-preview', 'i18n-catalogue', 'site', 'audio-worker', 'audio-pack']
  .map(name => `apps/orbrun/test/${name}.test.ts`)])
commands([npm, 'run', 'build', '-w', 'apps/orbrun'], { TMP: buildTemp, TEMP: buildTemp })
commands(['tools/build/prepare-zh-demo-pages.mjs', archive])
commands([npm, 'exec', '--offline', '--', 'wrangler', 'pages', 'deploy', 'apps/orbrun/dist',
  '--project-name', 'polished-crawl-zh-demo', '--branch', 'zh-demo', '--commit-dirty=true'])

const origin = 'https://polished-crawl-zh-demo.pages.dev'
const page = await fetch(origin, { cache: 'no-store' })
const expected = readFileSync(resolve(root, 'apps/orbrun/dist/index.html'), 'utf8').match(/\/assets\/[^"\s]+\.js/)?.[0]
if (!page.ok || !expected || !(await page.text()).includes(expected) || !page.headers.get('cache-control')?.includes('no-cache')) {
  throw new Error('Upload finished, but the public homepage did not confirm the new bundle and refresh policy.')
}
for (const path of ['/sw.js', '/engine/stable/engine.json', '/engine/trunk/engine.json']) {
  const response = await fetch(origin + path, { cache: 'no-store' })
  if (!response.ok || !Buffer.from(await response.arrayBuffer()).equals(readFileSync(resolve(root, `apps/orbrun/dist${path}`)))) {
    throw new Error(`Published asset mismatch: ${path}`)
  }
}
if ((await fetch(`${origin}/engine/missing-zh-demo-check.wasm`)).status !== 404) throw new Error('Missing engine file did not return 404.')
console.log(`Verified ${origin} serves ${expected} and both engine manifests.`)
