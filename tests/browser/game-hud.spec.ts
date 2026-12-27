import { expect } from '@playwright/test'
import { MouseMode, UiState, type ClientMessage, type ServerMessage } from '../../packages/webtiles/src/protocol'
import { androidUserAgent, openHudSettings, result, smoke, test } from './fixtures'
import type {} from '../../apps/orbrun/testbed/map-lifecycle'

for (const touch of [false, true]) {
  test.describe(touch ? 'narrow touch' : 'narrow mouse', () => {
    test.use({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: touch, deviceScaleFactor: 3 })
    test('readable HUD and repeated map/overview restoration', smoke, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ showCharacterPortrait: true })))
      await page.goto('/testbed/map-lifecycle.html')
      await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(touch)
      expect(await page.evaluate(() => screen.width)).toBe(390)
      const canvas = page.locator('canvas.view')
      const backingScale = () => canvas.evaluate(el => (el as HTMLCanvasElement).width / el.getBoundingClientRect().width)
      const nativeScale = 3
      const dungeonScale = touch ? 2 : nativeScale
      await expect(canvas).toHaveCSS('image-rendering', 'pixelated')
      await expect(page.locator('canvas.portrait')).toHaveCSS('image-rendering', touch ? 'auto' : 'pixelated')
      expect(await backingScale()).toBeCloseTo(dungeonScale)
      const layout = await page.locator('.stats').evaluate(el => {
        const rect = el.getBoundingClientRect()
        return { left: rect.left, right: rect.right, width: rect.width, viewport: innerWidth }
      })
      expect(layout.left).toBeGreaterThanOrEqual(0)
      expect(layout.right).toBeLessThanOrEqual(layout.viewport)
      expect(layout.width).toBeGreaterThan(280)
      const overflow = await page.locator('.stats .line').evaluateAll(lines => lines
        .filter(line => line.textContent?.trim())
        .map(line => ({ text: line.textContent, width: line.clientWidth, content: line.scrollWidth })))
      expect(overflow.length).toBeGreaterThan(3)
      expect(overflow.filter(line => line.content > line.width + 1), 'clipped stats text').toEqual([])
      await page.getByRole('button', { name: 'Open level map', exact: true }).click()
      await expect.poll(async () => (await result(page)).renderer).toBe('Render2d')
      await expect(canvas).toHaveCSS('image-rendering', 'pixelated')
      expect(await backingScale()).toBeCloseTo(nativeScale)
      await expect.poll(async () => (await result(page)).cursor).toMatchObject({ x: 13, y: 7 })
      await page.getByRole('button', { name: 'Change tilt and zoom', exact: true }).click()
      expect((await result(page)).renderer).toBe('Render2d')
      await page.getByRole('button', { name: 'Open overview', exact: true }).click()
      await expect(page.getByText('Dungeon overview', { exact: true })).toBeVisible()
      expect((await result(page)).renderer).toBe('Render2d')
      await page.getByRole('button', { name: 'Close view', exact: true }).click()
      await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
      expect(await result(page)).toMatchObject({ tilt: 65, zoom: 1.2, cursor: null, canvases: 1, appliedDungeonOptions: { tilt: 65, zoom: 1.2 } })
      expect(await backingScale()).toBeCloseTo(dungeonScale)
      await page.setViewportSize({ width: 640, height: 720 })
      await page.getByRole('button', { name: 'Open level map', exact: true }).click()
      await expect.poll(async () => (await result(page)).renderer).toBe('Render2d')
      await page.getByRole('button', { name: 'Close view', exact: true }).click()
      await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
      const state = await result(page)
      expect(state.created - state.destroyed).toBe(1)
      expect(state.canvases).toBe(1)
      await page.getByRole('button', { name: 'Target creature', exact: true }).click()
      await expect.poll(async () => (await result(page)).cursor).toMatchObject({ x: 11, y: 3 })
      await page.locator('canvas.view').press('ArrowRight')
      await expect.poll(async () => JSON.stringify((await result(page)).sent)).toContain('"l"')
    })
  })
}

test('shows a formatted status light as one tooltip target', async ({ page }) => {
  await page.goto('/testbed/map-lifecycle.html')
  // Reserve space for the fixture's delayed JSON output so it cannot resize the HUD during hover.
  await page.addStyleTag({ content: '#result { height: 3em }' })
  await expect(page.locator('.hud .stats')).toBeVisible()
  await page.evaluate(() => window.__orbrunMapLifecycle.receive({
    msg: 'player',
    status: [{ light: '<red>S<lightred>p<yellow>ellstride', use_html: true, col: 15, desc: '<green>Blessing of spellstride' }],
  }))
  const light = page.locator('.stats [data-status-description]')
  await expect(light).toHaveText('Spellstride')
  await expect(light.locator('.fg4')).toHaveText('S')
  await page.evaluate(() => document.fonts.ready)
  await light.locator('.fg4').hover()
  const tip = page.locator('.status-tooltip')
  await expect(tip).toBeVisible()
  await expect(tip.locator('.fg2')).toHaveText('Blessing of spellstride')
  const bounds = await tip.boundingBox()
  await light.locator('.fg14').hover()
  expect(await tip.boundingBox()).toEqual(bounds)
  await page.locator('#settings').hover()
  await expect(tip).toBeHidden()
})

