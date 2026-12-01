import { expect, type Locator, type Page } from '@playwright/test'
import { MouseMode } from '../../packages/webtiles/src/protocol'
import { MSGCH } from '../../packages/webtiles/src/state'
import { androidUserAgent, openTouchHudSettings, smoke, test } from './fixtures'
import type {} from '../../apps/orbrun/testbed/map-lifecycle'

const original = ['Foxfire', 'Magic Dart', 'Blink', 'Flame Wave', 'Fireball', 'Slow', 'Summon Small Mammal', 'Iron Shot']
const sent = (page: Page) => page.evaluate(() => window.__orbrunMapLifecycle?.snapshot().sent ?? [])
const order = (track: Locator) => track.locator('[data-spell]').evaluateAll(tiles => tiles.map(tile => tile.getAttribute('data-spell')))

async function loadSpells(page: Page, detached = false) {
  await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
  await expect.poll(() => sent(page)).toContainEqual({ msg: 'input', text: 'I' })
  await page.evaluate(mode => {
    const fixture = window.__orbrunMapLifecycle
    fixture.showSpellbook()
    fixture.receive({ msg: 'close_menu' })
    fixture.receive({ msg: 'input_mode', mode })
  }, MouseMode.COMMAND)
  const rail = page.getByRole('group', { name: 'Spell shortcuts' })
  await expect(detached ? page.getByRole('button', { name: 'Spell drawer', exact: true }) : rail).toBeVisible()
  return rail
}

async function center(locator: Locator) {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('reorders spell shortcuts with a mouse and persists layout preferences', smoke, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ layoutPreset: 'Tablet landscape' })))
  const rail = await loadSpells(page)
  const track = rail.locator('.spell-track')
  const before = await sent(page)
  const fox = await center(rail.getByRole('button', { name: /Foxfire/ }))
  const blink = await center(rail.getByRole('button', { name: /Blink/ }))
  await page.mouse.move(fox.x, fox.y)
  await page.mouse.down()
  await page.mouse.move(blink.x, blink.y, { steps: 5 })
  await expect.poll(() => order(track)).toEqual(['Magic Dart', 'Blink', 'Foxfire', ...original.slice(3)])
  await page.mouse.up()
  expect(await sent(page)).toEqual(before)

  const height = (await rail.boundingBox())!.height
  const settings = rail.getByRole('button', { name: 'Spell layout settings' })
  await settings.press('Enter')
  const editor = page.getByRole('dialog', { name: 'Spell layout' })
  await editor.getByRole('radio', { name: 'Two rows' }).check()
  await editor.getByRole('checkbox', { name: 'Show cast keys' }).check()
  await editor.getByRole('button', { name: /Foxfire/ }).press('Enter')
  await editor.getByRole('button', { name: /Blink/ }).press('Enter')
  const reordered = ['Magic Dart', 'Foxfire', 'Blink', ...original.slice(3)]
  await expect.poll(() => order(editor.getByRole('group', { name: 'Spell order' }))).toEqual(reordered)
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  await expect(settings).toBeFocused()
  expect(await sent(page)).toEqual(before)

  await loadSpells(page)
  await expect.poll(() => order(track)).toEqual(reordered)
  expect((await rail.boundingBox())!.height).toBeGreaterThan(2 * height)
  await expect(rail.locator('[data-spell="Foxfire"] kbd')).toHaveText('a')
  await expect(rail.locator('[data-spell="Foxfire"] kbd')).toBeVisible()
  const dart = await center(rail.getByRole('button', { name: /Magic Dart/ }))
  const movedFox = await center(rail.getByRole('button', { name: /Foxfire/ }))
  expect(dart.x).toBe(movedFox.x)
  expect(dart.y).toBeLessThan(movedFox.y)
  await settings.click()
  await editor.getByRole('button', { name: 'Reset order' }).click()
  await editor.getByRole('button', { name: 'Close spell layout' }).click()
  await expect.poll(() => order(track)).toEqual(original)
})

