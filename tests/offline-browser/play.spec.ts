import { createServer, request } from 'node:http'
import { readFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { expect, test as base, type Page } from '@playwright/test'

// Cut the origin at the socket. This also blocks worker requests in browsers whose
// automation offline switch bypasses service workers on the first navigation.
const test = base.extend<{ origin: { url: string; disconnect(): void } }>({
  origin: async ({ baseURL }, use) => {
    let connected = true
    const server = createServer((req, res) => {
      if (!connected) { req.socket.destroy(); return }
      if (req.url === '/sw.js?interrupted-update') {
        const html = readFileSync(new URL('../../apps/orbrun/dist/index.html', import.meta.url), 'utf8')
        const previousEntry = html.match(/<script type="module"[^>]*src="([^"]+)"/)?.[1]
        if (!previousEntry) { res.writeHead(500).end('Missing app entry'); return }
        const script = readFileSync(new URL('../../apps/orbrun/dist/sw.js', import.meta.url), 'utf8')
        const next = script.replace(/^const SHELL = (.+)$/m, (_, json: string) => {
          const shell = JSON.parse(json)
          const nextEntry = '/assets/interrupted-update.js'
          shell.files = shell.files.map((file: string) => file === previousEntry ? nextEntry : file)
          delete shell.sums[previousEntry]
          shell.sums[nextEntry] = 'missing'
          shell.version += '-interrupted'
          return 'const SHELL = ' + JSON.stringify(shell)
        })
        res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(next)
        return
      }
      if (req.url === '/assets/interrupted-update.js') { res.writeHead(404).end(); return }
      const upstream = request(new URL(req.url!, baseURL), { headers: req.headers }, reply => {
        res.writeHead(reply.statusCode!, reply.headers)
        reply.pipe(res)
      })
      upstream.on('error', () => res.destroy())
      req.pipe(upstream)
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    try {
      await use({ url: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
        disconnect() { connected = false; server.closeAllConnections() } })
    } finally {
      server.closeAllConnections()
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  },
})

// Read the real worker's public WebTiles output to compare the engine state across two independent boots.
interface Player { turn?: number; name?: string; pos?: { x: number; y: number } }
declare global { interface Window { observedPlayer: Player; receivedMap: boolean; terrain: Record<string, number>; offlineEvents: string[]; stallOfflineWorker?: boolean } }

async function finishCreation(page: Page) {
  await expect(page.locator('.popup.type-newgame-choice').first()).toBeVisible({ timeout: 20000 })
  await expect(async () => {
    if (await page.locator('.popup.type-newgame-choice').first().isVisible()) await page.keyboard.press('a')
    expect(await page.evaluate(() => window.receivedMap)).toBe(true)
  }).toPass({ timeout: 20000 })
}

async function saveAndExit(page: Page, url: string) {
  await expect(page.locator('.loading')).toBeHidden()
  await page.keyboard.press('Shift+S')
  const prompt = page.locator('.overlay-stack > .prompt-card')
  await expect(prompt.getByText('Save game and exit?', { exact: true })).toBeVisible()
  await page.keyboard.press('y')
  await expect(page.getByRole('navigation', { name: 'Play Offline', exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page).toHaveURL(url + '/offline')
}

// Crawl rebases WebTiles coordinates when a process starts. Compare the surveyed
// terrain relative to the character to locate it across that change of origin.
function positionSnapshot(page: Page) {
  return page.evaluate(() => {
    const { name, turn, pos } = window.observedPlayer
    const area: (number | null)[] = []
    if (pos) {
      for (let y = -3; y <= 3; y++) {
        for (let x = -3; x <= 3; x++) area.push(window.terrain[[pos.x + x, pos.y + y].join(',')] ?? null)
      }
    }
    return { name, turn, area }
  })
}

test('Chinese mobile offline startup paints the first dungeon and HUD at 150% UI scale', async ({ page, context, origin }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || process.env.OFFLINE_TEST_NARROW !== '1', 'Requires narrow touch Chromium')
  await context.routeWebSocket(/^wss:/, ws => ws.send(JSON.stringify({ msg: 'lobby_complete' })))
  await context.route(/^https:\/\//, route => route.abort())
  await context.addInitScript(() => {
    localStorage.setItem('orbrun.settings', JSON.stringify({ uiScale: 1.5, textSize: 'large' }))
  })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.stack ?? error.message))
  const diagnostic = () => page.evaluate(() => localStorage.getItem('orbrun:offline-diagnostic:v1'))
  await page.goto(origin.url + '/offline')
  const install = page.locator('[data-focus="install:stable"]')
  await expect(install).toContainText('MiB', { timeout: 20000 })
  await install.tap()
  const game = page.locator('[data-focus^="play:offline-"]').first()
  await expect(game).toBeVisible({ timeout: 60000 })
  origin.disconnect()
  await game.tap()
  await expect(page.locator('.popup.type-newgame-choice').first()).toBeVisible({ timeout: 20000 })
  const stats = page.locator('.hud .stats')
  await expect(async () => {
    if (!(await stats.isVisible())) await page.keyboard.press('a')
    await expect(stats).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 20000 })
  await expect.poll(diagnostic).toMatch(/贴图就绪[\s\S]*首张地图绘制返回/)
  expect(await diagnostic()).toContain('引擎等待输入')
  const canvas = page.locator('canvas.view')
  await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => {
    const ctx = node.getContext('2d')
    if (!ctx || !node.width || !node.height) return 0
    const pixels = ctx.getImageData(0, 0, node.width, node.height).data
    // Background alone cannot produce this many distinct nonblack colours.
    const colours = new Set<number>()
    for (let i = 0; i < pixels.length && colours.size < 32; i += 4) {
      const colour = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]
      if (colour && pixels[i + 3]) colours.add(colour)
    }
    return colours.size
  })).toBe(32)
  await expect(page.locator('.hud .messages')).toBeVisible()
  await expect(page.locator('.hud .minimap-button')).toBeVisible()
  // The list can have no rows if there are no visible monsters at spawn.
  await expect(page.locator('.hud .monsters')).not.toHaveAttribute('hidden')
  expect(errors).toEqual([])
})