test('aligns the dungeon canvas with device pixels as browser density changes', smoke, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ depthPerspective: false, depthIdleIntensity: 0 })))
  await page.goto('/testbed/map-lifecycle.html')
  await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
  const device = await page.context().newCDPSession(page)
  const canvas = page.locator('canvas.view')
  const check = async (ratio: number) => {
    await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      const dpr = devicePixelRatio
      return {
        dpr,
        // Layout coordinates are quantized by the browser before compositing.
        aligned: [x * dpr - Math.round(x * dpr), y * dpr - Math.round(y * dpr),
          width * dpr - el.width, height * dpr - el.height].every(error => Math.abs(error) < 0.05),
      }
    })).toEqual({ dpr: ratio, aligned: true })
  }
  for (const ratio of [1.25, 0.75, 2]) {
    await device.send('Emulation.setDeviceMetricsOverride', {
      width: Math.round(1280 / ratio), height: Math.round(920 / ratio), deviceScaleFactor: ratio, mobile: false,
    })
    await check(ratio)
    const size = (await page.evaluate(() => window.__orbrunMapLifecycle.snapshot())).tileSize! * ratio
    expect(size).toBeCloseTo(Math.round(size), 6)
  }
  await page.getByRole('button', { name: 'Open level map', exact: true }).click()
  await expect.poll(async () => (await result(page)).renderer).toBe('Render2d')
  await check(2)
})

test.describe('cog menu on a touch tablet', () => {
  const viewport = { width: 848, height: 838 }
  test.use({ viewport, screen: viewport, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('fits the landscape viewport above the menu controls, including settings', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?mobile-hud')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    await expect(page.locator('.game')).toHaveClass(/touch-landscape/)
    await page.getByRole('button', { name: 'Open system menu', exact: true }).tap()

    const stack = page.locator('.overlay-stack')
    const menu = stack.locator(':scope > .popup.command-menu[data-client]')
    const menuControls = page.locator('.hud .touchbar.context-controls')
    const checkBounds = async (safeLeft = 0) => {
      await expect(menu).toBeVisible()
      await expect.poll(async () => {
        const available = (await stack.boundingBox())!
        const box = (await menu.boundingBox())!
        return box.x >= available.x + Math.max(safeLeft, 8) - 1 && box.x + box.width <= available.x + available.width - 7 &&
          box.y >= available.y && box.y + box.height <= available.y + available.height + 1
      }).toBe(true)
    }

    await checkBounds()
    await expect(menuControls.getByRole('button')).toHaveCount(6)
    await expect(menu.getByRole('tab', { name: 'Character' })).toBeInViewport({ ratio: 1 })
    await expect(menu.getByRole('button', { name: /^Skills/ })).toHaveClass(/focused/)
    await menuControls.getByRole('button', { name: 'Next', exact: true }).tap()
    await expect(menu.getByRole('button', { name: /^Character status/ })).toHaveClass(/focused/)
    await menuControls.getByRole('button', { name: 'Previous', exact: true }).tap()
    await expect(menu.getByRole('button', { name: /^Skills/ })).toHaveClass(/focused/)
    const right = menuControls.getByRole('button', { name: 'Right', exact: true })
    const left = menuControls.getByRole('button', { name: 'Left', exact: true })
    await right.tap()
    await expect(menu.getByRole('tab', { name: 'System' })).toHaveAttribute('aria-selected', 'true')
    await menu.getByRole('button', { name: 'Settings', exact: true }).tap()
    await checkBounds()
    await menu.getByRole('button', { name: 'Interface', exact: true }).tap()
    await expect(menu.getByRole('button', { name: 'Layout next', exact: true })).toBeVisible()
    const layout = menu.locator('[data-focus="setting:Layout"]')
    await expect(layout).toHaveClass(/focused/)
    await right.tap()
    await expect(layout.locator('.val')).toHaveText('Phone portrait')
    await left.tap()
    await expect(layout.locator('.val')).toHaveText('Auto')
    await checkBounds()

    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 36, right: 10 } })
    await page.setViewportSize({ width: 690, height: 620 })
    await expect.poll(() => stack.evaluate(el => el.parentElement!.clientWidth)).toBe(690)
    await checkBounds(36)
    const back = menuControls.getByRole('button', { name: 'Back', exact: true })
    await expect(back).toBeInViewport({ ratio: 1 })
    await back.tap()
    await expect(menu.getByRole('button', { name: 'Interface', exact: true })).toBeVisible()
    await back.tap()
    await expect(menu.getByRole('tab', { name: 'System' })).toBeVisible()
    await back.tap()
    await expect(menu).toBeHidden()
    const compass = page.locator('.touchbar.split')
    await expect(compass.getByRole('button', { name: 'Northwest' })).toBeVisible()
    await expect(compass.getByRole('button', { name: 'Fight', exact: true })).toBeVisible()
  })
})