test('opens spell layout from main-menu Interface settings before a run', smoke, async ({ page }) => {
  await page.routeWebSocket(/wss?:\/\//, socket => socket.close())
  await page.goto('/settings/interface')
  const open = page.getByRole('region', { name: 'Touch controls' }).getByRole('button', { name: 'Edit spell layout' })
  await open.press('Enter')
  const editor = page.getByRole('dialog', { name: 'Spell layout' })
  await expect(editor.getByRole('group', { name: 'Spell order' })).toHaveCount(0)
  await editor.getByRole('radio', { name: 'Two rows' }).check()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()

  const rail = await loadSpells(page)
  await rail.getByRole('button', { name: 'Spell layout settings' }).click()
  await expect(editor.getByRole('radio', { name: 'Two rows' })).toBeChecked()
  await expect(editor.getByRole('button', { name: /Foxfire/ })).toBeVisible()
})

test.describe('narrow touch spell bar', () => {
  test.use({ viewport: { width: 320, height: 560 }, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('resizes spell tiles and persists their spacing in the bar and drawer', smoke, async ({ page }) => {
    const rail = await loadSpells(page)
    const editor = page.getByRole('dialog', { name: 'Spell layout' })
    const size = editor.getByRole('slider', { name: 'Spell tile size' })
    const spacing = editor.getByRole('slider', { name: 'Spell tile spacing' })
    const edit = rail.getByRole('button', { name: 'Spell layout settings' })
    const close = editor.getByRole('button', { name: 'Close spell layout' })
    const geometry = async (group: Locator) => {
      const fox = group.getByRole('button', { name: /Foxfire/ })
      const origin = await center(fox)
      const dart = await center(group.getByRole('button', { name: /Magic Dart/ }))
      const blink = await center(group.getByRole('button', { name: /Blink/ }))
      const button = (await fox.boundingBox())!
      const art = (await fox.locator('canvas').boundingBox())!
      return {
        button: [button.width, button.height],
        art: [art.width, art.height],
        dart: [dart.x - origin.x, dart.y - origin.y],
        blink: [blink.x - origin.x, blink.y - origin.y],
      }
    }
    await expect.poll(() => geometry(rail)).toEqual({ button: [30, 30], art: [30, 30], dart: [32, 0], blink: [64, 0] })
    await edit.tap()
    const preview = editor.getByRole('group', { name: 'Spell order' })
    await size.press('Home')
    await spacing.press('Home')
    await expect.poll(() => geometry(preview)).toEqual({ button: [23, 23], art: [23, 23], dart: [23, 0], blink: [46, 0] })
    await spacing.press('End')
    await expect.poll(() => geometry(preview)).toEqual({ button: [23, 23], art: [23, 23], dart: [47, 0], blink: [94, 0] })
    await editor.getByRole('radio', { name: 'Two rows' }).check()
    const twoRows = { button: [23, 23], art: [23, 23], dart: [0, 47], blink: [47, 0] }
    await expect.poll(() => geometry(preview)).toEqual(twoRows)
    await close.tap()
    await expect.poll(() => geometry(rail)).toEqual(twoRows)

    await loadSpells(page)
    await expect.poll(() => geometry(rail)).toEqual(twoRows)
    await edit.tap()
    await expect(size).toHaveValue('75')
    await expect(spacing).toHaveValue('24')
    await editor.getByRole('checkbox', { name: 'Detach spell bar' }).check()
    await close.tap()
    await expect(page.getByRole('button', { name: 'Spell drawer', exact: true })).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => geometry(rail)).toEqual(twoRows)
  })

  test('can hold the drawer toggle to edit while taps and drags still work', smoke, async ({ page }) => {
    await page.clock.install()
    const rail = await loadSpells(page)
    const editor = page.getByRole('dialog', { name: 'Spell layout' })
    const edit = rail.getByRole('button', { name: 'Spell layout settings' })
    const holdToEdit = editor.getByRole('checkbox', { name: 'Hold drawer toggle to edit' })
    const close = editor.getByRole('button', { name: 'Close spell layout' })
    const toggle = page.getByRole('button', { name: 'Spell drawer', exact: true })
    await edit.tap()
    await expect(holdToEdit).toBeDisabled()
    await editor.getByRole('checkbox', { name: 'Detach spell bar' }).check()
    await holdToEdit.check()
    await close.tap()

    await loadSpells(page, true)
    const border = await toggle.evaluate(button => getComputedStyle(button).borderColor)
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(edit).toBeHidden()
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(toggle).toHaveCSS('border-color', border)

    const device = await page.context().newCDPSession(page)
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await center(toggle)] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 215, y: 291 }] })
    await page.clock.runFor(450)
    await expect(editor).toBeHidden()
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => center(toggle)).toEqual({ x: 215, y: 291 })

    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await center(toggle)] })
    await page.clock.runFor(450)
    await expect(editor).toBeVisible()
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(holdToEdit).toBeChecked()
    await close.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(toggle).toBeFocused()

    await toggle.press('Shift+Enter')
    await expect(editor).toBeVisible()
    await holdToEdit.uncheck()
    await close.tap()
    await toggle.tap()
    await edit.scrollIntoViewIfNeeded()
    await expect(edit).toBeInViewport({ ratio: 1 })
  })

  test('reorders known spells from the in-game Touch controls section', smoke, async ({ page }) => {
    const rail = await loadSpells(page)
    const before = await sent(page)
    await openTouchHudSettings(page)
    const settings = page.getByRole('dialog', { name: 'Interface settings' })
    const open = settings.getByRole('region', { name: 'Touch controls' }).getByRole('button', { name: 'Edit spell layout' })
    await open.tap()
    const editor = page.getByRole('dialog', { name: 'Spell layout' })
    await expect(editor).toBeVisible()
    await editor.getByRole('button', { name: /Foxfire/ }).tap()
    await editor.getByRole('button', { name: /Magic Dart/ }).tap()
    await editor.getByRole('button', { name: 'Close spell layout' }).tap()
    await expect(open).toBeFocused()
    await page.evaluate(() => window.__orbrunMapLifecycle.pad({ type: 'press', button: 'SELECT', t: performance.now(), touch: true }))
    await expect(rail).toBeVisible()
    await expect.poll(() => order(rail)).toEqual(['Magic Dart', 'Foxfire', ...original.slice(2)])
    expect(await sent(page)).toEqual(before)
  })

  test('holds to reorder and cancels a lifted spell without casting', smoke, async ({ page }) => {
    await page.clock.install()
    const rail = await loadSpells(page)
    const track = rail.locator('.spell-track')
    const settings = rail.getByRole('button', { name: 'Spell layout settings' })
    const before = await sent(page)
    const device = await page.context().newCDPSession(page)
    const fox = await center(rail.getByRole('button', { name: /Foxfire/ }))
    const blink = await center(rail.getByRole('button', { name: /Blink/ }))
    const drag = async () => {
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [fox] })
      await page.clock.runFor(300)
      await expect(track.locator('[data-spell="Foxfire"].spell-drag-origin')).toBeVisible()
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [blink] })
    }
    const reordered = ['Magic Dart', 'Blink', 'Foxfire', ...original.slice(3)]
    await drag()
    await expect.poll(() => order(track)).toEqual(reordered)
    await device.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await expect.poll(() => order(track)).toEqual(original)
    await expect.poll(() => track.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
    await drag()
    await expect.poll(() => order(track)).toEqual(reordered)
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.locator('.spell-drag-ghost')).toHaveCount(0)
    expect(await sent(page)).toEqual(before)

    await settings.tap()
    const editor = page.getByRole('dialog', { name: 'Spell layout' })
    await editor.getByText('Two rows', { exact: true }).tap()
    const preview = editor.getByRole('group', { name: 'Spell order' })
    await preview.scrollIntoViewIfNeeded()
    const dart = await center(preview.getByRole('button', { name: /Magic Dart/ }))
    const summon = await center(preview.getByRole('button', { name: /Summon Small Mammal/ }))
    expect(summon.x).toBeGreaterThan(dart.x)
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dart] })
    await page.clock.runFor(300)
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [summon] })
    await expect(page.locator('.spell-drag-ghost')).toBeVisible()
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const edited = ['Blink', 'Foxfire', ...original.slice(3, 7), 'Magic Dart', 'Iron Shot']
    await expect.poll(() => order(preview)).toEqual(edited)
    await editor.getByRole('button', { name: 'Close spell layout' }).tap()
    const railBox = (await rail.boundingBox())!
    const settingsBox = (await settings.boundingBox())!
    const sheet = (await page.locator('.hud .stats').boundingBox())!
    const log = (await page.locator('.hud .messages').boundingBox())!
    expect(railBox.height).toBeCloseTo(62)
    expect(settingsBox.x + settingsBox.width).toBeCloseTo(railBox.x + railBox.width)
    expect(log.y + log.height).toBeLessThanOrEqual(railBox.y + 1)
    expect(railBox.y + railBox.height).toBeLessThanOrEqual(sheet.y)
    await expect.poll(() => order(track)).toEqual(edited)
    await rail.getByRole('button', { name: /Magic Dart/ }).tap()
    await expect.poll(async () => (await sent(page)).at(-1)).toEqual({ msg: 'input', text: 'z' })
    await page.evaluate(channel => window.__orbrunMapLifecycle.receive({
      msg: 'msgs', messages: [{ text: 'Cast which spell? (? or * to list)', channel }],
    }), MSGCH.PROMPT)
    await expect.poll(async () => (await sent(page)).at(-1)).toEqual({ msg: 'input', text: 'b' })
  })

  test('detaches into a movable spell drawer and saves its position and direction', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const rail = await loadSpells(page)
    const before = await sent(page)
    const layout = page.getByRole('dialog', { name: 'Spell layout' })
    const settings = rail.getByRole('button', { name: 'Spell layout settings' })
    const detach = layout.getByRole('checkbox', { name: 'Detach spell bar' })
    const direction = layout.getByRole('combobox', { name: 'Spell drawer direction' })
    const perRow = layout.getByRole('combobox', { name: 'Visible spells per row' })
    const toggle = page.getByRole('button', { name: 'Spell drawer', exact: true })
    const canvasDrawer = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const log = page.locator('.hud .messages')
    const dockedLog = (await log.boundingBox())!.y
    await settings.tap()
    await expect(direction).toBeVisible()
    await expect(direction).toHaveValue('Right')
    await expect(direction).toBeDisabled()
    await expect(perRow).toBeVisible()
    await expect(perRow).toBeDisabled()
    await detach.check()
    await expect(direction).toBeEnabled()
    await expect(perRow).toBeEnabled()
    await expect(direction).toBeInViewport({ ratio: 1 })
    await direction.selectOption('Up')
    await layout.getByRole('combobox', { name: 'Visible spells per column' }).selectOption('2')
    await layout.getByRole('radio', { name: 'Two rows' }).check()
    await layout.getByRole('button', { name: 'Close spell layout' }).tap()
    await expect(page.locator('.spellbar')).toBeHidden()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(async () => (await log.boundingBox())!.y).toBeGreaterThan(dockedLog)
    const canvasPosition = await canvasDrawer.boundingBox()

    const device = await page.context().newCDPSession(page)
    const from = await center(toggle)
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 215, y: 291 }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => center(toggle)).toEqual({ x: 215, y: 291 })
    const spell = (name: string) => rail.getByRole('button', { name: new RegExp(name) })
    const first = await center(spell('Foxfire'))
    const second = await center(spell('Magic Dart'))
    const third = await center(spell('Blink'))
    expect(first.y).toBeLessThan(291)
    expect(first.y).toBe(second.y)
    expect(first.x).toBeLessThan(second.x)
    expect(third.y).toBeLessThan(first.y)
    await expect(settings).not.toBeInViewport()
    await expect(spell('Fireball')).not.toBeInViewport()
    await page.mouse.move(first.x, first.y)
    await page.mouse.down()
    await page.mouse.move(third.x, third.y, { steps: 5 })
    await page.mouse.up()
    const reordered = ['Magic Dart', 'Blink', 'Foxfire', ...original.slice(3)]
    await expect.poll(() => order(rail)).toEqual(reordered)
    const track = rail.locator('.spell-track')
    await track.evaluate(el => el.addEventListener('scrollend', () => { el.dataset.scrollEnded = 'true' }, { once: true }))
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [third] })
    for (const distance of [16, 32, 48, 64]) {
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: third.x, y: third.y + distance }] })
    }
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => track.evaluate(el => el.scrollTop)).toBeLessThan(0)
    await expect(track).toHaveAttribute('data-scroll-ended', 'true')

    await settings.scrollIntoViewIfNeeded()
    await expect(settings).toBeInViewport({ ratio: 1 })
    await expect(rail.getByRole('button').last()).toHaveAccessibleName('Spell layout settings')
    expect((await center(settings)).y).toBeLessThan((await center(spell('Iron Shot'))).y)
    await settings.tap()
    await expect(direction).toHaveValue('Up')
    await direction.selectOption('Left')
    await expect(perRow).toHaveValue('2')
    await layout.getByRole('button', { name: 'Close spell layout' }).tap()
    expect(await center(toggle)).toEqual({ x: 215, y: 291 })
    expect(await canvasDrawer.boundingBox()).toEqual(canvasPosition)
    await toggle.press('Escape')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(await sent(page)).toEqual(before)

    await loadSpells(page, true)
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(await center(toggle)).toEqual({ x: 215, y: 291 })
    await toggle.tap()
    await expect.poll(async () => (await center(spell('Foxfire'))).x).toBeLessThan((await center(spell('Magic Dart'))).x)
    await expect(settings).not.toBeInViewport()
    await settings.scrollIntoViewIfNeeded()
    await expect(settings).toBeInViewport({ ratio: 1 })
    expect((await center(settings)).x).toBeLessThan((await center(spell('Iron Shot'))).x)
    await settings.tap()
    await expect(direction).toHaveValue('Left')
    await detach.uncheck()
    await expect(direction).toBeVisible()
    await expect(direction).toBeDisabled()
    await layout.getByRole('button', { name: 'Close spell layout' }).tap()
    await expect(toggle).toBeHidden()
    await expect(rail).toBeVisible()
    await expect.poll(() => order(rail)).toEqual(reordered)
  })
})