test('install, save, edit the local rc and resume without a connection', async ({ context, page, origin }, testInfo) => {
  await context.routeWebSocket(/^wss:/, ws => ws.send(JSON.stringify({ msg: 'lobby_complete' })))
  await context.route(/^https:\/\//, route => route.abort())
  await context.addInitScript(() => {
    // This spec uses English accessible names; the demo defaults to Chinese.
    if (!localStorage.getItem('polished-crawl:language')) localStorage.setItem('polished-crawl:language', 'en')
    window.observedPlayer = {}
    window.receivedMap = false
    window.offlineEvents = []
    window.addEventListener('polished-crawl:analytics', event => window.offlineEvents.push((event as CustomEvent<string>).detail))
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        if (!String(url).includes('/offline-worker/')) return
        if (window.stallOfflineWorker) {
          // Simulate an engine that never replies, with the real shell and save lease.
          this.postMessage = () => {}
          return
        }
        window.observedPlayer = {}
        window.receivedMap = false
        window.terrain = {}
        this.addEventListener('message', ({ data }) => {
          if (data.type !== 'output') return
          for (const line of data.text.trim().split('\n')) {
            if (!line.startsWith('{')) continue
            const msg = JSON.parse(line)
            if (msg.msg === 'map' && msg.cells?.length) {
              window.receivedMap = true
              if (msg.clear) window.terrain = {}
              let x = 0, y = 0
              for (const cell of msg.cells) {
                x = cell.x ?? x + 1
                y = cell.y ?? y
                if (typeof cell.f === 'number') window.terrain[[x, y].join(',')] = cell.f
              }
            }
            if (msg.msg === 'player') Object.assign(window.observedPlayer, msg)
          }
        })
      }
    }
  })
  const engineRequests: string[] = []
  context.on('request', req => { if (req.url().includes('/engine/')) engineRequests.push(req.url()) })
  const compatibility = process.env.OFFLINE_TEST_ASYNCIFY === '1'
  if (compatibility) await page.evaluate(() => sessionStorage.setItem('orbrun:offline-runtime', 'asyncify'))
  await page.goto(origin.url)
  await expect(page.getByRole('button', { name: 'Play Offline' })).toBeVisible()
  expect(engineRequests).toEqual([])
  await page.getByRole('button', { name: 'Play Offline' }).click()
  if (process.env.OFFLINE_TEST_NARROW === '1') {
    const replay = page.locator('.menu-backdrop canvas')
    await expect(replay).toBeHidden()
    await expect(replay).toHaveJSProperty('width', 0)
    await expect(page.locator('.menu-replay-status')).toBeHidden()
    await expect(page.locator('.menu-replay-status [role=status]')).toBeEmpty()
  }
  // Fixed generation through the RC editor and Crawl’s normal setting.
  await page.getByRole('button', { name: 'Edit rc', exact: true }).click()
  const rc = page.getByRole('textbox', { name: 'rc file' })
  await expect(rc).toBeEditable()
  await rc.fill('game_seed = 1')
  await page.locator('[data-focus="rc:save"]').click()
  await expect(page.getByText('Saved. It counts from the next game you start or continue.')).toBeVisible()
  await page.locator('[data-focus="back"]').click()
  const channel = ['chromium', 'firefox'].includes(testInfo.project.name) ? 'Trunk' : 'Stable'
  const install = page.locator('[data-focus="install:' + channel.toLowerCase() + '"]')
  await expect(install).toContainText('MiB', { timeout: 20000 })
  await install.click()
  await expect(page.getByText(new RegExp(channel + ' · Ready offline'))).toBeVisible({ timeout: 60000 })
  await page.screenshot({ path: testInfo.outputPath('offline-ready.png') })
  const game = page.locator('[data-focus^="play:offline-"]').first()
  const editInstalledRc = page.getByRole('button', { name: /^Edit rc for / })
  const exportSave = page.locator(`[data-focus="export-save:${channel.toLowerCase()}"]`)
  const quota = page.locator('.save-transfer-quota')
  if (testInfo.project.name === 'chromium') {
    await exportSave.click()
    await expect(page.getByText('Export unavailable: no saved character exists for this game version.')).toBeVisible()
    await expect(quota).toContainText('3 / 3 remaining')
  }
  await editInstalledRc.click()
  await expect(rc).toHaveValue('game_seed = 1')
  await page.screenshot({ path: testInfo.outputPath('offline-rc.png') })
  await page.locator('[data-focus="back"]').click()
  await expect(editInstalledRc).toBeFocused()
  await game.click()
  await finishCreation(page)
  await expect.poll(() => page.evaluate(() => window.offlineEvents)).toEqual([
    'offline_clicked', 'offline_install_clicked', 'offline_install_succeeded', 'offline_play_clicked', 'offline_game_started',
  ])
  if (testInfo.project.name === 'chromium') {
    if (process.env.OFFLINE_TEST_NARROW === '1') {
      const canvas = page.locator('canvas.view')
      await expect(canvas).toBeVisible()
      const ratio = () => canvas.evaluate(el => (el as HTMLCanvasElement).width / el.getBoundingClientRect().width)
      await expect.poll(ratio).toBeGreaterThan(1.9)
    }
    const competing = await context.newPage()
    await competing.setViewportSize({ width: 390, height: 844 })
    await competing.goto(page.url())
    const error = competing.getByText('This character is already open in another tab.')
    await expect(error).toBeVisible()
    expect(await error.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await competing.screenshot({ path: testInfo.outputPath('offline-start-error.png') })
    await competing.close()
  }
  const initial = await page.evaluate(() => window.observedPlayer.pos!)
  // Try adjacent cells until Crawl confirms movement through a walkable one.
  let moved = false
  for (const key of ['h', 'j', 'k', 'l', 'y', 'u', 'b', 'n']) {
    await page.keyboard.press(key)
    moved = await page.waitForFunction(start => {
      const pos = window.observedPlayer.pos
      return !!pos && (pos.x !== start.x || pos.y !== start.y)
    }, initial, { timeout: 750 }).then(() => true, () => false)
    if (moved) break
  }
  expect(moved).toBe(true)
  const saved = await positionSnapshot(page)
  expect(saved.turn).toBeGreaterThan(0)
  expect(new Set(saved.area).size).toBeGreaterThan(1)
  await saveAndExit(page, origin.url)
  if (testInfo.project.name === 'chromium') {
    const [download] = await Promise.all([page.waitForEvent('download'), exportSave.click()])
    expect(download.suggestedFilename()).toMatch(/\.orbrun-save\.json$/)
    await expect(quota).toContainText('2 / 3 remaining')
    const importSave = page.locator('[data-focus="import-save"]')
    page.once('dialog', dialog => dialog.accept())
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), importSave.click()])
    await chooser.setFiles(await download.path())
    await expect(quota).toContainText('1 / 3 remaining')
    await Promise.all([page.waitForEvent('download'), exportSave.click()])
    await expect(quota).toHaveClass(/locked/)
    await expect(exportSave).toBeDisabled()
    await expect(importSave).toBeDisabled()
  }
  await editInstalledRc.click()
  await expect(rc).toHaveValue('game_seed = 1')
  if (testInfo.project.name === 'chromium') {
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js?interrupted-update')
    })
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain('?interrupted-update')
  }
  origin.disconnect()
  const updatedRc = 'game_seed = 1\nshow_more = false'
  await rc.fill(updatedRc)
  await page.locator('[data-focus="rc:save"]').click()
  await expect(page.getByText('Saved. It counts from the next game you start or continue.')).toBeVisible()
  await page.locator('[data-focus="back"]').click()
  if (testInfo.project.name === 'chromium') {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: testInfo.outputPath('offline-after-update.png') })
    await game.click()
    await expect(page.locator('canvas.view')).toBeVisible()
    await expect.poll(() => positionSnapshot(page)).toEqual(saved)
    await saveAndExit(page, origin.url)
    await expect(page.getByText(new RegExp(channel + ' · Ready offline'))).toBeVisible()
    await expect(page.getByText('Installation needs repair')).toHaveCount(0)
  }
  await page.close()
  const reopened = await context.newPage()
  await reopened.goto(origin.url)
  const offline = reopened.getByRole('button', { name: 'Play Offline' })
  await expect(offline).toContainText(/Continue DCSS (?:trunk|\d+\.\d+) · XL1 [A-Za-z]{4}/)
  await offline.click()
  await expect(reopened.getByText(new RegExp(channel + ' · Ready offline'))).toBeVisible()
  if (process.env.OFFLINE_TEST_NARROW === '1') {
    await reopened.evaluate(() => {
      const key = 'orbrun.settings'
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), offlineLowMemory: true }))
    })
    await reopened.reload()
  }
  await reopened.locator('[data-focus^="play:offline-"]').first().click()
  await expect.poll(() => positionSnapshot(reopened)).toEqual(saved)
  await reopened.keyboard.press('.')
  await expect.poll(() => reopened.evaluate(() => window.observedPlayer.turn!)).toBeGreaterThan(saved.turn!)
  const dungeon = await reopened.locator('canvas.view').elementHandle()
  await reopened.keyboard.press('Shift+X')
  await expect.poll(() => dungeon!.evaluate(canvas => canvas.isConnected)).toBe(false)
  if (process.env.OFFLINE_TEST_NARROW === '1') {
    const map = reopened.locator('canvas.view')
    await expect(map).toBeVisible()
    await expect.poll(() => map.evaluate(el => (el as HTMLCanvasElement).width / el.getBoundingClientRect().width)).toBeLessThan(1.51)
    await expect.poll(() => map.evaluate(canvas => {
      const view = canvas as HTMLCanvasElement
      return view.width * view.height
    })).toBeLessThanOrEqual(1_003_000)
  }
  await reopened.keyboard.press('Escape')
  await saveAndExit(reopened, origin.url)
  if (testInfo.project.name === 'chromium') {
    await reopened.clock.install()
    await reopened.evaluate(() => { window.stallOfflineWorker = true })
    const continueGame = reopened.locator('[data-focus^="play:offline-"]').first()
    await continueGame.click()
    await expect(reopened.getByText('Waiting for the dungeon…')).toBeVisible()
    await reopened.clock.fastForward(30_000)
    await expect(reopened.getByText('Offline startup is taking longer than expected.')).toBeVisible()
    await reopened.clock.fastForward(90_000)
    await reopened.clock.fastForward(3000)
    await expect(reopened.getByText('The offline engine did not finish starting. Try continuing again.')).toBeVisible()
    await reopened.locator('[data-focus="exit:close"]').click()
    await expect(reopened).toHaveURL(origin.url + '/offline')
    await reopened.evaluate(() => { window.stallOfflineWorker = false })
    await continueGame.click()
    await expect.poll(() => reopened.evaluate(() => window.observedPlayer.turn!)).toBeGreaterThan(saved.turn!)
    await saveAndExit(reopened, origin.url)
  }
  await reopened.getByRole('button', { name: /^Edit rc for / }).click()
  await expect(reopened.getByRole('textbox', { name: 'rc file' })).toHaveValue(updatedRc)
  if (testInfo.project.name === 'chromium' && process.env.OFFLINE_TEST_NARROW === '1') {
    // Resume the same Trunk save with the Chinese dictionary and HUD enabled.
    // This runs against the installed engine and a disconnected origin.
    const before = await positionSnapshot(reopened)
    await reopened.evaluate(() => localStorage.setItem('polished-crawl:language', 'zh'))
    await reopened.goto(origin.url)
    await expect(reopened.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await reopened.getByRole('button', { name: /离线游玩/ }).click()
    const report = reopened.locator('.offline-report')
    const toggle = report.locator('summary')
    await expect(toggle).toHaveText('最近离线启动记录')
    await expect(report.locator('pre')).toBeHidden()
    await toggle.click()
    await expect(report.locator('pre')).toBeVisible()
    await expect(report.locator('pre')).toContainText('开始离线游戏')
    await toggle.press('Enter')
    await expect(report.locator('pre')).toBeHidden()
    await expect(reopened.locator('[data-focus^="play:offline-"]').first()).toContainText('1 级')
    await reopened.locator('[data-focus^="play:offline-"]').first().click()
    await expect(reopened.locator('canvas.view')).toBeVisible()
    await expect(reopened.locator('.loading')).toBeHidden()
    await expect.poll(() => positionSnapshot(reopened)).toEqual(before)
    // Stay on the rendered dungeon without input, as in the crash report.
    await reopened.waitForTimeout(15_000)
    await expect.poll(() => positionSnapshot(reopened)).toEqual(before)
    await reopened.keyboard.press('.')
    await expect.poll(() => reopened.evaluate(() => window.observedPlayer.turn!)).toBeGreaterThan(before.turn!)
  }
  const wasm = engineRequests.find(url => url.endsWith('/crawl.wasm'))
  expect(wasm).toBeDefined()
  if (compatibility || testInfo.project.name === 'firefox-asyncify') expect(wasm).toContain('/asyncify/')
  await testInfo.attach('runtime', { body: wasm!.includes('/asyncify/') ? 'Asyncify' : 'JSPI' })
})