test('Interface layout presets apply live and preserve the Action panel preference', smoke, async ({ page }) => {
  await page.goto('/testbed/map-lifecycle.html?action-panel')
  const game = page.locator('.screen.game')
  const hud = page.locator('.hud')
  const stats = hud.locator('.stats')
  const panel = page.getByTitle('Show the action panel')
  const compass = hud.locator('.touchbar.split').getByRole('button', { name: 'Northwest' })
  const preset = page.locator('[data-focus="setting:Layout"] .val')
  const actionPanel = page.locator('[data-focus="setting:Action panel"] .val')
  const next = page.getByRole('button', { name: 'Layout next', exact: true })
  await expect(panel).toBeVisible()
  await expect(hud).not.toHaveClass(/mobile-dungeon/)
  await openHudSettings(page)
  await expect(preset).toHaveText('Auto')
  const check = async (name: string, landscape: boolean) => {
    await next.click()
    await expect(preset).toHaveText(name)
    await expect(hud).toHaveClass(/mobile-dungeon/)
    if (landscape) await expect(hud).toHaveClass(/mobile-landscape/)
    else await expect(hud).not.toHaveClass(/mobile-landscape/)
    await expect(hud.locator('.touchbar.context-controls').getByRole('button')).toHaveCount(6)
    return stats.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  }
  const phonePortraitFont = await check('Phone portrait', false)
  const phoneLandscapeFont = await check('Phone landscape', true)
  expect(await check('Tablet portrait', false)).toBeGreaterThan(phonePortraitFont)
  expect(await check('Tablet landscape', true)).toBeGreaterThan(phoneLandscapeFont)
  await expect(actionPanel).toHaveText('On')
  await page.getByRole('button', { name: 'Action panel next', exact: true }).click()
  await expect(panel).toBeHidden()
  await page.reload()
  await expect(hud).toHaveClass(/mobile-landscape/)
  await expect(compass).toBeVisible()
  await expect(panel).toBeHidden()
  await page.keyboard.press('ArrowUp')
  await expect(compass).toBeVisible()
  await page.setViewportSize({ width: 390, height: 700 })
  await expect(hud).not.toHaveClass(/mobile-landscape/)
  await expect(compass).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(hud).toHaveClass(/mobile-landscape/)
  await openHudSettings(page)
  await expect(preset).toHaveText('Tablet landscape')
  await expect(actionPanel).toHaveText('Off')
  await next.click()
  await expect(preset).toHaveText('Desktop')
  await expect(hud).not.toHaveClass(/mobile-dungeon/)
  await expect(compass).toBeHidden()
  await page.getByRole('button', { name: 'Action panel next', exact: true }).click()
  await expect(panel).toBeVisible()
  await page.reload()
  const cog = game.getByRole('button', { name: 'Open system menu' })
  await expect(cog).toBeVisible()
  await cog.click()
  await page.getByRole('tab', { name: 'System', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('.settings-groups').getByText('Interface', { exact: true }).click()
  await next.click()
  await expect(preset).toHaveText('Auto')
  await expect(hud).not.toHaveClass(/mobile-dungeon/)
})

async function expectMapAndListAligned(page: import('@playwright/test').Page, compact: boolean, anchor: 'Left' | 'Center' | 'Right' = 'Center', gap = 12) {
  const map = page.locator('.minimap-button')
  const monster = page.locator('.monsters .group').first()
  await expect(map).toBeVisible()
  await expect(monster).toBeVisible()
  await expect.poll(async () => {
    const m = (await map.boundingBox())!
    const row = (await monster.boundingBox())!
    const sidebar = (await page.locator('.sidebar').boundingBox())!
    const columnWidth = compact ? row.x - sidebar.x - gap : sidebar.width
    const fraction = { Left: 0, Center: 0.5, Right: 1 }[anchor]
    const aligned = Math.abs(m.x - sidebar.x - (columnWidth - m.width) * fraction) <= 1
    const separated = compact
      ? Math.abs(m.y - row.y) <= 1 && row.x >= m.x + m.width + gap - 1
      : row.y >= m.y + m.height + gap - 1
    const list = (await page.locator('.monsters').boundingBox())!
    const listAligned = compact || Math.abs(list.x + list.width * fraction - (m.x + m.width * fraction)) <= 1
    return aligned && separated && listAligned
  }).toBe(true)
}

test('desktop minimap shows the explored level, inspects locally and applies saved settings', async ({ page }) => {
  await page.goto('/testbed/map-lifecycle.html?mobile-hud')
  await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
  await expect(page.locator('.minimap-button')).toBeHidden()
  await page.evaluate(() => window.__orbrunMapLifecycle.ready())
  await expect(page.locator('.minimap-button')).toBeVisible()
  await page.goto('/testbed/map-lifecycle.html')
  // Keep the fixture's diagnostics from resizing the dungeon after the first draw.
  await page.addStyleTag({ content: '#result { height: 3em }' })
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
  const button = page.getByRole('button', { name: 'Dungeon minimap, open level map' })
  const map = button.locator('canvas')
  const outline = button.locator('.minimap-window')
  await expect(button).toBeVisible()
  const terrain = await map.evaluate(el => {
    const canvas = el as HTMLCanvasElement
    const { width, height } = canvas
    const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
    for (let i = 0; i < data.length; i += 4) {
      // A terrain cell away from the white player marker and the black background.
      if (data[i] > 0 && data[i] < 255) return { x: ((i / 4) % width + 0.5) / width, y: (Math.floor(i / 4 / width) + 0.5) / height }
    }
    return null
  })
  expect(terrain).not.toBeNull()
  const box = (await map.boundingBox())!
  const before = await outline.getAttribute('style')
  const sent = await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
  await page.mouse.move(box.x + terrain!.x * box.width, box.y + terrain!.y * box.height)
  await page.mouse.down({ button: 'right' })
  await expect.poll(() => outline.getAttribute('style')).not.toBe(before)
  await page.mouse.up({ button: 'right' })
  await expect(outline).toHaveAttribute('style', before!)
  expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual(sent)

  await button.click()
  await expect.poll(async () => (await result(page)).sent).toContainEqual({ msg: 'input', text: 'X' })
  const monsters = page.locator('.monsters .group').first()
  await expect(monsters).toBeVisible()
  const monsterPosition = await monsters.boundingBox()
  await page.locator('#map').click()
  await expect(button).toBeHidden()
  expect(await monsters.boundingBox()).toEqual(monsterPosition)
  await page.locator('#close').click()
  await expect(button).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expectMapAndListAligned(page, true)
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(button).toBeVisible()

  await openHudSettings(page)
  // The raster includes the explored terrain and player. Resizing the panel
  // should preserve every pixel, even when it gets smaller.
  const raster = () => map.evaluate(el => (el as HTMLCanvasElement).toDataURL())
  const originalRaster = await raster()
  const nextSize = page.getByRole('button', { name: 'Minimap size next', exact: true })
  await nextSize.click()
  await expectMapAndListAligned(page, false)
  await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(box.width)
  expect(await raster()).toBe(originalRaster)
  await nextSize.click()
  await expectMapAndListAligned(page, false)
  await expect.poll(async () => (await map.boundingBox())!.width).toBeLessThan(box.width)
  expect(await raster()).toBe(originalRaster)
  const align = page.getByRole('button', { name: 'Minimap alignment next', exact: true })
  await align.click()
  await expectMapAndListAligned(page, false, 'Right')
  const right = await map.boundingBox()
  await nextSize.click()
  await expectMapAndListAligned(page, false, 'Right')
  const resized = await map.boundingBox()
  expect(Math.abs((right!.x + right!.width) - (resized!.x + resized!.width))).toBeLessThanOrEqual(1)
  await align.click()
  await expectMapAndListAligned(page, false, 'Left')
  const savedWidth = (await map.boundingBox())!.width
  const nextOutline = page.getByRole('button', { name: 'Minimap outer outline next', exact: true })
  await expect(button).toHaveCSS('box-shadow', 'none')
  for (const frame of [true, false]) {
    await nextOutline.click()
    await expect.poll(() => button.evaluate(el => getComputedStyle(el).boxShadow !== 'none')).toBe(frame)
    await expect(outline).toBeVisible()
    expect(await raster()).toBe(originalRaster)
  }
  const backing = () => button.evaluate(el => getComputedStyle(el).backgroundColor)
  const initialBacking = await backing()
  await expect(page.locator('[data-focus="setting:Minimap background opacity"] .val')).toHaveText('0%')
  await page.getByRole('button', { name: 'Minimap background opacity next', exact: true }).click()
  await expect.poll(backing).not.toBe(initialBacking)
  const adjustedBacking = await backing()
  expect(await raster()).toBe(originalRaster)

  await page.getByRole('button', { name: 'Minimap next', exact: true }).click()
  await expect(map).toBeHidden()
  await page.reload()
  await expect(page.locator('.stats')).toContainText('Map lifecycle')
  await expect(map).toBeHidden()
  await openHudSettings(page)
  await page.getByRole('button', { name: 'Minimap next', exact: true }).click()
  await expect.poll(async () => (await map.boundingBox())!.width).toBe(savedWidth)
  expect(await backing()).toBe(adjustedBacking)
  await expectMapAndListAligned(page, false, 'Left')
  await expect(button).toHaveCSS('box-shadow', 'none')
  await expect(outline).toBeVisible()
})

test.describe('touch HUD shortcuts', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('stays next to the minimap as the phone rotates', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&quiet-hud')
    const minimap = page.getByRole('button', { name: 'Dungeon minimap, open level map' })
    const tip = page.getByText('Tap for the level map', { exact: true })
    await expect(tip).toBeVisible()
    await expect(page.getByRole('button', { name: 'Open system menu' })).toBeVisible()
    const positions = async () => ({ map: (await minimap.boundingBox())!, caption: (await tip.boundingBox())! })
    await expect.poll(async () => {
      const { map, caption } = await positions()
      const gap = caption.y - (map.y + map.height)
      return gap >= 0 && gap <= 12 && caption.x < map.x + map.width && caption.x + caption.width > map.x
    }).toBe(true)

    await page.setViewportSize({ width: 844, height: 390 })
    await expect.poll(async () => {
      const { map, caption } = await positions()
      const gap = map.x - (caption.x + caption.width)
      return gap >= 0 && gap <= 12 && caption.y < map.y + map.height && caption.y + caption.height > map.y
    }).toBe(true)
  })

  test('opens Innate Abilities from the character pane and learns its tip on confirmation', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&quiet-hud')
    const stats = page.locator('.hud .stats')
    const tip = page.locator('.touch-caption').filter({ hasText: 'Tap for innate abilities' })
    const mapTip = page.getByText('Tap for the level map', { exact: true })
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    await expect(tip).toBeVisible()
    const expectTipCentered = () => expect.poll(async () => {
      const pane = (await stats.boundingBox())!
      const caption = (await tip.boundingBox())!
      const dx = caption.x + caption.width / 2 - (pane.x + pane.width / 2)
      const dy = caption.y + caption.height / 2 - (pane.y + pane.height / 2)
      return Math.max(Math.abs(dx), Math.abs(dy))
    }).toBeLessThanOrEqual(1)
    await expectTipCentered()
    await page.setViewportSize({ width: 740, height: 265 })
    await expectTipCentered()
    const character = stats.getByText(/Mara the Slasher/)
    await character.click()
    expect(await sent()).toEqual([])
    const { x, y, width, height } = (await tip.boundingBox())!
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await expect.poll(sent).toEqual([{ msg: 'input', text: 'A' }])
    await expect(tip).toBeVisible()
    const title = 'Innate Abilities, Weirdness & Mutations'
    await receive({ msg: 'menu', title: { text: title }, items: [{ text: 'You can wield a second weapon.' }] })
    await expect(page.getByText(title, { exact: true })).toBeVisible()
    await receive({ msg: 'close_menu' })
    await expect(mapTip).toBeVisible()
    await expect(tip).toBeHidden()
    await page.reload()
    await expect(mapTip).toBeVisible()
    await expect(tip).toBeHidden()
  })

  test('opens full message history by touch and advances a pending more prompt', smoke, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ swipeToMove: true })))
    await page.goto('/testbed/map-lifecycle.html?preview-touch&quiet-hud')
    const log = page.locator('.hud .messages')
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    const logCenter = async () => {
      const { x, y, width, height } = (await log.boundingBox())!
      return { x: x + width / 2, y: y + height / 2 }
    }
    const tapLog = async () => {
      const { x, y } = await logCenter()
      await page.touchscreen.tap(x, y)
    }
    const historyKey = { msg: 'key', keycode: 16 }
    await expect(log).toBeVisible()
    await receive({ msg: 'msgs', messages: [{ text: 'You enter the dungeon.' }] })
    await expect(log).toContainText('You enter the dungeon.')
    await tapLog()
    await expect.poll(sent).toEqual([historyKey])
    await receive({ msg: 'ui-push', type: 'formatted-scroller', title: 'Message History', text: 'An earlier message.' })
    await expect(page.getByText('An earlier message.', { exact: true })).toBeVisible()
    await receive({ msg: 'ui-pop' })

    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('.hud.mobile-landscape')).toBeVisible()
    const device = await page.context().newCDPSession(page)
    const { x, y } = await logCenter()
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 40, y }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const step = { msg: 'input', text: 'l' }
    expect(await sent()).toEqual([historyKey, step])
    await tapLog()
    await expect.poll(sent).toEqual([historyKey, step, historyKey])
    await receive({ msg: 'msgs', more: true, messages: [{ text: 'The dungeon falls quiet.' }] })
    await receive({ msg: 'input_mode', mode: MouseMode.MORE })
    await expect(log.locator('.more')).toHaveText('--more--')
    await tapLog()
    await expect.poll(sent).toEqual([historyKey, step, historyKey, { msg: 'key', keycode: 32 }])
  })

  test('can disable each touch HUD shortcut independently and still advance more prompts', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&quiet-hud')
    const character = page.locator('.hud .stats').getByText(/Mara the Slasher/)
    const log = page.locator('.hud .messages')
    const tip = page.getByText('Tap for innate abilities', { exact: true })
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    const setting = (name: string, value: 'On' | 'Off') =>
      page.getByRole('button', { name: `${name}: ${value}. Advance value`, exact: true })
    const tapLog = async () => {
      const { x, y, width, height } = (await log.boundingBox())!
      await page.touchscreen.tap(x + width / 2, y + height / 2)
    }
    await expect(tip).toBeVisible()
    await openHudSettings(page)
    await setting('Tap character panel', 'On').click()
    await expect(setting('Tap character panel', 'Off')).toBeVisible()
    await page.reload()
    await expect(character).toBeVisible()
    await expect(tip).toBeHidden()
    await character.tap()
    expect(await sent()).toEqual([])
    await tapLog()
    await expect.poll(sent).toEqual([{ msg: 'key', keycode: 16 }])

    await openHudSettings(page)
    await setting('Tap character panel', 'Off').click()
    await setting('Tap message log', 'On').click()
    await expect(setting('Tap message log', 'Off')).toBeVisible()
    await page.reload()
    await expect(tip).toBeVisible()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('.hud.mobile-landscape')).toBeVisible()
    await tapLog()
    expect(await sent()).toEqual([])
    await character.tap()
    await expect.poll(sent).toEqual([{ msg: 'input', text: 'A' }])

    await receive({ msg: 'msgs', more: true, messages: [{ text: 'The dungeon falls quiet.' }] })
    await receive({ msg: 'input_mode', mode: MouseMode.MORE })
    await expect(log.locator('.more')).toHaveText('--more--')
    await tapLog()
    await expect.poll(sent).toEqual([{ msg: 'input', text: 'A' }, { msg: 'key', keycode: 32 }])
  })

  test('pinches the character panel and message history independently and honors the Interface toggle', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const stats = page.locator('.hud .stats')
    const log = page.locator('.hud .messages')
    const history = page.locator('.popup.type-formatted-scroller > .body')
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    const openHistory = async () => {
      await receive({ msg: 'ui-push', type: 'formatted-scroller', tag: '', title: '', more: '', start_at_end: true, text: 'You hit the rat.\n'.repeat(200) })
      await receive({ msg: 'ui-state', type: 'formatted-scroller', scroll: 2147483647 })
      await expect(history).toBeVisible()
      await expect.poll(() => history.evaluate(el => el.scrollTop)).toBeGreaterThan(1000)
    }
    const font = (panel: typeof stats) => panel.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('orbrun.settings') ?? '{}'))
    const device = await page.context().newCDPSession(page)
    const pinch = async (panel: typeof stats, spread: number, end: 'touchEnd' | 'touchCancel' = 'touchEnd') => {
      const { x, y, width, height } = (await panel.boundingBox())!
      const contacts = (half: number) => [
        { x: x + width / 2 - half, y: y + height / 2, id: 1 },
        { x: x + width / 2 + half, y: y + height / 2, id: 2 },
      ]
      const start = contacts(50)
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start[0]] })
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: start })
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts((50 + spread) / 2) })
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(spread) })
      await device.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
    }
    await expect(stats).toContainText('Mara')
    const statsFont = await font(stats)
    const logFont = await font(log)
    await pinch(stats, 70)
    await expect.poll(() => font(stats)).toBeCloseTo(statsFont * 1.4, 2)
    expect(await font(log)).toBe(logFont)
    expect(await saved()).toEqual({ characterPanelScale: 1.4 })
    await pinch(stats, 40)
    await expect.poll(() => font(stats)).toBeCloseTo(statsFont * 1.12, 2)
    expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual([])

    await openHistory()
    const historyFont = await font(history)
    await pinch(history, 70)
    await expect.poll(() => font(history)).toBeCloseTo(historyFont * 1.4, 2)
    expect(await history.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1)
    await pinch(history, 30, 'touchCancel')
    await expect.poll(() => font(history)).toBeCloseTo(historyFont * 1.4, 2)
    await pinch(history, 40)
    await expect.poll(() => font(history)).toBeCloseTo(historyFont * 1.12, 2)
    expect(await saved()).toEqual({ characterPanelScale: 1.12, messageHistoryTextScale: 1.12 })
    await receive({ msg: 'ui-pop' })
    await expect(history).toBeHidden()

    await openHudSettings(page)
    const toggle = (value: 'On' | 'Off') => page.getByRole('button', {
      name: `Pinch zoom for character and Message History: ${value}. Advance value`, exact: true,
    })
    await toggle('On').click()
    await expect(toggle('Off')).toBeVisible()
    await page.reload()
    await expect(stats).toContainText('Mara')
    await pinch(stats, 35)
    await expect.poll(() => font(stats)).toBeCloseTo(statsFont * 1.12, 2)
    await openHistory()
    await pinch(history, 70)
    await expect.poll(() => font(history)).toBeCloseTo(historyFont * 1.12, 2)
    expect(await saved()).toEqual({ characterPanelScale: 1.12, pinchPanelText: false, messageHistoryTextScale: 1.12 })
  })

  test('keeps resizing the character panel when touch moves cannot cancel browser defaults', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const stats = page.locator('.hud .stats')
    await expect(stats).toContainText('Mara')
    const saved = await stats.evaluate(panel => {
      const contact = (identifier: number, clientX: number) => new Touch({ identifier, target: panel, clientX })
      const first = contact(1, 20)
      const second = contact(2, 120)
      panel.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [first, second] }))
      const moved = [first, contact(2, 160)]
      panel.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: false, touches: moved }))
      panel.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: moved }))
      return JSON.parse(localStorage.getItem('orbrun.settings') ?? '{}')
    })
    expect(saved).toEqual({ characterPanelScale: 1.4 })
  })

  for (const [tag, title, startLine, direction] of [
    ['', '', 2147483647, 1],
    ['dump', 'Character Dump', 0, -1],
  ] as const) {
    test(`keeps one finger drag scrolling ${title || 'Message History'} through both Crawl replies`, smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await expect(page.locator('.touchbar').getByRole('button', { name: 'Gear', exact: true })).toBeVisible()
      await page.evaluate(({ tag, title, startLine }) => {
        const { receive } = window.__orbrunMapLifecycle
        receive({ msg: 'ui-push', type: 'formatted-scroller', tag, title, start_at_end: !!startLine, text: 'A line to read.\n'.repeat(200) })
        receive({ msg: 'ui-state', type: 'formatted-scroller', scroll: startLine })
      }, { tag, title, startLine })
      const body = page.locator('.popup.type-formatted-scroller > .body')
      const readTop = () => body.evaluate(el => el.scrollTop)
      await expect(body).toBeVisible()
      if (startLine) await expect.poll(readTop).toBeGreaterThan(1000)
      const start = await body.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return { x: x + width / 2, y: y + height / 2 }
      })
      const initialTop = await readTop()
      const reports = () => page.evaluate(() => (window.__orbrunMapLifecycle.snapshot().sent as ClientMessage[])
        .filter(m => m.msg === 'formatted_scroller_scroll'))
      const initialReports = (await reports()).length
      const device = await page.context().newCDPSession(page)
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      try {
        const drag = (offset: number) => device.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ ...start, y: start.y + direction * offset }],
        })
        await drag(24)
        await drag(64)
        await expect.poll(async () => (initialTop - await readTop()) * direction).toBeGreaterThan(20)
        await expect.poll(async () => (await reports()).length).toBeGreaterThan(initialReports)
        const firstTop = await readTop()
        const scroll = (await reports()).at(-1)!.scroll
        await page.evaluate(scroll => {
          const { receive } = window.__orbrunMapLifecycle
          // Crawl's formatted scroller sends its own echo followed by its base scroller's notice.
          receive({ msg: 'ui-state', type: 'formatted-scroller', scroll, from_webtiles: true })
          receive({ msg: 'ui-scroller-scroll', scroll, from_webtiles: false })
        }, scroll)
        // Let the client process both replies before moving the same finger again.
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
        await drag(100)
        await drag(160)
        await expect.poll(async () => (firstTop - await readTop()) * direction).toBeGreaterThan(50)
      } finally {
        await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
    })
  }
})

