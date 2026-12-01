import { expect, type Locator, type Page } from '@playwright/test'
import { MouseMode } from '../../packages/webtiles/src/protocol'
import { MSGCH } from '../../packages/webtiles/src/state'
import { androidUserAgent, smoke, test } from './fixtures'
import type {} from '../../apps/orbrun/testbed/map-lifecycle'

const original = ['Foxfire', 'Magic Dart', 'Blink', 'Flame Wave', 'Fireball', 'Slow', 'Summon Small Mammal', 'Iron Shot']
const sent = (page: Page) => page.evaluate(() => window.__orbrunMapLifecycle?.snapshot().sent ?? [])
const order = (track: Locator) => track.locator('[data-spell]').evaluateAll(tiles => tiles.map(tile => tile.getAttribute('data-spell')))

async function loadSpells(page: Page) {
  await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
  await expect.poll(() => sent(page)).toContainEqual({ msg: 'input', text: 'I' })
  await page.evaluate(mode => {
    const fixture = window.__orbrunMapLifecycle
    fixture.showSpellbook()
    fixture.receive({ msg: 'close_menu' })
    fixture.receive({ msg: 'input_mode', mode })
  }, MouseMode.COMMAND)
  const rail = page.getByRole('group', { name: 'Spell shortcuts' })
  await expect(rail).toBeVisible()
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
  await editor.getByRole('checkbox', { name: 'Lock order on the spell bar' }).check()
  await editor.getByRole('button', { name: /Foxfire/ }).press('Enter')
  await editor.getByRole('button', { name: 'Move spell earlier' }).press('Enter')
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
  const lockedBlink = await center(rail.getByRole('button', { name: /Blink/ }))
  await page.mouse.move(dart.x, dart.y)
  await page.mouse.down()
  await page.mouse.move(lockedBlink.x, lockedBlink.y, { steps: 5 })
  await page.mouse.up()
  expect(await order(track)).toEqual(reordered)
  await settings.click()
  await expect(editor.getByRole('checkbox', { name: 'Lock order on the spell bar' })).toBeChecked()
  await editor.getByRole('button', { name: 'Reset order' }).click()
  await editor.getByRole('button', { name: 'Done' }).click()
  await expect.poll(() => order(track)).toEqual(original)
})

test.describe('narrow touch spell bar', () => {
  test.use({ viewport: { width: 320, height: 560 }, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('holds to reorder and cancels a lifted spell without casting', smoke, async ({ page }) => {
    await page.clock.install()
    const rail = await loadSpells(page)
    const track = rail.locator('.spell-track')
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

    await rail.getByRole('button', { name: 'Spell layout settings' }).tap()
    const editor = page.getByRole('dialog', { name: 'Spell layout' })
    await editor.getByText('Two rows', { exact: true }).tap()
    await editor.getByRole('button', { name: 'Done' }).tap()
    const railBox = (await rail.boundingBox())!
    const sheet = (await page.locator('.hud .stats').boundingBox())!
    const log = (await page.locator('.hud .messages').boundingBox())!
    expect(railBox.height).toBeGreaterThan(88)
    expect(log.y + log.height).toBeLessThanOrEqual(railBox.y + 1)
    expect(railBox.y + railBox.height).toBeLessThanOrEqual(sheet.y)
    await expect.poll(() => order(track)).toEqual(reordered)
    await rail.getByRole('button', { name: /Magic Dart/ }).tap()
    await expect.poll(async () => (await sent(page)).at(-1)).toEqual({ msg: 'input', text: 'z' })
    await page.evaluate(channel => window.__orbrunMapLifecycle.receive({
      msg: 'msgs', messages: [{ text: 'Cast which spell? (? or * to list)', channel }],
    }), MSGCH.PROMPT)
    await expect.poll(async () => (await sent(page)).at(-1)).toEqual({ msg: 'input', text: 'b' })
  })
})