for (const [orientation, width, height] of [['portrait', 390, 844], ['landscape', 844, 390]] as const) {
  test.describe(`phone minimap in ${orientation}`, () => {
    test.use({ viewport: { width, height }, screen: { width, height }, hasTouch: true, isMobile: true })

    test('keeps the character, monsters, log and compass in place on the level map', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.evaluate(() => document.fonts.ready)
      const hud = page.locator('.hud')
      const panes = [hud.locator('.stats'), hud.locator('.monsters .group').first(), hud.locator('.messages'),
        hud.locator('.touchbar.split').getByRole('button', { name: 'Northwest', exact: true })]
      for (const pane of panes) await expect(pane).toBeVisible()
      const positions = () => Promise.all(panes.map(async pane => {
        const box = await pane.boundingBox()
        return box && [box.x, box.y, box.width, box.height].map(Math.round)
      }))
      const dungeon = await positions()
      await hud.getByRole('button', { name: 'Dungeon minimap, open level map' }).tap()
      const showMap = (state: number) => page.evaluate(state => window.__orbrunMapLifecycle.receive({ msg: 'ui_state', state }), state)
      await showMap(UiState.VIEW_MAP)
      await expect(hud.getByRole('button', { name: 'Forget map', exact: true })).toBeVisible()
      expect(await positions()).toEqual(dungeon)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'options', options: { tile_level_map_hide_messages: true },
      }))
      await expect(hud.locator('.messages')).toBeHidden()
      expect(await positions()).toEqual([dungeon[0], dungeon[1], null, dungeon[3]])
      await showMap(UiState.NORMAL)
      await expect.poll(positions).toEqual(dungeon)
    })

    test('uses the orientation’s default placement and opens the map by touch', async ({ page }) => {
      const landscape = orientation === 'landscape'
      const insets = landscape ? { left: 36, top: 0, right: 10, bottom: 16 } : { left: 0, top: 12, right: 0, bottom: 24 }
      const device = await page.context().newCDPSession(page)
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets })
      await page.goto('/testbed/map-lifecycle.html?mobile-hud')
      const map = page.getByRole('button', { name: 'Dungeon minimap, open level map' })
      const mapButton = page.locator('.touchbar.split').getByRole('button', { name: 'Map', exact: true })
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      const showMap = (state: number) => page.evaluate(state => window.__orbrunMapLifecycle.receive({ msg: 'ui_state', state }), state)
      const openMap = async (opener: typeof map) => {
        const before = await sent()
        await opener.tap()
        await expect.poll(sent).toEqual([...before, { msg: 'input', text: 'X' }])
        await showMap(UiState.VIEW_MAP)
        await expect.poll(async () => (await result(page)).renderer).toBe('Render2d')
        await expect(map).toBeHidden()
        await expect(mapButton).toBeHidden()
        return page.locator('.touchbar.split').getByRole('button', { name: 'Find…', exact: true })
      }
      const load = async () => {
        const loading = page.getByText('Loading game data…', { exact: true })
        await expect(loading).toBeVisible()
        await page.evaluate(() => window.__orbrunMapLifecycle.ready())
        await expect(loading).toBeHidden()
      }
      const checkPlacement = async () => {
        await expectMapAndListAligned(page, landscape, landscape ? 'Center' : 'Left', landscape ? 12 : 4)
        if (landscape) {
          const box = (await map.boundingBox())!
          const stats = (await page.locator('.hud .stats').boundingBox())!
          const controls = (await page.locator('.touchbar.split').boundingBox())!
          expect(box.y).toBeGreaterThanOrEqual(stats.y + stats.height)
          expect(controls.y).toBeGreaterThan(box.y + box.height)
        } else {
          const box = (await map.boundingBox())!
          const panel = (await page.locator('.action-panel:not(.minimized)').boundingBox())!
          expect(box.x).toBe(insets.left + 8)
          expect(box.y).toBeGreaterThan(panel.y + panel.height)
          const portrait = (await page.locator('.monsters .group canvas.picture').first().boundingBox())!
          expect(portrait.height).toBeLessThan(32)
        }
      }
      await load()
      await checkPlacement()
      for (const size of ['Small', 'Large']) {
        await page.evaluate(minimapSize => localStorage.setItem('orbrun.settings', JSON.stringify({ minimapSize })), size)
        await page.reload()
        await load()
        await checkPlacement()
      }
      if (landscape) {
        await page.setViewportSize({ width: 740, height: 265 })
        await expect.poll(async () => (await page.locator('canvas.view').boundingBox())!.height).toBe(265)
        await checkPlacement()
      }
      await expect(await openMap(map)).toBeVisible()
      await showMap(UiState.NORMAL)
      await checkPlacement()

      if (!landscape) {
        await page.setViewportSize({ width: 320, height: 560 })
        await expect.poll(() => page.locator('canvas.view').boundingBox().then(box => box?.width)).toBe(320)
        await checkPlacement()
        await openHudSettings(page)
        await page.getByRole('button', { name: 'Minimap next', exact: true }).tap()
        await expect(map).toBeHidden()
        await page.reload()
        await load()
        await expect(map).toBeHidden()
        const list = page.locator('.monsters')
        await expect(list.getByText('goblin', { exact: true })).toBeVisible()
        expect((await list.boundingBox())!.x).toBe(insets.left + 8)
      }
      const find = await openMap(mapButton)
      await find.tap()
      await expect(page.getByRole('button', { name: 'Items on this level', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Search items…', exact: true })).toBeVisible()
    })
  })
}

for (const narrow of [false, true]) {
  test.describe(narrow ? 'narrow HUD' : 'desktop HUD', () => {
    test.use(narrow ? { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true } : {})

    test('HUD portrait and nearby monsters respect their independent settings', async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html')
      const stats = page.locator('.hud .stats')
      const portrait = stats.locator('canvas.portrait')
      const monsters = page.locator('.hud .monsters')
      await expect(stats.getByText('Map lifecycle', { exact: true })).toBeVisible()
      await expect(page.locator('.system-menu-button')).toBeVisible({ visible: narrow })
      await expect(portrait).toBeHidden()
      await expect(monsters.getByText('goblin')).toBeVisible()
      await expect(page.locator('.minimap-button')).toBeVisible()

      await openHudSettings(page)
      const portraitValue = page.locator('[data-focus="setting:Character portrait"] .val')
      const monstersValue = page.locator('[data-focus="setting:Nearby monsters"] .val')
      await expect(portraitValue).toHaveText('Off')
      await expect(monstersValue).toHaveText('On')
      await page.getByRole('button', { name: 'Nearby monsters previous' }).click()
      await expect(monstersValue).toHaveText('Off')
      await page.getByRole('button', { name: 'Character portrait next' }).click()
      await expect(portrait).toBeVisible()
      await expect(monsters).toBeHidden()
      await page.getByRole('button', { name: 'Nearby monsters previous' }).click()
      await expect(monstersValue).toHaveText('On')
      await expect(monsters.getByText('goblin')).toBeVisible()
      await page.getByRole('button', { name: 'Character portrait next' }).click()
      await expect(portrait).toBeHidden()
      await expect(monsters.getByText('goblin')).toBeVisible()

      await page.reload()
      await expect(stats.getByText('Map lifecycle', { exact: true })).toBeVisible()
      await expect(portrait).toBeHidden()
      await expect(monsters.getByText('goblin')).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      })
      const statsBounds = (await stats.boundingBox())!
      const listBounds = (await monsters.boundingBox())!
      if (narrow) expect(listBounds.y + listBounds.height).toBeLessThan(statsBounds.y)
      else expect(listBounds.y).toBeGreaterThanOrEqual(statsBounds.y + statsBounds.height)
    })
  })
}

for (const [layout, width, height, hasTouch] of [
  ['desktop', 1280, 720, false],
  ['narrow desktop', 390, 844, false],
  ['upright phone', 390, 844, true],
] as const) {
  test.describe(layout, () => {
    test.use({ viewport: { width, height }, screen: { width, height }, hasTouch })

    test('character panel scale resizes the text and portrait in place and persists', async ({ page }) => {
      await page.addInitScript(() => {
        if (!localStorage.getItem('orbrun.settings')) {
          localStorage.setItem('orbrun.settings', JSON.stringify({ showCharacterPortrait: true, showNearbyMonsters: true }))
        }
      })
      await page.goto('/testbed/map-lifecycle.html')
      const stats = page.locator('.hud .stats')
      const portrait = stats.locator('canvas.portrait')
      const messages = page.locator('.hud .messages')
      const title = stats.getByText('Map lifecycle', { exact: true })
      await expect(title).toBeVisible()
      await expect(portrait).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const measure = () => stats.evaluate(el => {
        const box = el.getBoundingClientRect()
        return {
          width: box.width, left: box.left, right: box.right,
          font: parseFloat(getComputedStyle(el).fontSize),
          row: el.querySelector('.line')!.getBoundingClientRect().height,
          portrait: el.querySelector('canvas')!.getBoundingClientRect().width,
        }
      })
      const before = await measure()
      const messageFont = await messages.evaluate(el => getComputedStyle(el).fontSize)
      await openHudSettings(page)
      const value = page.locator('[data-focus="setting:Character panel scale"] .val')
      await expect(value).toHaveText('100%')
      if (hasTouch) {
        const slider = page.getByRole('slider', { name: 'Character panel scale', exact: true })
        await slider.scrollIntoViewIfNeeded()
        const { x, y, width, height } = (await slider.boundingBox())!
        const centerY = y + height / 2
        const device = await page.context().newCDPSession(page)
        await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width - 6, y: centerY }] })
        try {
          await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 6 + (width - 12) * 2 / 9, y: centerY }] })
          await expect.poll(async () => (await measure()).font / before.font).toBeCloseTo(0.8, 2)
        } finally { await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
      } else {
        const previous = page.getByRole('button', { name: 'Character panel scale previous', exact: true })
        await previous.click()
        await previous.click()
      }
      await expect(value).toHaveText('80%')
      await expect.poll(async () => (await measure()).font / before.font).toBeCloseTo(0.8, 2)
      await page.reload()
      await expect(title).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const after = await measure()
      const anchor = hasTouch ? 'left' : 'right'
      expect(after[anchor]).toBeCloseTo(before[anchor], 0)
      expect(after.width / before.width).toBeCloseTo(hasTouch ? 1 : 0.8, 2)
      for (const dimension of ['font', 'row', 'portrait'] as const) {
        expect(after[dimension] / before[dimension], dimension).toBeCloseTo(0.8, 2)
      }
      await expect(messages).toHaveCSS('font-size', messageFont)
      const monsters = page.locator('.hud .monsters')
      await expect(monsters.getByText('goblin')).toBeVisible()
      const panel = (await stats.boundingBox())!
      const list = (await monsters.boundingBox())!
      if (hasTouch) expect(list.y + list.height).toBeLessThan(panel.y)
      else expect(list.y).toBeGreaterThanOrEqual(panel.y + panel.height)
    })
  })
}
