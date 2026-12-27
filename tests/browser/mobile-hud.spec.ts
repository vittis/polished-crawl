import { expect, type Locator } from '@playwright/test'
import { cm, Keys, MenuFlag, MouseMode, UiState, type ClientMessage, type ServerMessage } from '../../packages/webtiles/src/protocol'
import { MSGCH } from '../../packages/webtiles/src/state'
import describes from '../../apps/orbrun/test/fixtures/describes.json' with { type: 'json' }
import { androidUserAgent, openHudSettings, openTouchHudSettings, result, smoke, test } from './fixtures'
import type {} from '../../apps/orbrun/testbed/map-lifecycle'

const projectionTolerance = 0.001

for (const { name, viewport, swapped } of [
  { name: 'narrow phone', viewport: { width: 320, height: 560 }, swapped: false },
  { name: 'swapped tablet', viewport: { width: 1024, height: 800 }, swapped: true },
]) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: true, hasTouch: true, userAgent: androidUserAgent })
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(swapTouchControls => {
        localStorage.setItem('orbrun.settings', JSON.stringify({ swapTouchControls }))
      }, swapped)
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
    })

    test('keeps travel depth controls reachable on short touch screens', smoke, async ({ page }) => {
      await page.setViewportSize({ width: 740, height: 360 })
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'init_input', type: 'messages', tag: 'travel_depth', prompt: 'What level of Dungeon? (default D:3, ? - help) ', maxlen: 100 }))
      const prompt = page.locator('.popup.text-input.number')
      await expect(prompt).toBeInViewport({ ratio: 0.99 })
      await prompt.locator('.keys .backspace').tap({ trial: true })
      await prompt.locator('.extras .key').first().tap({ trial: true })
    })

    test('lays out menu arrows as an inverted T and puts actions on the configured side', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar:not(.spellbar)')
      const button = (name: string) => controls.getByRole('button', { name, exact: true })
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent as ClientMessage[])
      const tapKey = async (name: string, keycode: number) => {
        const before = (await sent()).length
        await button(name).tap()
        // A render can send the visible menu range after the button sends its key.
        await expect.poll(async () => (await sent()).slice(before).filter(m => m.msg !== 'menu_scroll'))
          .toEqual([{ msg: 'key', keycode }])
      }
      const compass = () => controls.locator('button[data-cell="up"], button[data-cell="left"], button[data-cell="right"], button[data-cell="down"]').evaluateAll(arrows =>
        Object.fromEntries(arrows.map(arrow => [arrow.getAttribute('data-cell'), arrow.getBoundingClientRect().toJSON()])),
      )
      await expect(button('Gear')).toBeVisible()
      const playCompass = await compass()
      expect(Object.keys(playCompass)).toHaveLength(4)
      const expectMenuArrows = async () => {
        const menuCompass = await compass()
        expect(Object.keys(menuCompass)).toEqual(Object.keys(playCompass))
        for (const cell of Object.keys(playCompass)) {
          for (const dimension of ['x', 'width', 'height']) {
            expect(Math.abs(menuCompass[cell][dimension] - playCompass[cell][dimension])).toBeLessThan(0.05)
          }
        }
        const { up, left, down, right } = menuCompass
        expect(up.x).toBeCloseTo(down.x)
        expect(up.bottom).toBeLessThan(down.top)
        expect(left.y).toBeCloseTo(down.y)
        expect(right.y).toBeCloseTo(down.y)
      }
      await button('Gear').tap()
      await expect.poll(sent).toContainEqual({ msg: 'input', text: 'i' })
      await receive({
        msg: 'menu', tag: 'inventory', flags: MenuFlag.SINGLESELECT | MenuFlag.ARROWS_SELECT, title: { text: 'Inventory' },
        last_hovered: 0, items: [{ text: 'a - long sword', hotkeys: [97] }, { text: 'b - dagger', hotkeys: [98] }],
      })
      await expect(button('Close')).toBeInViewport({ ratio: 1 })
      await expectMenuArrows()
      const bounds = (await button('Close').boundingBox())!
      const select = (await button('Select').boundingBox())!
      expect(select.width).toBeGreaterThan(2 * bounds.width)
      expect(select.height).toBeGreaterThan(2 * bounds.height)
      if (swapped) expect(bounds.x + bounds.width).toBeLessThan(playCompass.left.left)
      else expect(bounds.x).toBeGreaterThan(playCompass.right.right)
      await expect(button('Northwest')).toHaveCount(0)
      await button('Next').tap()
      await expect.poll(sent).toContainEqual({ msg: 'menu_hover', hover: 1, mouse: false })
      await tapKey('Close', Keys.ESC)
      await receive({ msg: 'close_menu' })
      await expect(button('Gear')).toBeVisible()

      const item = { text: 'a - 30 gold   long sword', hotkeys: [97] }
      const more = '[<w>Esc</w>] exit   [<w>!</w>] <w>buy</w>|examine items   [<w>/</w>] sort (type)'
      await receive({
        msg: 'menu', tag: 'shop', flags: MenuFlag.MULTISELECT, title: { text: 'Weapon shop' }, items: [item],
        more,
      })
      const sort = button('Sort (type)')
      await expect(sort).toBeVisible()
      const sortBounds = await sort.boundingBox()
      const shopMode = button('Buy|Examine')
      await expect(shopMode).toHaveAccessibleDescription('Selected: Buy')
      await shopMode.tap()
      await expect.poll(sent).toContainEqual({ msg: 'input', text: '!' })
      await receive({ msg: 'update_menu', more: more.replace('<w>buy</w>|examine', 'buy|<w>examine</w>') })
      await expect(shopMode).toHaveAccessibleDescription('Selected: Examine')
      await receive({ msg: 'update_menu', more })
      await expect(shopMode).toHaveAccessibleDescription('Selected: Buy')
      await expect(button('Buy marked')).toHaveCount(0)
      await receive({ msg: 'update_menu_items', chunk_start: 0, items: [{ ...item, text: item.text.replace(' - ', ' + ') }] })
      await expect(button('Buy marked')).toBeInViewport({ ratio: 1 })
      const buy = (await button('Buy marked').boundingBox())!
      expect(buy.width * buy.height).toBeGreaterThan(sortBounds!.width * sortBounds!.height)
      if (swapped) {
        const list = (await button('List marked').boundingBox())!
        expect(list.width * list.height).toBeGreaterThan(sortBounds!.width * sortBounds!.height)
      }
      expect(await sort.boundingBox()).toEqual(sortBounds)
      await expectMenuArrows()
      await tapKey('Buy marked', Keys.ENTER)
    })

    test('groups level map controls and holds Find to search the current level', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar.split')
      const button = (name: string) => controls.getByRole('button', { name, exact: true })
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      await expect(button('Gear')).toBeVisible()
      await receive({ msg: 'ui_state', state: UiState.VIEW_MAP })
      const exclude = button('Exclude')
      const find = button('Find…')
      await expect(exclude).toBeInViewport({ ratio: 1 })
      await expect(button('Northwest')).toBeVisible()
      await expect(button('Southeast')).toBeVisible()
      await expect(find).toHaveAccessibleDescription('Hold for Items on this level')
      const [center, nw, se] = await Promise.all([exclude.boundingBox(), button('Northwest').boundingBox(), button('Southeast').boundingBox()])
      expect(center!.x).toBeCloseTo((nw!.x + se!.x) / 2)
      expect(center!.y).toBeCloseTo((nw!.y + se!.y) / 2)
      for (const [first, second] of [['Find up', 'Find down'], ['Forget map', 'Unforget map']]) {
        const a = (await button(first).boundingBox())!
        const b = (await button(second).boundingBox())!
        expect(a.y).toBeCloseTo(b.y)
        expect(b.x - a.x).toBeLessThan(2 * a.width)
        expect(b.x).toBeGreaterThan(a.x)
      }
      await exclude.tap()
      await button('Forget map').tap()
      await button('Unforget map').tap()
      const mapActions = [{ msg: 'input', text: 'e' }, cm.key(6), cm.key(21)]
      await expect.poll(sent).toEqual(mapActions)
      await find.tap()
      const levelItems = page.getByRole('button', { name: 'Items on this level', exact: true })
      await expect(levelItems).toBeVisible()
      await page.getByRole('button', { name: 'Back', exact: true }).tap()
      await expect(find).toBeVisible()
      await page.clock.install()
      const { x, y, width, height } = (await find.boundingBox())!
      const device = await page.context().newCDPSession(page)
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
      expect(await sent()).toEqual(mapActions)
      await page.clock.runFor(450)
      const search = [...mapActions, { msg: 'key', keycode: Keys.ESC }, { msg: 'key', keycode: 6 }]
      await expect.poll(sent).toEqual(search)
      await expect(levelItems).toBeHidden()
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await receive({ msg: 'ui_state', state: UiState.NORMAL })
      await receive({ msg: 'init_input', type: 'messages', tag: 'stash_search', prefill: 'old search' })
      await expect.poll(sent).toEqual([...search, { msg: 'key', keycode: 21 }, { msg: 'key', keycode: 11 }, { msg: 'text_input', text: '.\r' }])
    })

    test('stacks the highlighted tile action above Travel here on the level map', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar.split')
      const actions = controls.locator('button.map-action')
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const highlight = (x: number, y: number) => receive({ msg: 'cursor', id: 2, loc: { x, y } })
      await expect(controls.getByRole('button', { name: 'Gear', exact: true })).toBeVisible()
      await receive({ msg: 'ui_state', state: UiState.VIEW_MAP })
      await highlight(10, 4)
      const travel = controls.getByRole('button', { name: 'Travel here', exact: true })
      await expect(travel).toBeInViewport({ ratio: 1 })
      await expect(actions).toHaveCount(1)
      const stackedAboveTravel = async (action: Locator) => {
        await expect(action).toBeInViewport({ ratio: 1 })
        const [top, bottom] = await Promise.all([action.boundingBox(), travel.boundingBox()])
        expect(top!.x).toBeCloseTo(bottom!.x)
        expect(top!.y + top!.height).toBeLessThan(bottom!.y)
      }

      await highlight(11, 1)
      await stackedAboveTravel(controls.getByRole('button', { name: 'Descend', exact: true }))
      await highlight(12, 3)
      const item = controls.getByRole('button', { name: 'Scroll', exact: true })
      await stackedAboveTravel(item)
      await expect(item).toHaveAccessibleDescription('Hold for Examine')
      await expect(item.locator('canvas.tile')).toBeVisible()
      await expect(controls.getByRole('button', { name: 'Descend', exact: true })).toHaveCount(0)
      await travel.tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual([{ msg: 'input', text: '.' }])
    })

    test('gives the highlighted item action a two-by-two touch target', async ({ page }) => {
      const controls = page.locator('.hud .touchbar:not(.spellbar)')
      await expect(controls.getByRole('button', { name: 'Gear', exact: true })).toBeVisible()
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'describe-item', title: 'a ring of protection', body: 'A ring.',
        actions: '(P)ut on, (d)rop, or (i)nscribe.',
      }))
      const primary = controls.getByRole('button', { name: 'Put on', exact: true })
      const secondary = controls.getByRole('button', { name: 'Drop', exact: true })
      await expect(primary).toHaveClass(/\blit\b/)
      await expect(primary).toBeInViewport({ ratio: 1 })
      await expect(controls.getByRole('button', { name: 'Spell failure', exact: true })).toHaveCount(0)
      const main = (await primary.boundingBox())!
      const other = (await secondary.boundingBox())!
      expect(main.width).toBeGreaterThan(2 * other.width)
      expect(main.height).toBeGreaterThan(2 * other.height)
      await primary.tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toContainEqual({ msg: 'input', text: 'P' })
    })

    test('toggles Crawl’s spell failure table without moving the touch controls', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar:not(.spellbar)')
      const spellFailure = controls.getByRole('button', { name: 'Spell failure', exact: true })
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const recorded = (id: string) => describes.find(d => d.channel === 'stable' && d.id === id)!.fields
      await expect(controls.getByRole('button', { name: 'Gear', exact: true })).toBeVisible()
      await receive({ msg: 'ui-push', type: 'describe-item', title: 'a plate armour', actions: '(w)ear, (d)rop, or (i)nscribe.', ...recorded('spell-fail-change') })
      await expect(spellFailure).toBeInViewport({ ratio: 1 })
      await expect(spellFailure.locator('.keycap')).toHaveText('[!]')
      await expect(spellFailure).toHaveAttribute('aria-pressed', 'false')
      const positions = () => controls.getByRole('button').evaluateAll(buttons => buttons.map(button => ({
        label: button.getAttribute('aria-label'), box: button.getBoundingClientRect().toJSON(),
      })))
      const original = await positions()
      await spellFailure.tap()
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      const toggle = { msg: 'input', text: '!' }
      await expect.poll(sent).toEqual([toggle])

      await receive({ msg: 'ui-state', type: 'describe-spell-success', ...recorded('spell-fail-table') })
      await expect(page.locator('.type-describe-item .body').filter({ hasText: 'Magic Dart' })).toBeVisible()
      await expect(spellFailure).toHaveAttribute('aria-pressed', 'true')
      expect(await positions()).toEqual(original)
      await spellFailure.tap()
      await expect.poll(sent).toEqual([toggle, toggle])
      await receive({ msg: 'ui-state', type: 'describe-spell-success', ...recorded('spell-fail-change') })
      await expect(spellFailure).toHaveAttribute('aria-pressed', 'false')
      await expect(page.locator('.type-describe-item .body').filter({ hasText: 'Magic Dart' })).toHaveCount(0)
      expect(await positions()).toEqual(original)
    })

    test('holds to examine the item underfoot and taps to pick it up', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar:not(.spellbar)')
      const item = controls.getByRole('button', { name: 'Quill talisman', exact: true })
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      await expect(controls.getByRole('button', { name: 'Gear', exact: true })).toBeVisible()
      await page.clock.install()
      await receive({ msg: 'msgs', messages: [{ text: 'You see here a quill talisman.', channel: MSGCH.FLOOR_ITEMS, turn: 381 }] })
      await expect(item).toBeInViewport({ ratio: 1 })
      await expect(item.getByText('Hold', { exact: true })).toBeVisible()
      await expect(item.locator('.hold-label .hold-icon')).toBeVisible()
      await expect(item).toHaveAccessibleDescription('Hold for Examine')
      await expect(item.locator('canvas.tile')).toBeVisible()
      const { x, y, width, height } = (await item.boundingBox())!
      const device = await page.context().newCDPSession(page)
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
      expect(await sent()).toEqual([])
      await page.clock.runFor(450)
      const examine = { msg: 'click_cell', x: 11, y: 5, button: 3 }
      await expect.poll(sent).toEqual([examine])
      await receive({ msg: 'ui-push', type: 'describe-item', title: 'a quill talisman', body: 'An item description.' })
      await expect(page.getByText('An item description.')).toBeVisible()
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      expect(await sent()).toEqual([examine])

      await receive({ msg: 'ui-pop' })
      await item.tap()
      await expect.poll(sent).toEqual([examine, { msg: 'input', text: ',' }])
      await receive({ msg: 'msgs', messages: [
        { text: 'Things that are here:', channel: MSGCH.FLOOR_ITEMS, turn: 381 },
        { text: 'a quill talisman; a dagger', channel: MSGCH.PLAIN, turn: 381 },
      ] })
      const pile = controls.getByRole('button', { name: /quill talisman; a dagger/i })
      await expect(pile).toBeVisible()
      await expect(pile.locator('canvas.tile')).toHaveCount(0)
    })

    test('makes Continue the large touch target while Crawl waits at more', smoke, async ({ page }) => {
      const controls = page.locator('.hud .touchbar:not(.spellbar)')
      const gear = controls.getByRole('button', { name: 'Gear', exact: true })
      const next = controls.getByRole('button', { name: 'Continue', exact: true })
      const skip = controls.getByRole('button', { name: 'Skip', exact: true })
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      await expect(gear).toBeVisible()
      await receive({ msg: 'msgs', more: true, messages: [{ text: 'You have reached level 4!' }] })
      await receive({ msg: 'input_mode', mode: MouseMode.MORE })
      await expect(next).toBeInViewport({ ratio: 1 })
      await expect(skip).toBeInViewport({ ratio: 1 })
      const primary = (await next.boundingBox())!
      const secondary = (await skip.boundingBox())!
      expect(primary.width).toBeGreaterThan(3 * secondary.width)
      expect(primary.height).toBeGreaterThan(3 * secondary.height)
      expect(primary.y + primary.height).toBeCloseTo(secondary.y + secondary.height)
      if (swapped) expect(secondary.x).toBeLessThan(20)
      else expect(primary.x + primary.width).toBeGreaterThan(viewport.width - 20)
      await next.tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual([{ msg: 'key', keycode: Keys.SPACE }])
      await receive({ msg: 'msgs', more: false })
      await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
      await expect(next).toBeHidden()
      await expect(gear).toBeVisible()
    })
  })
}

for (const viewport of [{ width: 800, height: 1080 }, { width: 1000, height: 900 }]) {
  test(`a touch on a mixed-input screen fits the dungeon and brings up the split compass at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/testbed/map-lifecycle.html?mobile-hud')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    const hud = page.locator('.hud')
    const controls = hud.locator('.touchbar.split')
    const stats = hud.locator('.stats .line').first()
    const tileSize = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().tileSize!)
    await expect(stats).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true)
    await expect(hud).not.toHaveClass(/mobile-dungeon/)
    await stats.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await expect(controls.getByRole('button', { name: 'Northwest' })).toBeVisible()
    const dungeon = page.locator('canvas.view')
    const { width, height } = (await dungeon.boundingBox())!
    const scale = await tileSize()
    const verticalSpan = await page.evaluate(() => {
      const { projectCell } = window.__orbrunMapLifecycle
      return projectCell(0, 17)!.y - projectCell(0, 0)!.y
    })
    expect(17 * scale).toBeLessThanOrEqual(width + projectionTolerance)
    expect(verticalSpan).toBeLessThanOrEqual(height + projectionTolerance)
    await page.keyboard.press('ArrowUp')
    await expect(controls).toBeHidden()
    expect((await dungeon.boundingBox())!.width).toBe(width)
    expect(await tileSize()).toBeCloseTo(scale, 8)
  })
}

test.describe('dungeon view on touch screens', () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })

  test('fills a tall phone with standard sight and keeps the wider fit once it is needed', smoke, async ({ page }) => {
    // A representative browser viewport for a tall 1080 × 2340 Android phone.
    await page.setViewportSize({ width: 384, height: 770 })
    await page.goto('/testbed/map-lifecycle.html?preview-touch&standard-sight')
    await expect(page.locator('.hud .stats')).toContainText('Mara')
    const { width } = (await page.locator('canvas.view').boundingBox())!
    const scale = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().tileSize)
    await expect.poll(scale).toBeCloseTo(width / 15, 6)

    const sight = (visible: boolean) => page.evaluate(visible => window.__orbrunMapLifecycle.revealExtendedSight(visible), visible)
    await sight(true)
    await expect.poll(scale).toBeCloseTo(width / 17, 6)
    await sight(false)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    expect(await scale()).toBeCloseTo(width / 17, 6)
  })

  test('fits all 17 cells at default zoom in both perspectives and orientations', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?mobile-hud')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    const canvas = page.locator('canvas.view')
    const fitted = async (flat: boolean) => {
      const { width, height } = (await canvas.boundingBox())!
      const [northwest, southeast] = await page.evaluate(() => {
        const { projectCell } = window.__orbrunMapLifecycle
        return [projectCell(11 - 8.5, 5 - 8.5)!, projectCell(11 + 8.5, 5 + 8.5)!]
      })
      expect(northwest.x).toBeGreaterThanOrEqual(-projectionTolerance)
      expect(northwest.y).toBeGreaterThanOrEqual(-projectionTolerance)
      expect(southeast.x).toBeLessThanOrEqual(width + projectionTolerance)
      expect(southeast.y).toBeLessThanOrEqual(height + projectionTolerance)
      const xSpan = southeast.x - northwest.x, ySpan = southeast.y - northwest.y
      if (flat) expect(xSpan).toBeCloseTo(ySpan, 6)
      else expect(ySpan).toBeLessThan(xSpan)
    }
    await fitted(false)
    await openHudSettings(page, 'View')
    const tilt = page.getByRole('slider', { name: 'Dungeon tilt', exact: true })
    await expect(tilt).toBeEnabled()
    await expect(tilt).toHaveAttribute('aria-valuetext', '35°')
    await page.getByRole('button', { name: '2.5D perspective next', exact: true }).click()
    await expect(tilt).toBeDisabled()
    await fitted(true)
    await page.setViewportSize({ width: 667, height: 375 })
    await expect(page.locator('.screen.game')).toHaveClass(/touch-landscape/)
    await fitted(true)
    await page.getByRole('button', { name: '2.5D perspective next', exact: true }).click()
    await expect(tilt).toBeEnabled()
    await fitted(false)
  })
})

test.describe('touch layout editor', () => {
  test.use({ viewport: { width: 390, height: 735 }, isMobile: true, hasTouch: true })

  test('previews and saves portrait panel layouts with the current character and attached spells', smoke, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 560 })
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const panels = editor.getByRole('tab', { name: 'Panels' })
    const nextTabs = editor.getByRole('button', { name: 'Scroll tabs right' })
    const stackedChoice = editor.getByRole('radio', { name: 'Stacked', exact: true })
    const splitChoice = editor.getByRole('radio', { name: 'Columns', exact: true })
    const columnPosition = editor.getByRole('group', { name: 'Two-panel column' })
    const splitLeftChoice = columnPosition.getByRole('radio', { name: 'Left' })
    const panelWidth = editor.getByRole('slider', { name: 'Panel area width' })
    const statPreview = editor.getByRole('group', { name: 'Character panel preview' })
    const logPreview = editor.getByRole('group', { name: 'Message log preview' })
    const previewSpellBar = editor.getByRole('checkbox', { name: 'Preview spell bar' })
    const spellPreview = editor.getByRole('group', { name: 'Attached spell bar preview' })
    const stats = page.locator('.hud .stats')
    const log = page.locator('.hud .messages')
    const rail = page.locator('.hud > .spellbar')
    await expect(rail.getByRole('button', { name: /Foxfire/ })).toBeVisible()
    const fullWidth = (await stats.boundingBox())!.width
    const stackedView = (await page.locator('canvas.view').boundingBox())!.height
    const expectSplit = async (areaWidth = fullWidth) => {
      await expect.poll(async () => (await stats.boundingBox())!.width).toBeCloseTo((areaWidth - 8) / 2, 1)
      const sheet = (await stats.boundingBox())!
      const messages = (await log.boundingBox())!
      expect(messages.x).toBeCloseTo(sheet.x + sheet.width)
      expect(messages.x + messages.width).toBeCloseTo(sheet.x + areaWidth, 1)
      expect(messages.y).toBeLessThan(sheet.y + sheet.height)
      expect((await page.locator('canvas.view').boundingBox())!.height).toBeGreaterThan(stackedView)
    }

    await open.tap()
    await expect(panels).not.toBeInViewport({ ratio: 1 })
    await expect(nextTabs).toBeEnabled()
    await nextTabs.tap()
    await expect(panels).toBeInViewport({ ratio: 1 })
    await expect(nextTabs).toBeDisabled()
    await expect(close).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 1024, height: 800 })
    await expect(nextTabs).toBeHidden()
    await expect(panels).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 320, height: 560 })
    await expect(nextTabs).toBeEnabled()
    await nextTabs.tap()
    await panels.tap()
    await expect(stackedChoice).toBeChecked()
    await expect(editor.getByRole('group', { name: 'Panel layout' }).getByRole('radio')).toHaveCount(3)
    await expect(panelWidth).toBeEnabled()
    await expect(panelWidth).toHaveValue('100')
    await expect(statPreview).toContainText('Mara the Magician')
    await expect(logPreview).toContainText('A bat comes into view.')
    await expect(previewSpellBar).toBeChecked()
    await expect(spellPreview.getByTitle('Foxfire')).toBeVisible()
    await splitChoice.press('Space')
    await expect(splitChoice).toBeChecked()
    await expect(panelWidth).toBeEnabled()
    const previewSheet = (await statPreview.boundingBox())!
    const previewLog = (await logPreview.boundingBox())!
    expect(previewSheet.x + previewSheet.width).toBeCloseTo(previewLog.x)
    const previewScale = await editor.locator('.panels-preview-hud').evaluate(el => el.getBoundingClientRect().width / el.clientWidth)
    const previewRows = await logPreview.locator('.line:not(.more)').allTextContents()
    await close.tap()
    await expectSplit()
    const spellbar = (await rail.boundingBox())!
    const messages = (await log.boundingBox())!
    const controls = (await page.locator('.touchbar.split').boundingBox())!
    expect(messages.width).toBeCloseTo(previewLog.width / previewScale, 1)
    expect(messages.height).toBeCloseTo(previewLog.height / previewScale, 1)
    await expect(log.locator('.line:not(.more)')).toHaveText(previewRows)
    expect(spellbar.x).toBeGreaterThan(messages.x)
    expect(spellbar.x + spellbar.width).toBeCloseTo(messages.x + messages.width)
    expect(spellbar.y).toBeGreaterThanOrEqual(messages.y + messages.height - 1)
    expect(spellbar.y + spellbar.height).toBeLessThan(controls.y)

    await page.reload()
    await expect(rail).toBeVisible()
    await expectSplit()
    await open.tap()
    await panels.tap()
    await expect(splitChoice).toBeChecked()
    await panelWidth.fill('70')
    const narrowPreviewSheet = (await statPreview.boundingBox())!
    const narrowPreviewLog = (await logPreview.boundingBox())!
    expect(narrowPreviewSheet.width).toBeLessThan(previewSheet.width)
    expect(narrowPreviewLog.x + narrowPreviewLog.width).toBeLessThan(previewLog.x + previewLog.width)
    await close.tap()
    await expectSplit(fullWidth * 0.7)

    await open.tap()
    await columnPosition.getByRole('radio', { name: 'Right' }).press('ArrowLeft')
    await expect(splitLeftChoice).toBeChecked()
    await expect(panelWidth).toHaveValue('70')
    const leftSplitSheet = (await statPreview.boundingBox())!
    const leftSplitLog = (await logPreview.boundingBox())!
    const leftSplitSpells = (await spellPreview.boundingBox())!
    expect(leftSplitLog.x + leftSplitLog.width).toBeCloseTo(leftSplitSpells.x + leftSplitSpells.width, 1)
    expect(leftSplitSheet.x - leftSplitSpells.x - leftSplitSpells.width).toBeCloseTo(8 * previewScale, 1)
    expect(leftSplitLog.y + leftSplitLog.height).toBeLessThan(leftSplitSpells.y)
    await close.tap()
    await page.reload()
    await expect(rail).toBeVisible()
    const splitLeftSheet = (await stats.boundingBox())!
    const splitLeftLog = (await log.boundingBox())!
    const splitLeftSpells = (await rail.boundingBox())!
    expect(splitLeftSheet.width).toBeCloseTo((fullWidth * 0.7 - 8) / 2, 1)
    expect(splitLeftLog.x + splitLeftLog.width).toBeCloseTo(splitLeftSpells.x + splitLeftSpells.width, 1)
    expect(splitLeftSheet.x - splitLeftSpells.x - splitLeftSpells.width).toBeCloseTo(8, 1)
    expect(splitLeftLog.y + splitLeftLog.height).toBeLessThan(splitLeftSpells.y)

    await open.tap()
    await expect(splitLeftChoice).toBeChecked()
    await splitChoice.press('ArrowLeft')
    await expect(stackedChoice).toBeChecked()
    await expect(panelWidth).toHaveValue('70')
    expect((await statPreview.boundingBox())!.x - (await logPreview.boundingBox())!.x).toBeCloseTo(8 * previewScale, 1)
    const narrowStackWidth = (await statPreview.boundingBox())!.width
    await panelWidth.fill('75')
    expect((await statPreview.boundingBox())!.width).toBeGreaterThan(narrowStackWidth)
    await close.tap()
    const stackedWidth = fullWidth * 0.75
    await expect.poll(async () => (await stats.boundingBox())!.width).toBeCloseTo(stackedWidth, 1)
    const stackedSheet = (await stats.boundingBox())!
    const stackedMessages = (await log.boundingBox())!
    const stackedSpells = (await rail.boundingBox())!
    expect(stackedSpells.x).toBeCloseTo(stackedSheet.x)
    expect(stackedMessages.x + stackedMessages.width).toBeCloseTo(stackedSheet.x + stackedSheet.width)
    expect(stackedSpells.width).toBeCloseTo(stackedSheet.width)
    expect(stackedMessages.y + stackedMessages.height).toBeLessThan(stackedSpells.y)
    expect(stackedSpells.y + stackedSpells.height).toBeLessThan(stackedSheet.y)

    await page.reload()
    await expect(rail).toBeVisible()
    await open.tap()
    await expect(stackedChoice).toBeChecked()
    await expect(panelWidth).toHaveValue('75')
    await previewSpellBar.uncheck()
    await expect(spellPreview).toBeHidden()
    await close.tap()
    await expect(rail).toBeVisible()
    await open.tap()
    await expect(previewSpellBar).toBeChecked()
    await editor.getByRole('tab', { name: 'Spells', exact: true }).tap()
    await editor.getByRole('checkbox', { name: 'Detach spell bar' }).check()
    await panels.tap()
    await expect(stackedChoice).toBeChecked()
    await expect(previewSpellBar).not.toBeChecked()
    await expect(spellPreview).toBeHidden()
    await previewSpellBar.check()
    await expect(spellPreview.getByTitle('Magic Dart')).toBeVisible()
    await close.tap()
    await expect(rail).toBeHidden()
    expect((await stats.boundingBox())!.width).toBeCloseTo(stackedWidth, 1)
    await open.tap()
    await expect(previewSpellBar).not.toBeChecked()
    await expect(spellPreview).toBeHidden()
  })

  test('places a full-width row above or below a pair in the preview and portrait HUD', smoke, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const rows = editor.getByRole('radio', { name: 'Rows', exact: true })
    const position = editor.getByRole('group', { name: 'Full-width row' })
    const characterPreview = editor.getByRole('group', { name: 'Character panel preview' })
    const messagePreview = editor.getByRole('group', { name: 'Message log preview' })
    const spellPreview = editor.getByRole('group', { name: 'Attached spell bar preview' })
    const character = page.locator('.hud .stats')
    const messages = page.locator('.hud .messages')
    const spellbar = page.locator('.hud > .spellbar')
    await expect(spellbar.getByRole('button', { name: /Foxfire/ })).toBeVisible()
    const fullWidth = (await character.boundingBox())!.width
    await open.tap()
    await editor.getByRole('tab', { name: 'Panels' }).tap()
    await rows.press('Space')
    await expect(position.getByRole('radio', { name: 'Bottom' })).toBeChecked()
    const previewCharacter = (await characterPreview.boundingBox())!
    const previewMessages = (await messagePreview.boundingBox())!
    const previewSpells = (await spellPreview.boundingBox())!
    expect(previewCharacter.x).toBeGreaterThan(previewMessages.x)
    expect(previewCharacter.y).toBeCloseTo(previewMessages.y, 1)
    expect(previewSpells.y).toBeGreaterThanOrEqual(previewCharacter.y + previewCharacter.height)
    expect(previewSpells.x + previewSpells.width).toBeCloseTo(previewCharacter.x + previewCharacter.width, 1)

    await position.getByRole('radio', { name: 'Top' }).press('Space')
    await characterPreview.scrollIntoViewIfNeeded()
    const source = (await characterPreview.boundingBox())!
    const destination = (await spellPreview.boundingBox())!
    const device = await page.context().newCDPSession(page)
    await page.clock.install()
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: source.x + source.width / 2, y: source.y + source.height / 2 }] })
    await page.clock.runFor(300)
    await expect(characterPreview).toHaveClass(/panel-dragging/)
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: destination.x + destination.width / 2, y: destination.y + destination.height / 2 }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const topCharacter = (await characterPreview.boundingBox())!
    const pairedSpells = (await spellPreview.boundingBox())!
    expect(topCharacter.y + topCharacter.height).toBeCloseTo(pairedSpells.y, 1)
    expect(topCharacter.x + topCharacter.width).toBeCloseTo(pairedSpells.x + pairedSpells.width, 1)
    await close.tap()
    await page.reload()
    await expect(spellbar.getByRole('button', { name: /Foxfire/ })).toBeVisible()
    const hudCharacter = (await character.boundingBox())!
    const hudMessages = (await messages.boundingBox())!
    const hudSpells = (await spellbar.boundingBox())!
    expect(hudCharacter.width).toBeCloseTo(fullWidth, 1)
    expect(hudSpells.width).toBeCloseTo((fullWidth - 8) / 2, 1)
    expect(hudCharacter.y + hudCharacter.height).toBeCloseTo(hudSpells.y, 1)
    expect(hudMessages.y).toBeCloseTo(hudSpells.y, 1)
    expect(hudMessages.x).toBeLessThan(hudSpells.x)
    await open.tap()
    await expect(rows).toBeChecked()
    await expect(position.getByRole('radio', { name: 'Top' })).toBeChecked()
    await characterPreview.press('Enter')
    await messagePreview.press('Enter')
    const wideMessages = (await messagePreview.boundingBox())!
    const pairedCharacter = (await characterPreview.boundingBox())!
    expect(wideMessages.width).toBeGreaterThan(pairedCharacter.width)
    expect(wideMessages.y + wideMessages.height).toBeLessThan(pairedCharacter.y)
  })

  test('can preview an attached spell bar before learning spells', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const panels = editor.getByRole('tab', { name: 'Panels' })
    const previewSpellBar = editor.getByRole('checkbox', { name: 'Preview spell bar' })
    const spellPreview = editor.getByRole('group', { name: 'Attached spell bar preview' })
    await open.tap()
    await panels.tap()
    await expect(previewSpellBar).toBeVisible()
    await expect(previewSpellBar).not.toBeChecked()
    await expect(spellPreview).toBeHidden()
    await previewSpellBar.check()
    const tiles = spellPreview.locator('.spell-tile')
    await expect(tiles).toHaveCount(5)
    expect(await tiles.evaluateAll(items => items.map(item => item.getAttribute('title')))).toEqual([
      'Foxfire', 'Scorch', 'Volatile Blastmotes', 'Inner Flame', 'Flame Wave',
    ])
    await previewSpellBar.uncheck()
    await expect(spellPreview).toBeHidden()
    await previewSpellBar.check()
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await expect(page.locator('.hud > .spellbar')).toBeHidden()
    await open.tap()
    await panels.tap()
    await expect(previewSpellBar).not.toBeChecked()
    await expect(spellPreview).toBeHidden()
  })

  test('resets panel defaults and disables reset when the tab matches them', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const reset = editor.getByRole('button', { name: 'Reset to defaults' })
    const character = editor.getByRole('group', { name: 'Character panel', exact: true })
    const log = editor.getByRole('group', { name: 'Message log', exact: true })
    const statsPreview = editor.getByRole('group', { name: 'Character panel preview' })
    const messagesPreview = editor.getByRole('group', { name: 'Message log preview' })
    const spellsPreview = editor.getByRole('group', { name: 'Attached spell bar preview' })
    const previewSpells = editor.getByRole('checkbox', { name: 'Preview spell bar' })
    const compact = editor.getByRole('checkbox', { name: 'Compact character panel' })
    const lines = log.getByRole('combobox', { name: 'Message lines' })
    const sliders = [
      [editor.getByRole('slider', { name: 'Panel area width' }), '70', '100'],
      [character.getByRole('slider', { name: 'Text size' }), '125', '100'],
      [character.getByRole('slider', { name: 'Width' }), '75', '100'],
      [character.getByRole('slider', { name: 'Height' }), '6', '0'],
      [log.getByRole('slider', { name: 'Text size' }), '80', '100'],
      [log.getByRole('slider', { name: 'Width' }), '80', '100'],
    ] as const
    await expect(page.locator('.hud > .spellbar')).toBeVisible()
    await open.tap()
    await editor.getByRole('tab', { name: 'Panels' }).tap()
    await expect(reset).toBeDisabled()
    await previewSpells.uncheck()
    await expect(reset).toBeEnabled()
    await previewSpells.check()
    await expect(reset).toBeDisabled()
    await editor.getByRole('radio', { name: 'Rows', exact: true }).press('Space')
    await statsPreview.press('Enter')
    await messagesPreview.press('Enter')
    await compact.check()
    await lines.selectOption('6')
    for (const [slider, value] of sliders) await slider.fill(value)
    await close.tap()

    await open.tap()
    await expect(reset).toBeEnabled()
    await previewSpells.uncheck()
    await reset.tap()
    await expect(reset).toBeDisabled()
    await expect(editor.getByRole('radio', { name: 'Stacked', exact: true })).toBeChecked()
    await expect(previewSpells).toBeChecked()
    await expect(compact).not.toBeChecked()
    await expect(lines).toHaveValue('0')
    for (const [slider, , value] of sliders) await expect(slider).toHaveValue(value)
    expect((await messagesPreview.boundingBox())!.y).toBeLessThan((await spellsPreview.boundingBox())!.y)
    expect((await spellsPreview.boundingBox())!.y).toBeLessThan((await statsPreview.boundingBox())!.y)
    await close.tap()
    await page.reload()
    await open.tap()
    await expect(reset).toBeDisabled()
  })

  test('holds panels to swap them and saves the compact sheet and message log dimensions', smoke, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 560 })
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    await expect(page.locator('.hud .spellbar').getByRole('button', { name: /Foxfire/ })).toBeVisible()
    const stats = page.locator('.hud .stats')
    const log = page.locator('.hud .messages')
    const fullStatsHeight = (await stats.boundingBox())!.height
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const panels = editor.getByRole('tab', { name: 'Panels' })
    const statPreview = editor.getByRole('group', { name: 'Character panel preview' })
    const logPreview = editor.getByRole('group', { name: 'Message log preview' })
    const count = editor.getByRole('combobox', { name: 'Message lines' })
    const compact = editor.getByRole('checkbox', { name: 'Compact character panel' })
    const logSettings = editor.getByRole('group', { name: 'Message log', exact: true })
    const logScale = logSettings.getByRole('slider', { name: 'Text size' })
    const logWidth = logSettings.getByRole('slider', { name: 'Width' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    await open.tap()
    await panels.tap()
    await editor.getByRole('radio', { name: 'Columns', exact: true }).press('Space')
    await statPreview.scrollIntoViewIfNeeded()
    const source = (await statPreview.boundingBox())!
    const destination = (await logPreview.boundingBox())!
    expect(source.x).toBeLessThan(destination.x)
    const device = await page.context().newCDPSession(page)
    await page.clock.install()
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: source.x + source.width / 2, y: source.y + source.height / 2 }] })
    await expect(statPreview).not.toHaveClass(/panel-dragging/)
    await page.clock.runFor(300)
    await expect(statPreview).toHaveClass(/panel-dragging/)
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: destination.x + destination.width / 2, y: destination.y + destination.height / 2 }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    expect((await statPreview.boundingBox())!.x).toBeGreaterThan((await logPreview.boundingBox())!.x)

    await expect(statPreview).toContainText('+0 staff')
    await compact.check()
    await expect(statPreview).toContainText('HP')
    await expect(statPreview).toContainText('AC')
    await expect(statPreview).not.toContainText('+0 staff')
    await statPreview.scrollIntoViewIfNeeded()
    await expect(statPreview.getByText('Fly', { exact: true })).toBeInViewport()
    await expect(statPreview.getByText('Regen', { exact: true })).toBeInViewport()
    await expect(count).toHaveValue('0')
    const previewLines = logPreview.locator('.line:not(.more)')
    const gameLines = log.locator('.line:not(.more)')
    await count.selectOption('6')
    await expect(previewLines).toHaveCount(6)
    const logHeight = (await logPreview.boundingBox())!.height
    await logScale.fill('80')
    await expect(previewLines).toHaveCount(6)
    expect((await logPreview.boundingBox())!.height).toBeLessThan(logHeight)
    const fullLog = (await logPreview.boundingBox())!
    const nativeWidth = () => logPreview.evaluate(el => parseFloat(getComputedStyle(el).width))
    const fullNativeWidth = await nativeWidth()
    const beforeResize = await previewLines.allTextContents()
    await expect(logWidth).toHaveValue('100')
    await logWidth.fill('65')
    await expect(previewLines).toHaveCount(6)
    const narrowLog = (await logPreview.boundingBox())!
    expect(await nativeWidth()).toBeCloseTo((fullNativeWidth - 8) * 0.65 + 8, 1)
    expect(narrowLog.height).toBeCloseTo(fullLog.height, 0)
    const sixLines = await previewLines.allTextContents()
    expect(sixLines).not.toEqual(beforeResize)
    await close.tap()

    await expect(gameLines).toHaveText(sixLines)
    expect(sixLines.every(line => line.trim() !== '')).toBe(true)
    expect((await stats.boundingBox())!.x).toBeGreaterThan((await log.boundingBox())!.x)
    expect((await log.boundingBox())!.width - 8).toBeCloseTo((await stats.boundingBox())!.width * 0.65, 1)
    expect((await stats.boundingBox())!.height).toBeLessThan(fullStatsHeight)
    await expect(stats).not.toContainText('+0 staff')
    await expect(stats.getByText('Fly', { exact: true })).toHaveCount(0)
    await open.tap()
    await expect(panels).toHaveAttribute('aria-selected', 'true')
    await expect(panels).toBeInViewport({ ratio: 1 })
    await expect(count).toHaveValue('6')
    await expect(logWidth).toHaveValue('65')
    await expect(compact).toBeChecked()
    expect((await statPreview.boundingBox())!.x).toBeGreaterThan((await logPreview.boundingBox())!.x)
    await count.selectOption('20')
    await logScale.fill('150')
    const largeScaleLines = await previewLines.allTextContents()
    expect(largeScaleLines.length).toBeGreaterThan(6)
    expect(largeScaleLines.length).toBeLessThan(20)
    await close.tap()
    await expect(gameLines).toHaveText(largeScaleLines)
    await open.tap()
    await logScale.fill('80')
    const smallScaleLines = await previewLines.allTextContents()
    expect(smallScaleLines.length).toBeGreaterThan(largeScaleLines.length)
    await close.tap()
    await expect(gameLines).toHaveText(smallScaleLines)

    await open.tap()
    await editor.getByRole('tab', { name: 'Size' }).tap()
    await close.tap()
    await page.reload()
    await open.tap()
    await expect(editor.getByRole('tab', { name: 'Size' })).toHaveAttribute('aria-selected', 'true')
    await panels.tap()
    await expect(logWidth).toHaveValue('65')
  })

  test('sizes and scrolls the character panel independently of the message log and spells', smoke, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 560 })
    await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ swipeToMove: true, touchPanelLayout: 'half' })))
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const stats = page.locator('.hud .stats')
    const log = page.locator('.hud .messages')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const statPreview = editor.getByRole('group', { name: 'Character panel preview' })
    const logPreview = editor.getByRole('group', { name: 'Message log preview' })
    const spellTrack = editor.getByRole('group', { name: 'Attached spell bar preview' }).locator('.spell-track')
    const characterSettings = editor.getByRole('group', { name: 'Character panel', exact: true })
    const characterScale = characterSettings.getByRole('slider', { name: 'Text size' })
    const characterWidth = characterSettings.getByRole('slider', { name: 'Width' })
    const characterHeight = characterSettings.getByRole('slider', { name: 'Height' })
    const messageScale = editor.getByRole('group', { name: 'Message log', exact: true }).getByRole('slider', { name: 'Text size' })
    const fontSize = (pane: Locator) => pane.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    const visibleRows = async (pane: Locator) => Math.round(((await pane.boundingBox())!.height - 4) / (await pane.locator('.line').first().boundingBox())!.height)
    const device = await page.context().newCDPSession(page)
    const swipe = async (pane: Locator, axis: 'x' | 'y') => {
      await pane.scrollIntoViewIfNeeded()
      const { x, y, width, height } = (await pane.boundingBox())!
      const touch = (offset: number) => ({ x: x + width * 0.8 - (axis === 'x' ? offset : 0), y: y + height * 0.8 - (axis === 'y' ? offset : 0) })
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch(0)] })
      for (let step = 1; step <= 5; step++) {
        await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(step * (axis === 'x' ? width : height) * 0.12)] })
      }
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect.poll(() => pane.evaluate((el, axis) => axis === 'x' ? el.scrollLeft : el.scrollTop, axis)).toBeGreaterThan(0)
    }
    const bar = page.locator('.hud .spellbar')
    await expect(bar.getByRole('button', { name: /Foxfire/ })).toBeVisible()
    const initialStatsFont = await fontSize(stats)
    const initialLogFont = await fontSize(log)
    const initialStatsWidth = (await stats.boundingBox())!.width
    const initialLogWidth = (await log.boundingBox())!.width
    const initialBarWidth = (await bar.boundingBox())!.width
    await open.tap()
    await editor.getByRole('tab', { name: 'Panels' }).tap()
    const initialPreviewStats = await fontSize(statPreview)
    const initialPreviewLog = await fontSize(logPreview)
    const previewWidth = (await statPreview.boundingBox())!.width
    const previewLogWidth = (await logPreview.boundingBox())!.width
    await expect(characterHeight).toHaveAttribute('aria-valuetext', 'Auto')
    await characterWidth.fill('70')
    expect((await statPreview.boundingBox())!.width).toBeCloseTo(previewWidth * 0.7, 1)
    expect((await logPreview.boundingBox())!.width).toBe(previewLogWidth)
    await characterHeight.fill('2')
    await expect(characterHeight).toHaveAttribute('aria-valuetext', '2 rows')
    expect(await visibleRows(statPreview)).toBe(2)
    await characterScale.fill('80')
    expect((await statPreview.boundingBox())!.width).toBeCloseTo(previewWidth * 0.7, 1)
    expect(await visibleRows(statPreview)).toBe(2)
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await expect.poll(() => fontSize(stats)).toBeCloseTo(initialStatsFont * 0.8)
    expect((await stats.boundingBox())!.width).toBeCloseTo(initialStatsWidth * 0.7, 1)
    expect(await visibleRows(stats)).toBe(2)

    await open.tap()
    await expect(characterWidth).toHaveValue('70')
    await expect(characterHeight).toHaveValue('2')
    await characterScale.fill('150')
    expect(await fontSize(statPreview)).toBeCloseTo(initialPreviewStats * 1.5)
    expect(await fontSize(logPreview)).toBe(initialPreviewLog)
    await messageScale.fill('130')
    expect(await fontSize(logPreview)).toBeCloseTo(initialPreviewLog * 1.3)
    expect(await fontSize(statPreview)).toBeCloseTo(initialPreviewStats * 1.5)
    await characterHeight.fill('16')
    const fittedRows = await visibleRows(statPreview)
    expect(fittedRows).toBeGreaterThan(2)
    expect(fittedRows).toBeLessThan(16)
    await expect(characterSettings.getByRole('status')).toHaveText(`Fits ${fittedRows} rows on this screen.`)
    await characterHeight.fill('3')
    await swipe(spellTrack, 'x')
    await swipe(statPreview, 'x')
    await swipe(statPreview, 'y')

    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await expect.poll(() => fontSize(stats)).toBeCloseTo(initialStatsFont * 1.5)
    await expect.poll(() => fontSize(log)).toBeCloseTo(initialLogFont * 1.3)
    expect((await stats.boundingBox())!.width).toBeCloseTo(initialStatsWidth * 0.7, 1)
    expect((await log.boundingBox())!.width).toBe(initialLogWidth)
    expect((await bar.boundingBox())!.width).toBe(initialBarWidth)
    expect(await visibleRows(stats)).toBe(3)
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const before = await sent()
    await swipe(stats, 'x')
    await swipe(stats, 'y')
    expect(await sent()).toEqual(before)
    await open.tap()
    await editor.getByRole('tab', { name: 'Panels' }).tap()
    await expect(characterScale).toHaveValue('150')
    await expect(characterWidth).toHaveValue('70')
    await expect(characterHeight).toHaveValue('3')
    await expect(messageScale).toHaveValue('130')
  })

  test('shows useful shortcuts by default, with extra actions behind the toggle', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    await open.tap()
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const showAll = editor.getByRole('checkbox', { name: 'Show all actions' })
    const search = editor.getByRole('searchbox')
    const actions = editor.getByRole('group', { name: 'Available actions' })
    const gold = actions.getByRole('button', { name: /^Shopping list & gold\b/ })
    await expect(showAll).not.toBeChecked()
    const makeNote = actions.getByRole('button', { name: /^Make a note\b/ })
    await search.fill('gold')
    await expect(gold).toBeVisible()
    await search.fill('note')
    await expect(actions.getByText('No matching actions.')).toBeVisible()
    await showAll.check()
    await expect(search).toHaveValue('note')
    await expect(makeNote).toBeVisible()
    await search.fill('gold')
    await expect(gold).toBeVisible()
    await search.fill('shopping list')
    await expect(gold).toBeVisible()

    await editor.getByRole('button', { name: 'Hold action', exact: true }).tap()
    await search.fill('note')
    await expect(makeNote).toBeVisible()
    await showAll.uncheck()
    await expect(makeNote).toHaveCount(0)
    await search.fill('gold')
    await expect(gold).toBeVisible()
    await showAll.check()
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await open.tap()
    await expect(showAll).not.toBeChecked()
  })

  test('keeps saved actions usable after removing redundant picker choices', smoke, async ({ page }) => {
    await page.addInitScript(() => {
      const key = 'orbrun.touch-layout.v1'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify([
        'CMD_PICKUP', 'interact', 'gear', 'escape', 'CMD_EXPLORE', 'CMD_AUTOFIGHT',
      ]))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const deck = page.locator('.command-deck')
    const open = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    await open.tap()
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const preview = editor.getByRole('group', { name: 'Button positions' })
    const actions = editor.getByRole('group', { name: 'Available actions' })
    const retired = /^(?:Pick up\b|Interact\b|Esc$|Exit map\b|Cancel Esc$|Close Esc$)/
    await expect(preview.getByRole('button', { name: 'Top left, Pick up' })).toBeVisible()
    await expect(preview.getByRole('button', { name: 'Top middle left, Interact' })).toBeVisible()
    await expect(preview.getByRole('button', { name: 'Top right, Esc' })).toBeVisible()
    await expect(actions.getByRole('button', { name: retired })).toHaveCount(0)
    await editor.getByRole('checkbox', { name: 'Show all actions' }).check()
    await expect(actions.getByRole('button', { name: retired })).toHaveCount(0)
    await editor.getByRole('button', { name: 'Hold action', exact: true }).tap()
    await expect(actions.getByRole('button', { name: retired })).toHaveCount(0)
    await editor.getByRole('button', { name: 'Tap action', exact: true }).tap()
    await preview.getByRole('button', { name: 'Top right, Esc' }).tap()
    await editor.getByRole('checkbox', { name: 'Show all actions' }).uncheck()
    await editor.getByRole('searchbox').fill('toggle autopickup')
    await actions.getByRole('button', { name: 'Toggle autopickup Ctrl-A' }).tap()
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await page.reload()
    await deck.getByRole('button', { name: 'Toggle autopickup', exact: true }).tap()
    await deck.getByRole('button', { name: 'Pick up', exact: true }).tap()
    await expect.poll(async () => (await result(page)).sent).toEqual([
      { msg: 'key', keycode: 1 }, { msg: 'input', text: ',' },
    ])
  })

  test('starts expanded with one empty shortcut and appends without shifting the other buttons', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    const add = slots.getByRole('button', { name: 'Add shortcut' })
    const list = slots.locator('.shortcut-drawer-list')
    const dialog = page.getByRole('dialog', { name: /^(Add shortcut|Configure shortcut)/ })
    const search = dialog.getByRole('searchbox')
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const device = await page.context().newCDPSession(page)
    const choose = async (query: string, action: RegExp) => {
      await search.fill(query)
      await dialog.getByRole('button', { name: action }).tap()
      await expect(dialog).toBeHidden()
    }
    const hold = async (button: Locator) => {
      const { x, y, width, height } = (await button.boundingBox())!
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
      await page.clock.runFor(450)
      await expect(dialog).toBeVisible()
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const rest = slots.getByRole('button', { name: 'Shortcut 1: Rest', exact: true })
    const gold = slots.getByRole('button', { name: 'Shortcut 2: Shopping list & gold', exact: true })
    const third = slots.getByRole('button', { name: 'Shortcut 3: Quaff', exact: true })
    const fourth = slots.getByRole('button', { name: 'Shortcut 4: Rest', exact: true })

    await expect(toggle).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const handle = (await toggle.boundingBox())!
    expect(page.viewportSize()!.width - (handle.x + handle.width)).toBeGreaterThanOrEqual(24)
    await expect(add).toBeInViewport({ ratio: 1 })
    await expect(list.getByRole('button')).toHaveCount(1)
    const firstBounds = (await add.boundingBox())!
    expect(firstBounds.y).toBeCloseTo(handle.y + handle.height + 4)
    await add.tap()
    await choose('rest', /^Rest 5$/)
    await expect(list.getByRole('button')).toHaveCount(2)
    expect(await rest.boundingBox()).toEqual(firstBounds)
    expect(await sent()).toEqual([])
    await rest.tap()
    const restKey = { msg: 'key', keycode: Keys.CK_SHIFT_CLEAR }
    await expect.poll(sent).toEqual([restKey])

    const secondBounds = await add.boundingBox()
    await add.tap()
    await dialog.getByRole('checkbox', { name: 'Show all actions' }).check()
    await choose('gold', /^Shopping list & gold\b/)
    expect(await gold.boundingBox()).toEqual(secondBounds)
    const thirdBounds = await add.boundingBox()
    await add.tap()
    await choose('quaff', /^Quaff\b/)
    expect(await third.boundingBox()).toEqual(thirdBounds)
    for (const button of [rest, gold, third]) await expect(button).toBeInViewport({ ratio: 1 })
    await expect(add).not.toBeInViewport()
    expect(await rest.boundingBox()).toEqual(firstBounds)
    expect(await gold.boundingBox()).toEqual(secondBounds)

    await add.scrollIntoViewIfNeeded()
    const fourthBounds = await add.boundingBox()
    const goldBeforeAdding = await gold.boundingBox()
    const thirdBeforeAdding = await third.boundingBox()
    await add.tap()
    await choose('rest', /^Rest 5$/)
    expect(await fourth.boundingBox()).toEqual(fourthBounds)
    expect(await gold.boundingBox()).toEqual(goldBeforeAdding)
    expect(await third.boundingBox()).toEqual(thirdBeforeAdding)
    await expect(list.getByRole('button').last()).toHaveAccessibleName('Add shortcut')
    const scroll = (await list.boundingBox())!
    const touchPoint = { x: scroll.x + scroll.width / 2, y: scroll.y + 14 }
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touchPoint] })
    for (const dy of [18, 35, 60, 85]) {
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...touchPoint, y: touchPoint.y + dy }] })
    }
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(rest).toBeInViewport({ ratio: 1 })
    await expect(fourth).not.toBeInViewport()
    expect(await sent()).toEqual([restKey])

    await hold(rest)
    await expect(dialog.getByRole('button', { name: 'Rest Selected' })).toBeDisabled()
    await choose('quaff', /^Quaff\b/)
    const quaff = slots.getByRole('button', { name: 'Shortcut 1: Quaff' })
    expect(await quaff.boundingBox()).toEqual(firstBounds)
    await hold(quaff)
    await dialog.getByRole('button', { name: 'Unmap shortcut' }).tap()
    await expect(list.getByRole('button')).toHaveCount(4)
    await expect(list.getByRole('button').last()).toHaveAccessibleName('Add shortcut')
    expect(await sent()).toEqual([restKey])

    await page.reload()
    const saved = slots.getByRole('button', { name: 'Shortcut 1: Shopping list & gold' })
    await expect(saved).toBeInViewport({ ratio: 1 })
    await saved.tap()
    await expect.poll(sent).toEqual([{ msg: 'input', text: '$' }])
  })

  test('drags the toggle past the dungeon without scrolling the page and remembers the drop', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    const add = slots.getByRole('button', { name: 'Add shortcut' })
    const device = await page.context().newCDPSession(page)
    const pageScroll = () => page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.scrollingElement!
      return [scrollWidth, scrollHeight, window.scrollX, window.scrollY]
    })
    const dragToggle = async (target: { x: number; y: number }) => {
      const { x, y, width, height } = (await toggle.boundingBox())!
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] })
      const moved = (await toggle.boundingBox())!
      expect(moved.x + moved.width / 2).toBeCloseTo(target.x)
      expect(moved.y + moved.height / 2).toBeCloseTo(target.y)
      await page.clock.runFor(450)
      await expect(page.getByRole('dialog', { name: 'Edit touch layout' })).toBeHidden()
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      return moved
    }

    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const originalScroll = await pageScroll()
    const systemMenu = page.getByRole('button', { name: 'Open system menu', exact: true })
    await expect(systemMenu).toBeVisible()
    const corner = (await systemMenu.boundingBox())!
    await dragToggle({ x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 })
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const closed = await dragToggle({ x: 300, y: 200 })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    await device.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: closed.x + closed.width / 2, y: closed.y + closed.height / 2 }],
    })
    await page.clock.runFor(450)
    await expect(editor.getByRole('tab', { name: 'Drawer', selected: true })).toBeFocused()
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(editor.getByRole('tabpanel', { name: 'Drawer' })).toBeVisible()
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(slots).toHaveCSS('transform', 'none')
    await expect(add).toBeInViewport({ ratio: 1 })
    expect(await toggle.boundingBox()).toEqual(closed)

    const bottom = page.viewportSize()!.height - 13
    const atEdge = await dragToggle({ x: 22, y: bottom })
    expect(await pageScroll()).toEqual(originalScroll)
    await expect(add).not.toBeInViewport()
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(await toggle.boundingBox()).toEqual(atEdge)
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const moved = await dragToggle({ x: 22, y: 170 })
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(add).toBeInViewport({ ratio: 1 })
    expect(await pageScroll()).toEqual(originalScroll)
    expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual([])

    await toggle.tap()
    await expect(slots).toBeHidden()
    await page.reload()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(add).toBeInViewport({ ratio: 1 })
    expect(await toggle.boundingBox()).toEqual(moved)
  })

  test('keeps the shortcut drawer open at its saved position while its toggle is hidden', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const add = page.getByRole('group', { name: 'Canvas shortcuts' }).getByRole('button', { name: 'Add shortcut' })
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const hideToggle = editor.getByRole('checkbox', { name: 'Hide open/close toggle' })
    const previewToggle = editor.getByRole('button', { name: 'Preview shortcuts' })
    const previewAdd = editor.getByRole('group', { name: 'Shortcut order' }).getByRole('button', { name: 'Add shortcut' })

    await expect(add).toBeVisible()
    const position = await add.boundingBox()
    await toggle.tap()
    await expect(add).toBeHidden()
    await edit.tap()
    await editor.getByRole('tab', { name: 'Drawer', exact: true }).tap()
    await previewToggle.tap()
    await expect(previewAdd).toBeHidden()
    await hideToggle.check()
    await expect(previewToggle).toBeHidden()
    await expect(previewAdd).toBeVisible()
    await close.tap()
    await expect(toggle).toBeHidden()
    await expect(add).toBeVisible()
    expect(await add.boundingBox()).toEqual(position)
    await add.press('Escape')
    await expect(add).toBeVisible()

    await page.reload()
    await expect(add).toBeVisible()
    await expect(toggle).toBeHidden()
    await edit.tap()
    await editor.getByRole('tab', { name: 'Drawer', exact: true }).tap()
    await expect(hideToggle).toBeChecked()
    await hideToggle.uncheck()
    await close.tap()
    await expect(toggle).toBeVisible()
    await toggle.tap()
    await expect(add).toBeHidden()
  })

  test('reorders shortcuts and moves and toggles the drawer preview without shifting the editor', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.addInitScript(() => {
      const key = 'orbrun.portrait-shortcuts.v1'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(['CMD_REST', 'CMD_QUAFF', 'CMD_DISPLAY_MAP']))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const preview = editor.getByRole('group', { name: 'Shortcut order' })
    const stage = editor.locator('.drawer-preview')
    const rail = stage.locator('.shortcut-drawer-panel')
    const previewToggle = editor.getByRole('button', { name: 'Preview shortcuts' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const showAdd = editor.getByRole('checkbox', { name: 'Always show Add' })
    const labels = (scope: Locator) => scope.locator('.drawer-shortcut').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))
    const center = async (button: Locator) => {
      const box = (await button.boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    await expect(toggle).toBeVisible()
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const before = await sent()
    await toggle.press('Shift+Enter')
    await expect(editor.getByRole('tab', { name: 'Drawer', selected: true })).toBeFocused()
    await expect.poll(() => labels(preview)).toEqual(['Rest', 'Quaff', 'Map'])
    const previewAdd = rail.locator('.shortcut-drawer-add')
    await expect(preview.getByRole('button').last()).toHaveAccessibleName('Add shortcut')
    await expect(previewAdd).not.toBeInViewport()
    await editor.getByRole('combobox', { name: 'Direction' }).selectOption('Left')
    const rest = await center(preview.getByRole('button', { name: 'Rest' }))
    const map = await center(preview.getByRole('button', { name: 'Map' }))
    expect(rest.x).toBeGreaterThan(map.x)
    const device = await page.context().newCDPSession(page)
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [rest] })
    await page.clock.runFor(300)
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [map] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => labels(preview)).toEqual(['Quaff', 'Map', 'Rest'])
    await preview.getByRole('button', { name: 'Quaff' }).press('Enter')
    await preview.getByRole('button', { name: 'Map' }).press('Enter')
    await expect.poll(() => labels(preview)).toEqual(['Map', 'Quaff', 'Rest'])

    const initialStage = (await stage.boundingBox())!
    const trash = (await editor.getByRole('button', { name: 'Remove shortcut' }).boundingBox())!
    expect(initialStage.x + initialStage.width - trash.x - trash.width).toBeCloseTo(7, 0)
    expect(initialStage.y + initialStage.height - trash.y - trash.height).toBeCloseTo(7, 0)
    const initialControls = await showAdd.boundingBox()
    const initialToggle = await center(previewToggle)
    await previewToggle.tap()
    await expect(previewToggle).toHaveAttribute('aria-expanded', 'false')
    await expect(rail).toHaveAttribute('inert', '')
    await expect(rail).toBeHidden()
    await expect(previewAdd).toBeDisabled()
    expect(await stage.boundingBox()).toEqual(initialStage)
    expect(await showAdd.boundingBox()).toEqual(initialControls)

    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [initialToggle] })
    await device.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: initialStage.x + initialStage.width + 10, y: initialToggle.y - 30 }],
    })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const moved = (await previewToggle.boundingBox())!
    expect(moved.x).toBeGreaterThan(initialToggle.x)
    expect(moved.x + moved.width).toBeLessThan(initialStage.x + initialStage.width)
    expect(moved.y + moved.height / 2).toBeCloseTo(initialToggle.y - 30, 0)
    await expect(previewToggle).toHaveAttribute('aria-expanded', 'false')
    await previewToggle.press('Enter')
    await expect(previewToggle).toHaveAttribute('aria-expanded', 'true')
    await expect(rail).not.toHaveAttribute('inert', '')
    await expect(previewAdd).toBeEnabled()
    expect(await stage.boundingBox()).toEqual(initialStage)
    expect(await showAdd.boundingBox()).toEqual(initialControls)

    await showAdd.uncheck()
    await expect(previewAdd).toBeHidden()
    await close.tap()
    expect(await sent()).toEqual(before)
    const reordered = ['Shortcut 1: Map', 'Shortcut 2: Quaff', 'Shortcut 3: Rest']
    await expect.poll(() => labels(slots)).toEqual(reordered)
    await expect(slots.getByRole('button', { name: 'Add shortcut' })).toBeHidden()

    await page.reload()
    await expect(slots.getByRole('button', { name: 'Add shortcut' })).toBeHidden()
    await expect.poll(() => labels(slots)).toEqual(reordered)
    await toggle.press('Shift+Enter')
    await expect(showAdd).not.toBeChecked()
    await showAdd.check()
    await close.tap()
    await expect(slots.getByRole('button', { name: 'Add shortcut' })).toBeVisible()
  })

  test('shows Add in an unused visible slot even when Always show Add is off', smoke, async ({ page }) => {
    await page.addInitScript(() => {
      const key = 'orbrun.portrait-shortcuts.v1'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(['CMD_REST', 'CMD_QUAFF']))
      localStorage.setItem('orbrun.settings', JSON.stringify({ shortcutDrawerShowAdd: false, shortcutDrawerVisibleCount: 3 }))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const drawer = page.getByRole('group', { name: 'Canvas shortcuts' })
    const add = drawer.getByRole('button', { name: 'Add shortcut' })
    await expect(add).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Shortcuts', exact: true }).press('Shift+Enter')

    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const preview = editor.getByRole('group', { name: 'Shortcut order' })
    const previewAdd = preview.getByRole('button', { name: 'Add shortcut' })
    const visibleCount = editor.getByRole('combobox', { name: 'Visible buttons' })
    const picker = page.getByRole('dialog', { name: 'Add shortcut' })
    await expect(editor.getByRole('checkbox', { name: 'Always show Add' })).not.toBeChecked()
    await expect(preview.getByRole('button').last()).toHaveAccessibleName('Add shortcut')
    await visibleCount.selectOption('2')
    await expect(previewAdd).toBeHidden()
    await visibleCount.selectOption('3')
    await previewAdd.tap()
    await picker.getByRole('searchbox').fill('memorise')
    await picker.getByRole('button', { name: 'Memorise spell M', exact: true }).tap()
    await expect(previewAdd).toBeHidden()
    await preview.getByRole('button', { name: 'Memorise spell' }).tap()
    await editor.getByRole('button', { name: 'Remove shortcut' }).tap()
    await expect(previewAdd).toBeInViewport({ ratio: 1 })
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()

    await add.tap()
    await picker.getByRole('searchbox').fill('memorise')
    await picker.getByRole('button', { name: 'Memorise spell M', exact: true }).tap()
    await expect(add).toBeHidden()
    await drawer.getByRole('button', { name: 'Shortcut 3: Memorise spell' }).press('Shift+Enter')
    await page.getByRole('dialog', { name: 'Configure shortcut 3' }).getByRole('button', { name: 'Unmap shortcut' }).tap()
    await expect(add).toBeInViewport({ ratio: 1 })
  })

  test('fits the vertical preview and saves shortcuts added or dragged to the trash', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.addInitScript(() => {
      const key = 'orbrun.portrait-shortcuts.v1'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify([
        'CMD_REST', 'CMD_QUAFF', 'CMD_DISPLAY_MAP', 'CMD_DISPLAY_SKILLS', 'CMD_EXPLORE', 'CMD_AUTOFIGHT', 'gear', 'CMD_LOOK_AROUND',
      ]))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    await toggle.press('Shift+Enter')
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const preview = editor.getByRole('group', { name: 'Shortcut order' })
    const stage = editor.locator('.drawer-preview')
    const direction = editor.getByRole('combobox', { name: 'Direction' })
    const previewToggle = editor.getByRole('button', { name: 'Preview shortcuts' })
    const trash = editor.getByRole('button', { name: 'Remove shortcut' })
    const add = preview.getByRole('button', { name: 'Add shortcut' })
    const center = async (button: Locator) => {
      const box = (await button.boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const shortHeight = (await stage.boundingBox())!.height
    await expect(preview.getByRole('button').last()).toHaveAccessibleName('Add shortcut')
    await expect(add).not.toBeInViewport()
    await editor.getByRole('combobox', { name: 'Visible buttons' }).selectOption('8')
    for (const side of ['Up', 'Down']) {
      await direction.selectOption(side)
      await stage.scrollIntoViewIfNeeded()
      await expect.poll(async () => (await stage.boundingBox())!.height).toBeGreaterThan(shortHeight)
      for (const button of await preview.locator('.drawer-shortcut').all()) await expect(button).toBeInViewport({ ratio: 1 })
      await expect(add).not.toBeInViewport()
      const first = await center(preview.getByRole('button', { name: 'Rest' }))
      const last = await center(preview.getByRole('button', { name: 'Examine' }))
      expect((last.y - first.y) * (side === 'Up' ? -1 : 1)).toBeGreaterThan(0)
    }
    const device = await page.context().newCDPSession(page)
    const start = await center(previewToggle)
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + 20, y: start.y + 100 }] })
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const moved = await center(previewToggle)
    expect(moved.x).toBeGreaterThan(start.x)
    expect(moved.y).toBeLessThan(start.y + 100)
    await expect(add).not.toBeInViewport()
    await expect(preview.getByRole('button', { name: 'Examine' })).toBeInViewport({ ratio: 1 })

    await add.scrollIntoViewIfNeeded()
    await expect(add).toBeInViewport({ ratio: 1 })
    await add.press('Enter')
    const picker = page.getByRole('dialog', { name: 'Add shortcut' })
    await expect(picker).toBeVisible()
    await picker.getByRole('searchbox').fill('memorise')
    await picker.getByRole('button', { name: 'Memorise spell M', exact: true }).tap()
    await expect(picker).toBeHidden()
    await expect(preview.getByRole('button', { name: 'Memorise spell' })).toBeVisible()
    await expect(preview.getByRole('button').nth(8)).toHaveAccessibleName('Memorise spell')
    await expect(preview.getByRole('button').last()).toHaveAccessibleName('Add shortcut')

    const map = preview.getByRole('button', { name: 'Map', exact: true })
    await map.scrollIntoViewIfNeeded()
    await expect(trash).toBeDisabled()
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await center(map)] })
    await page.clock.runFor(300)
    await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [await center(trash)] })
    await expect(trash).toHaveAttribute('data-drop-target', '')
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(map).toHaveCount(0)
    await expect(trash).not.toHaveAttribute('data-drop-target', '')
    await expect(editor.getByText('In game, hold a shortcut to change or unmap it.')).toBeAttached()
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()

    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    await page.reload()
    await expect(slots.getByRole('button', { name: /Memorise spell/ })).toBeAttached()
    await expect(slots.getByRole('button', { name: /: Map$/ })).toHaveCount(0)
  })

  test('shares the drawer direction and visible count while opening from a stationary toggle', smoke, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => {
      localStorage.setItem('orbrun.portrait-shortcuts.v1', JSON.stringify(['CMD_REST', 'CMD_QUAFF', 'CMD_LIST_GOLD', 'CMD_REST']))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const drawerTab = editor.getByRole('tab', { name: 'Drawer', exact: true })
    const select = editor.getByRole('combobox', { name: 'Direction' })
    const visibleCount = editor.getByRole('combobox', { name: 'Visible buttons' })
    const toggleSize = editor.getByRole('slider', { name: 'Toggle size' })
    const previewToggle = editor.getByRole('button', { name: 'Preview shortcuts' })
    const sizeSlider = editor.getByRole('slider', { name: 'Button size' })
    const spacingSlider = editor.getByRole('slider', { name: 'Spacing' })
    const backgroundSlider = editor.getByRole('slider', { name: 'Background opacity' })
    const contentSlider = editor.getByRole('slider', { name: 'Icon and text opacity' })
    const close = editor.getByRole('button', { name: 'Close layout editor' })
    const arrow = () => toggle.evaluate(button => Number.parseFloat(getComputedStyle(button, '::after').rotate) % 360)
    const testOpening = async (axis: 'x' | 'y', sign: number, angle: number, count: number) => {
      await expect(toggle).toBeVisible()
      const handle = (await toggle.boundingBox())!
      await toggle.tap()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      expect(await toggle.boundingBox()).toEqual(handle)
      expect(await arrow()).toBe(angle)
      await toggle.tap()
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      const buttons = slots.getByRole('button')
      for (let index = 0; index < count; index++) await expect(buttons.nth(index)).toBeInViewport({ ratio: 1 })
      await expect(buttons.nth(count)).not.toBeInViewport()
      expect(await arrow()).toBe((angle + 180) % 360)
      expect(await toggle.boundingBox()).toEqual(handle)
      const first = (await buttons.first().boundingBox())!
      const second = (await buttons.nth(1).boundingBox())!
      expect((second[axis] - first[axis]) * sign).toBeGreaterThan(0)
      const panel = (await slots.boundingBox())!
      const size = axis === 'x' ? 'width' : 'height'
      if (sign > 0) expect(handle[axis] + handle[size] + 4).toBeCloseTo(panel[axis])
      else expect(panel[axis] + panel[size] + 4).toBeCloseTo(handle[axis])
    }

    await testOpening('y', 1, 315, 3)
    await openTouchHudSettings(page)
    const settings = page.getByRole('dialog', { name: 'Interface settings' })
    const next = settings.getByRole('button', { name: 'Shortcut drawer direction next', exact: true })
    await next.tap()
    const countSlider = settings.getByRole('slider', { name: 'Visible shortcut buttons', exact: true })
    await countSlider.fill('1')
    await settings.getByRole('button', { name: 'Edit touch layout', exact: true }).tap()
    await editor.getByRole('tab', { name: 'Tiles', exact: true }).press('End')
    const panelsTab = editor.getByRole('tab', { name: 'Panels', exact: true })
    await expect(panelsTab).toBeFocused()
    await panelsTab.press('ArrowLeft')
    const spellTab = editor.getByRole('tab', { name: 'Spells', exact: true })
    await expect(spellTab).toBeFocused()
    await spellTab.press('ArrowLeft')
    await expect(drawerTab).toBeFocused()
    await expect(select).toHaveValue('Up')
    await expect(visibleCount).toHaveValue('2')
    await select.selectOption('Right')
    await visibleCount.selectOption('4')
    await expect(toggleSize).toHaveValue('100')
    await expect(previewToggle).toHaveCSS('width', '24px')
    await toggleSize.fill('175')
    await expect(previewToggle).toHaveCSS('width', '42px')
    await expect(previewToggle).toHaveCSS('height', '42px')
    await sizeSlider.fill('75')
    await spacingSlider.fill('10')
    await expect(backgroundSlider).toHaveValue('80')
    await expect(contentSlider).toHaveValue('100')
    await backgroundSlider.fill('35')
    await contentSlider.fill('80')
    await close.tap()
    await expect(settings.getByRole('button', { name: 'Shortcut drawer direction: Right. Advance value' })).toBeVisible()
    await expect(countSlider).toHaveAttribute('aria-valuetext', '4')
    await page.reload()
    await expect(toggle).toHaveCSS('width', '42px')
    await expect(toggle).toHaveCSS('height', '42px')
    await testOpening('x', 1, 225, 4)
    const first = (await slots.getByRole('button').first().boundingBox())!
    const second = (await slots.getByRole('button').nth(1).boundingBox())!
    expect(first.width).toBe(33)
    expect(second.x - (first.x + first.width)).toBe(10)
    const firstButton = slots.getByRole('button').first()
    await expect(firstButton).toHaveCSS('background-color', 'rgba(10, 10, 14, 0.35)')
    await expect(firstButton.locator('.label')).toHaveCSS('opacity', '0.8')
    await expect(firstButton.locator('canvas, svg, .shortcut-icon')).toHaveCSS('opacity', '0.8')
    for (const [value, axis, sign, angle] of [['Left', 'x', -1, 45], ['Up', 'y', -1, 135]] as const) {
      await edit.tap()
      await drawerTab.tap()
      await select.selectOption(value)
      await close.tap()
      await testOpening(axis, sign, angle, 4)
    }
    await edit.tap()
    await drawerTab.tap()
    await editor.getByRole('button', { name: 'Reset to defaults', exact: true }).tap()
    await expect(select).toHaveValue('Down')
    await expect(visibleCount).toHaveValue('3')
    await expect(toggleSize).toHaveValue('100')
    await expect(sizeSlider).toHaveValue('100')
    await expect(spacingSlider).toHaveValue('4')
    await expect(backgroundSlider).toHaveValue('80')
    await expect(contentSlider).toHaveValue('100')
    await close.tap()
    await expect(toggle).toHaveCSS('width', '24px')
    await testOpening('y', 1, 315, 3)
    await expect(firstButton).toHaveCSS('background-color', 'rgba(10, 10, 14, 0.8)')
    await expect(firstButton.locator('.label')).toHaveCSS('opacity', '1')
  })

  test('keeps the action list scroll position when assigning actions and switching tiles', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    await page.getByRole('button', { name: 'Edit touch layout', exact: true }).tap()
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const actions = editor.getByRole('group', { name: 'Available actions' })
    const findDown = actions.getByRole('button', { name: 'Find down >', exact: true })
    await findDown.scrollIntoViewIfNeeded()
    const scrollTop = () => actions.evaluate(el => el.scrollTop)
    const position = await scrollTop()
    expect(position).toBeGreaterThan(0)

    await findDown.tap()
    await expect(editor.getByRole('button', { name: 'Top left, Find down', exact: true })).toBeVisible()
    expect(await scrollTop()).toBe(position)

    const nextTile = editor.getByRole('button', { name: 'Top middle left, Map', exact: true })
    await nextTile.tap()
    await expect(nextTile).toHaveAttribute('aria-pressed', 'true')
    expect(await scrollTop()).toBe(position)

    const hold = editor.getByRole('button', { name: 'Hold action', exact: true })
    await hold.tap()
    await expect(hold).toHaveAttribute('aria-pressed', 'true')
    expect(await scrollTop()).toBe(position)
  })

  test('uses default and saved hold actions once, and cancels without tapping', smoke, async ({ page }) => {
    await page.clock.install()
    const device = await page.context().newCDPSession(page)
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const deck = page.locator('.touchbar.command-deck')
    const tile = (name: string) => deck.getByRole('button', { name, exact: true })
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const mapState = (state: typeof UiState.NORMAL | typeof UiState.VIEW_MAP) => page.evaluate(state => window.__orbrunMapLifecycle.receive({ msg: 'ui_state', state }), state)
    const press = async (button: Locator) => {
      const box = (await button.boundingBox())!
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] })
    }
    const release = (type: 'touchEnd' | 'touchCancel' = 'touchEnd') => device.send('Input.dispatchTouchEvent', { type, touchPoints: [] })
    const explore = tile('Explore')
    const map = { msg: 'input', text: 'X' }
    await expect(explore).toHaveAccessibleDescription('Hold for Map')
    await explore.tap()
    const autoExplore = { msg: 'input', text: 'o' }
    expect(await sent()).toEqual([autoExplore])
    await press(explore)
    await page.clock.runFor(500)
    expect(await sent()).toEqual([autoExplore, map])
    await mapState(UiState.VIEW_MAP)
    await expect(page.locator('.touchbar.split').getByRole('button', { name: 'Forget map', exact: true })).toBeVisible()
    await release()
    expect(await sent()).toEqual([autoExplore, map])
    await mapState(UiState.NORMAL)

    await page.getByRole('button', { name: 'Edit touch layout', exact: true }).tap()
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    const button = (name: string) => editor.getByRole('button', { name, exact: true })
    await button('Top left, Skills').tap()
    await button('Hold action').tap()
    await page.setViewportSize({ width: 740, height: 265 })
    await editor.getByRole('searchbox').fill('Rest')
    await editor.getByRole('button', { name: /^Rest\b/ }).tap()
    await page.setViewportSize({ width: 390, height: 735 })
    await expect(button('Top left, Skills')).toHaveAccessibleDescription('Hold for Rest')
    await button('Bottom left, Explore').tap()
    await button('No hold action').tap()
    await button('Save as preset…').tap()
    await editor.getByRole('textbox', { name: 'Preset name' }).fill('Hold shortcuts')
    await button('Save preset').tap()
    const presets = editor.getByRole('combobox', { name: 'Layout preset' })
    await presets.selectOption('Default')
    await expect(button('Bottom left, Explore')).toHaveAccessibleDescription('Hold for Map')
    await presets.selectOption({ label: 'Hold shortcuts' })
    await button('Close layout editor').tap()

    await page.reload()
    await expect(explore).not.toHaveAccessibleDescription('Hold for Map')
    const skills = tile('Skills')
    await expect(skills).toHaveAccessibleDescription('Hold for Rest')
    await press(skills)
    await release('touchCancel')
    await page.clock.runFor(500)
    expect(await sent()).toEqual([])
    await press(skills)
    await page.clock.runFor(500)
    const rest = { msg: 'key', keycode: Keys.CK_SHIFT_CLEAR }
    expect(await sent()).toEqual([rest])
    await release()
    expect(await sent()).toEqual([rest])
  })

  test('defaults to taller controls only when portrait has room and preserves a saved height', smoke, async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const compass = page.locator('.touchbar.split').getByRole('button', { name: 'Northwest', exact: true })
    const rowHeight = () => compass.boundingBox().then(box => box?.height)
    const tall = { width: 390, height: 735 }
    await expect.poll(rowHeight).toBeCloseTo(44 * 1.4, 1)
    for (const viewport of [{ width: 320, height: 560 }, { width: 944, height: 735 }]) {
      await page.setViewportSize(viewport)
      await expect.poll(rowHeight).toBe(44)
    }
    await page.setViewportSize(tall)
    await expect.poll(rowHeight).toBeCloseTo(44 * 1.4, 1)
    await openHudSettings(page)
    const height = page.getByRole('slider', { name: 'Button height', exact: true })
    await expect(height).toHaveAttribute('aria-valuetext', 'Auto')
    await height.press('ArrowRight')
    await expect(height).toHaveAttribute('aria-valuetext', '100%')
    await page.reload()
    await expect.poll(rowHeight).toBe(44)
    await openHudSettings(page)
    await page.getByRole('button', { name: 'Reset Button height to default' }).click()
    await expect(height).toHaveAttribute('aria-valuetext', 'Auto')
    await page.reload()
    await expect.poll(rowHeight).toBeCloseTo(44 * 1.4, 1)
  })

  test('maximum control height persists and the size preview matches the deck in both orientations', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const controls = page.locator('.touchbar.split')
    const button = (name: string) => controls.getByRole('button', { name, exact: true })
    await expect(button('Northwest')).toBeVisible()
    await openHudSettings(page)
    const height = page.getByRole('slider', { name: 'Button height', exact: true })
    await height.press('End')
    await expect(height).toHaveAttribute('aria-valuetext', '200%')
    await page.reload()
    for (const viewport of [{ width: 405, height: 803 }, { width: 944, height: 481 }, { width: 740, height: 240 }]) {
      await page.setViewportSize(viewport)
      if (viewport.width > viewport.height) await expect(controls).toHaveClass(/landscape/)
      const short = viewport.height === 240
      await expect.poll(async () => (await button('Northwest').boundingBox())?.height).toBe(short ? 44 : 88)
      const compass = (await button('Northwest').boundingBox())!
      const skills = (await button('Skills').boundingBox())!
      const fight = (await button('Fight').boundingBox())!
      expect(skills.height).toBe(compass.height)
      expect(skills.y).toBe(compass.y)
      expect(fight.height).toBe(2 * skills.height + 4)
      expect(fight.y + fight.height).toBeLessThanOrEqual(viewport.height)

      await page.getByRole('button', { name: 'Edit touch layout', exact: true }).tap()
      const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
      await dialog.getByRole('tab', { name: 'Size' }).tap()
      await expect(dialog.getByRole('slider', { name: 'Button height' })).toHaveAttribute('aria-valuetext', '200%')
      const small = (await dialog.locator('.movement-bank i').first().boundingBox())!
      const large = (await dialog.locator('.size-bank:not(.movement-bank) i').last().boundingBox())!
      const scale = small.width / compass.width
      expect(small.height).toBeCloseTo(compass.height * scale, 0)
      expect(large.width).toBeCloseTo(fight.width * scale, 0)
      expect(large.height).toBeCloseTo(fight.height * scale, 0)
      await dialog.getByRole('button', { name: 'Close layout editor' }).tap()
    }
  })

  test('swaps the D-pad and action grid in the preview and saves their positions across rotation', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const controls = page.locator('.touchbar.command-deck')
    const button = (name: string) => controls.getByRole('button', { name, exact: true })
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const openSize = async () => {
      await page.getByRole('button', { name: 'Edit touch layout', exact: true }).tap()
      await dialog.getByRole('tab', { name: 'Size' }).tap()
    }
    const swap = dialog.getByRole('checkbox', { name: 'Swap D-pad and actions' })
    const close = dialog.getByRole('button', { name: 'Close layout editor' })
    const order = () => controls.getByRole('button', { name: /^(Northwest|Northeast|Skills|Examine)$/ }).evaluateAll(buttons => {
      const bounds = new Map(buttons.map(el => [el.getAttribute('aria-label'), el.getBoundingClientRect()]))
      const nw = bounds.get('Northwest'), ne = bounds.get('Northeast')
      const skills = bounds.get('Skills'), examine = bounds.get('Examine')
      if (!nw || !ne || !skills || !examine) return null
      return {
        movementOrdered: nw.left < ne.left,
        actionsOrdered: skills.left < examine.left,
        actionsOnLeft: examine.right <= nw.left,
        movementOnLeft: ne.right <= skills.left,
      }
    })
    const expectOrder = (swapped: boolean) => expect.poll(order).toEqual({
      movementOrdered: true, actionsOrdered: true, actionsOnLeft: swapped, movementOnLeft: !swapped,
    })
    await openSize()
    await expect(swap).not.toBeChecked()
    await swap.check()
    const movement = (await dialog.locator('.movement-bank').boundingBox())!
    const actions = (await dialog.locator('.size-bank:not(.movement-bank)').boundingBox())!
    expect(actions.x + actions.width).toBeLessThanOrEqual(movement.x)
    expect(actions.y).toBe(movement.y)
    await close.tap()
    await expectOrder(true)
    await page.setViewportSize({ width: 979, height: 883 })
    await page.reload()
    await expectOrder(true)
    await button('Northwest').tap()
    await button('Gear').tap()
    await expect.poll(async () => (await result(page)).sent.slice(-2)).toEqual([
      { msg: 'input', text: 'y' }, { msg: 'input', text: 'i' },
    ])
    await openSize()
    await expect(swap).toBeChecked()
    await dialog.getByRole('button', { name: 'Reset to defaults' }).tap()
    await expect(swap).not.toBeChecked()
    await close.tap()
    await expectOrder(false)
  })

  test('shares control size between the editor and Interface settings across rotation', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const controls = page.locator('.touchbar.command-deck')
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const size = dialog.getByRole('tab', { name: 'Size' })
    const movement = 'D-pad width', actions = 'Action grid width', height = 'Button height'
    const slider = (name: string) => dialog.getByRole('slider', { name, exact: true })
    const openSize = async () => { await edit.tap(); await size.tap() }
    const close = () => dialog.getByRole('button', { name: 'Close layout editor' }).tap()
    const widths = async () => {
      const rect = async (name: string) => (await controls.getByRole('button', { name, exact: true }).boundingBox())!
      const nw = await rect('Northwest'), ne = await rect('Northeast'), skills = await rect('Skills'), examine = await rect('Examine')
      return { movement: ne.x + ne.width - nw.x, actions: examine.x + examine.width - skills.x }
    }
    await openSize()
    for (const name of [movement, actions]) await expect(slider(name)).toHaveAttribute('aria-valuetext', 'Auto')
    await expect(slider(height)).toHaveAttribute('aria-valuetext', 'Auto')
    // Values need not sum to 100. Here 51:34 normalizes to 60:40.
    await slider(movement).fill('51')
    await slider(actions).fill('34')
    await slider(height).fill('27')
    await expect(dialog.getByText('Movement · 60%', { exact: true })).toBeVisible()
    await close()
    await expect.poll(async () => { const w = await widths(); return w.movement / w.actions }).toBeCloseTo(1.5, 2)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(controls).toHaveClass(/landscape/)
    const before = await widths()
    await openSize()
    await slider(movement).fill('52')
    await close()
    const moved = await widths()
    expect(moved.movement).toBeGreaterThan(before.movement)
    expect(moved.actions).toBeCloseTo(before.actions, 2)
    await openTouchHudSettings(page)
    const settings = page.getByRole('dialog', { name: 'Interface settings' })
    const actionWidth = settings.getByRole('slider', { name: actions, exact: true })
    const buttonHeight = settings.getByRole('slider', { name: height, exact: true })
    await expect(actionWidth).toHaveAttribute('aria-valuetext', '34%')
    await expect(buttonHeight).toHaveAttribute('aria-valuetext', '126%')
    await settings.getByRole('button', { name: actions + ' next', exact: true }).tap()
    await expect(actionWidth).toHaveAttribute('aria-valuetext', '35%')
    await settings.getByRole('button', { name: height + ' next', exact: true }).tap()
    await expect(buttonHeight).toHaveAttribute('aria-valuetext', '127%')
    await page.reload()
    const resized = await widths()
    expect(resized.movement).toBeCloseTo(moved.movement, 2)
    expect(resized.actions).toBeGreaterThan(moved.actions)
    await openSize()
    await expect(slider(movement)).toHaveAttribute('aria-valuetext', '52%')
    await expect(slider(actions)).toHaveAttribute('aria-valuetext', '35%')
    await expect(slider(height)).toHaveAttribute('aria-valuetext', '127%')
    await dialog.getByRole('button', { name: 'Reset to defaults' }).tap()
    for (const name of [movement, actions]) await expect(slider(name)).toHaveAttribute('aria-valuetext', 'Auto')
    await dialog.getByRole('tab', { name: 'Tiles' }).tap()
    await expect(dialog.getByRole('button', { name: 'Top middle left, Map', exact: true })).toBeVisible()
  })

  test('keeps Fire and Autofire in sync with the quiver across gameplay and the editor', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orbrun.touch-layout.v1', JSON.stringify({
      arrangement: 'grid',
      slots: ['CMD_LOOK_AROUND', 'CMD_FIRE', 'CMD_AUTOFIRE', 'escape', 'CMD_DISPLAY_MAP', 'gear',
        'CMD_DISPLAY_SKILLS', 'CMD_AUTOFIGHT', 'CMD_EXPLORE', 'CMD_FULL_VIEW', 'spells', 'CMD_INTERLEVEL_TRAVEL'],
    })))
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    await page.getByRole('button', { name: 'Edit touch layout' }).tap()
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const compare = () => page.evaluate(() => {
      const picture = (el: Element) => {
        const icon = el.querySelector('.shortcut-icon')
        return icon ? getComputedStyle(icon).backgroundPosition : el.querySelector('canvas')?.toDataURL()
      }
      const tiles = Array.from(document.querySelectorAll('.layout-preview button'))
      const hud = Array.from(document.querySelectorAll('.command-deck [data-cell^="slot"]'))
      const mismatches: string[] = []
      for (const tile of hud) {
        const name = tile.querySelector('.label')!.textContent!
        const preview = tiles.find(btn => btn.querySelector('.label')?.textContent === name)
        const icon = picture(tile)
        if (!preview || !icon || picture(preview) !== icon) mismatches.push(name)
      }
      return { count: hud.length, mismatches }
    })
    await expect.poll(compare).toEqual({ count: 12, mismatches: [] })
    const fire = dialog.getByRole('button', { name: 'Top middle left, Fire' })
    const autofire = dialog.getByRole('button', { name: 'Top middle right, Autofire' })
    const pixels = (button: Locator) => button.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL())
    const net = await pixels(fire)
    expect(await pixels(autofire)).toBe(net)
    await expect(page.locator('.command-deck [data-cell="slot3"] .count')).toHaveText('3')
    await dialog.getByRole('searchbox').fill('Fire')
    const fireOption = dialog.getByRole('button', { name: 'Fire Swap', exact: true })
    const autofireOption = dialog.getByRole('button', { name: 'Autofire Swap', exact: true })
    expect(await pixels(fireOption)).toBe(net)
    expect(await pixels(autofireOption)).toBe(net)
    await page.evaluate(() => window.__orbrunMapLifecycle.receive({
      msg: 'player', quiver_item: -1, quiver_desc: 'Cast: <lightmagenta>Magic Dart</lightmagenta>',
    }))
    await expect.poll(() => pixels(fire)).not.toBe(net)
    const spell = await pixels(fire)
    await expect.poll(compare).toEqual({ count: 12, mismatches: [] })
    expect(await pixels(autofire)).toBe(spell)
    expect(await pixels(fireOption)).toBe(spell)
    expect(await pixels(autofireOption)).toBe(spell)
    await expect(page.locator('.command-deck [data-cell="slot3"] .count')).toHaveCount(0)

    await page.evaluate(() => window.__orbrunMapLifecycle.receive({
      msg: 'player', quiver_item: -1, quiver_desc: 'Nothing quivered',
    }))
    await expect(autofireOption.locator('.shortcut-icon')).toBeVisible()
    const fallback = await autofireOption.locator('.shortcut-icon').evaluate(icon => getComputedStyle(icon).backgroundPosition)
    await expect(autofire.locator('.shortcut-icon')).toHaveCSS('background-position', fallback)
    await expect.poll(compare).toEqual({ count: 12, mismatches: [] })
    await dialog.getByRole('button', { name: 'Close layout editor' }).tap()
    await page.locator('.command-deck').getByRole('button', { name: 'Autofire', exact: true }).tap()
    expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toEqual([{ msg: 'key', keycode: Keys.CK_SHIFT_TAB }])
  })

  test('can hide the layout editor button and restore it through Interface settings', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const edit = page.getByRole('button', { name: 'Edit touch layout' })
    const toggle = page.getByRole('button', { name: 'Hide in-game editor button next', exact: true })
    const stats = page.locator('.hud .stats')
    const menu = page.getByRole('button', { name: 'Open system menu' })
    await expect(edit).toBeVisible()
    const [sheet, icon, system] = await Promise.all([stats.boundingBox(), edit.boundingBox(), menu.boundingBox()])
    expect(icon!.x + icon!.width).toBeCloseTo(system!.x)
    expect(icon!.y).toBeCloseTo(system!.y)
    await openTouchHudSettings(page)
    await toggle.tap()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Northwest' })).toBeVisible()
    await expect(edit).toBeHidden()
    expect(await stats.boundingBox()).toEqual(sheet)
    await openTouchHudSettings(page)
    const settings = page.getByRole('dialog', { name: 'Interface settings' })
    const open = settings.getByRole('button', { name: 'Edit touch layout', exact: true })
    await open.tap()
    const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
    await editor.getByRole('combobox', { name: 'Layout preset' }).selectOption('Ranged')
    await editor.getByRole('tab', { name: 'Size' }).tap()
    await editor.getByRole('slider', { name: 'Button height' }).fill('16')
    await editor.getByRole('button', { name: 'Close layout editor' }).tap()
    await expect(open).toBeFocused()
    await expect(settings.getByRole('slider', { name: 'Button height' })).toHaveAttribute('aria-valuetext', '115%')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Autofire', exact: true })).toBeVisible()
    await expect(edit).toBeHidden()
    await openTouchHudSettings(page)
    await toggle.tap()
    await page.reload()
    await edit.tap()
    await expect(page.getByRole('dialog', { name: 'Edit touch layout' })).toBeVisible()
  })

  test('previews presets, saves a personal layout and keeps older assigned actions usable', async ({ page }) => {
    await page.clock.install()
    await page.addInitScript(() => {
      const key = 'orbrun.touch-layout.v1'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(
        ['CMD_LIST_GOLD', 'CMD_DISPLAY_MAP', 'gear', 'escape', 'CMD_EXPLORE', 'CMD_AUTOFIGHT']))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const hud = page.locator('.touchbar.split')
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const select = dialog.getByRole('combobox', { name: 'Layout preset' })
    const button = (name: string) => dialog.getByRole('button', { name, exact: true })
    const preview = dialog.getByRole('group', { name: 'Button positions' })
    await edit.tap()
    await expect(button('Top left, Shopping list & gold')).toBeVisible()
    const showAll = dialog.getByRole('checkbox', { name: 'Show all actions' })
    await expect(showAll).not.toBeChecked()
    await expect(button('Shopping list & gold Selected')).toBeVisible()
    await expect(select.locator('optgroup[label="Built-in"] option')).toHaveText(['Default', 'Melee', 'Caster', 'Ranged'])
    for (const [name, actions, holds] of [
      ['Melee', ['Skills', 'Gear', 'Abilities', 'Evoke', 'Explore', 'Fight'], ['Hold Map']],
      ['Caster', ['Skills', 'Gear', 'Spells', 'Quiver', 'Explore', 'Autofire'], ['Hold Memorise spell', 'Hold Map']],
      ['Ranged', ['Skills', 'Gear', 'Quiver', 'Fire', 'Explore', 'Autofire'], ['Hold Throw item', 'Hold Map']],
    ] as const) {
      await select.selectOption(name)
      await expect(button('Two large')).toHaveAttribute('aria-pressed', 'true')
      await expect(preview.locator('button .label')).toHaveText([...actions])
      await expect(preview.locator('.hold-label')).toHaveText([...holds])
      await expect(button('Bottom left, Explore')).toHaveAccessibleDescription('Hold for Map')
      await expect(button('Save as preset…')).toBeHidden()
    }
    await dialog.getByRole('searchbox').fill('gold')
    await showAll.check()
    await dialog.getByRole('button', { name: /^Shopping list & gold/ }).tap()
    await expect(button('Top left, Shopping list & gold')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Shopping list & gold Selected' })).toBeDisabled()
    await button('Top middle left, Gear').tap()
    await dialog.getByRole('searchbox').fill('find down')
    await button('Find down >').tap()
    await expect(select).toHaveValue('')
    const name = dialog.getByRole('textbox', { name: 'Preset name' })
    await button('Save as preset…').tap()
    await expect(name).toBeFocused()
    await button('Cancel naming preset').tap()
    await expect(name).toBeHidden()
    await button('Save as preset…').tap()
    await name.fill(' Ranged ')
    await button('Save preset').tap()
    await expect(dialog.getByRole('alert')).toHaveText('That name is already in use.')
    await expect(name).toBeFocused()
    await name.fill('Javelins')
    await button('Save preset').tap()
    await expect(select).toHaveValue('personal:Javelins')
    await expect(button('Save as preset…')).toBeHidden()
    await button('Close layout editor').tap()
    await expect(hud.getByRole('button', { name: 'Shopping list & gold' })).toBeVisible()
    await page.reload()
    await edit.tap()
    await select.selectOption({ label: 'Javelins' })
    await expect(button('Top middle left, Find down')).toBeVisible()
    await button('Close layout editor').tap()
    const fire = hud.getByRole('button', { name: 'Fire', exact: true })
    await expect(fire).toHaveAccessibleDescription('Hold for Throw item')
    const device = await page.context().newCDPSession(page)
    const { x, y, width, height } = (await fire.boundingBox())!
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width / 2, y: y + height / 2 }] })
    await page.clock.runFor(500)
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    expect((await result(page)).sent).toEqual([{ msg: 'input', text: 'F' }])
  })

  test('retains split tile assignments, saves the arrangement and deletes only personal presets', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const controls = page.locator('.touchbar.command-deck')
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const button = (name: string) => dialog.getByRole('button', { name, exact: true })
    const select = dialog.getByRole('combobox', { name: 'Layout preset' })
    const slots = dialog.getByRole('group', { name: 'Button positions' }).getByRole('button')
    const remove = button('Delete saved preset')
    await edit.tap()
    await expect(remove).toBeHidden()
    for (const [shape, count] of [['Two large', 6], ['All small', 12], ['Large left', 9], ['Large right', 9]] as const) {
      await button(shape).tap()
      await expect(slots).toHaveCount(count)
    }
    await slots.getByText('Quaff', { exact: true }).tap()
    await dialog.getByRole('searchbox').fill('find down')
    await button('Find down >').tap()
    await button('Two large').tap()
    await button('Large right').tap()
    await expect(slots.getByText('Find down')).toBeVisible()
    await button('Save as preset…').tap()
    await dialog.getByRole('textbox', { name: 'Preset name' }).fill('One large')
    await button('Save preset').tap()
    await button('Close layout editor').tap()
    await page.reload()
    const primary = controls.getByRole('button', { name: 'Fight', exact: true })
    for (const size of [{ width: 390, height: 735 }, { width: 740, height: 320 }]) {
      await page.setViewportSize(size)
      await expect(controls.locator('.primary-slot')).toHaveCount(1)
      const big = (await primary.boundingBox())!
      const small = (await controls.getByRole('button', { name: 'Explore', exact: true }).boundingBox())!
      expect(big.height).toBeGreaterThanOrEqual(2 * small.height)
      expect(big.x).toBeGreaterThan(small.x)
    }
    await edit.tap()
    await select.selectOption('Melee')
    await expect(remove).toBeHidden()
    await select.selectOption({ label: 'One large' })
    await expect(button('Large right')).toHaveAttribute('aria-pressed', 'true')
    page.once('dialog', d => d.dismiss())
    await remove.click()
    await expect(select).toHaveValue('personal:One large')
    page.once('dialog', d => d.accept())
    await remove.click()
    await expect(select.getByRole('option', { name: 'One large' })).toHaveCount(0)
    await expect(slots.getByText('Find down')).toBeVisible()
    await page.reload()
    await edit.tap()
    await expect(select.getByRole('option', { name: 'One large' })).toHaveCount(0)
    await expect(button('Large right')).toHaveAttribute('aria-pressed', 'true')
  })

  test('swaps across rows, saves shortcuts and sends nested actions only on their own screen', smoke, async ({ page }) => {
    const ready = async () => {
      await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
      await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    }
    await page.goto('/testbed/map-lifecycle.html?mobile-hud')
    await ready()
    const hud = page.locator('.touchbar.split')
    const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
    const button = (name: string) => dialog.getByRole('button', { name, exact: true })
    const search = dialog.getByRole('searchbox')
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    await edit.tap()
    await button('Top left, Skills').dragTo(button('Bottom right, Fight'))
    await expect(button('Top left, Fight')).toBeVisible()
    await button('Fight Swap').tap()
    await expect(button('Bottom right, Fight')).toBeVisible()
    await button('Skills Swap').tap()
    await expect(button('Bottom right, Skills')).toBeVisible()
    await button('Bottom right, Skills').tap()
    await search.fill('autofire')
    await button('Autofire Shift+Tab').tap()
    await button('Top middle left, Map').tap()
    await search.fill('find down')
    await button('Find down >').tap()
    await page.setViewportSize({ width: 740, height: 265 })
    await expect(button('Close layout editor')).toBeInViewport({ ratio: 1 })
    await search.fill('')
    await page.setViewportSize({ width: 800, height: 1080 })
    await button('Close layout editor').tap()
    expect(await sent()).toEqual([])
    await page.reload()
    await ready()
    await edit.tap()
    await expect(button('Bottom right, Autofire')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await hud.getByRole('button', { name: 'Autofire', exact: true }).tap()
    const autofire = { msg: 'key', keycode: Keys.CK_SHIFT_TAB }
    await expect.poll(sent).toEqual([autofire])
    const find = hud.getByRole('button', { name: 'Find down', exact: true })
    const map = { msg: 'input', text: 'X' }
    await find.tap()
    await expect.poll(sent).toEqual([autofire, map])
    await receive({ msg: 'input_mode', mode: MouseMode.MORE })
    await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
    await receive({ msg: 'ui_state', state: UiState.VIEW_MAP })
    expect(await sent()).toEqual([autofire, map])
    await receive({ msg: 'ui_state', state: UiState.NORMAL })
    await find.tap()
    await find.tap()
    await receive({ msg: 'ui_state', state: UiState.VIEW_MAP })
    await expect.poll(sent).toEqual([autofire, map, map, { msg: 'input', text: '>' }])
  })
})

test('puts the drawer beside swapped movement controls and restores existing assignments', smoke, async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('orbrun.portrait-shortcuts.v1', JSON.stringify([null, 'CMD_LIST_GOLD', null]))
    localStorage.setItem('orbrun.settings', JSON.stringify({ swapTouchControls: true }))
  })
  await page.goto('/testbed/map-lifecycle.html')
  const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
  const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
  const gold = slots.getByRole('button', { name: 'Shortcut 1: Shopping list & gold' })
  const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
  await expect(page.locator('canvas.view')).toBeVisible()
  await expect(toggle).toBeHidden()
  await page.goto('/testbed/map-lifecycle.html?preview-touch')
  const dpad = page.getByRole('button', { name: 'Southwest', exact: true })
  await expect(toggle).toBeVisible()
  const [handle, movement] = await Promise.all([toggle.boundingBox(), dpad.boundingBox()])
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(slots).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(slots).toHaveCSS('transform', 'none')
  const drawer = (await slots.boundingBox())!
  expect(drawer.x + drawer.width + 4).toBeCloseTo(movement!.x, 0)
  expect(handle!.x + handle!.width / 2).toBeCloseTo(drawer.x + drawer.width / 2)
  expect(handle!.y + handle!.height + 4).toBeCloseTo(drawer.y)
  await page.keyboard.press('Tab')
  await expect(gold).toBeFocused()
  await page.keyboard.press('Space')
  await expect.poll(sent).toEqual([{ msg: 'input', text: '$' }])
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(slots).toBeHidden()
  await expect.poll(sent).toEqual([{ msg: 'input', text: '$' }])
})

test.describe('shortcut drawer targeting', () => {
  test.use({ viewport: { width: 390, height: 735 }, isMobile: true, hasTouch: true })

  test('keeps the drawer visible while aiming and examining', smoke, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('orbrun.portrait-shortcuts.v1', JSON.stringify(['CMD_FIRE', 'CMD_LOOK_AROUND', 'CMD_REST', 'CMD_TARGET_CYCLE_FORWARD']))
    })
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    const toggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
    const slots = page.getByRole('group', { name: 'Canvas shortcuts' })
    const fire = slots.getByRole('button', { name: 'Shortcut 1: Fire' })
    const examine = slots.getByRole('button', { name: 'Shortcut 2: Examine' })
    const rest = slots.getByRole('button', { name: 'Shortcut 3: Rest' })
    const nextTarget = slots.getByRole('button', { name: 'Shortcut 4: Next target' })
    const add = slots.getByRole('button', { name: 'Add shortcut' })
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const fireKey = { msg: 'input', text: 'f' }
    const lookKey = { msg: 'input', text: 'x' }

    await fire.tap()
    await expect.poll(sent).toEqual([fireKey])
    await receive({ msg: 'input_mode', mode: MouseMode.TARGET })
    await expect(rest).toBeDisabled()
    await expect(add).toBeDisabled()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(slots).toBeVisible()
    await expect(fire).toBeEnabled()

    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(slots).toBeHidden()
    await toggle.tap()
    await nextTarget.tap()
    await fire.tap()
    const aimKeys = [fireKey, { msg: 'input', text: '+' }, fireKey]
    await expect.poll(sent).toEqual(aimKeys)
    await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
    await expect(rest).toBeEnabled()
    await expect(add).toBeEnabled()

    await examine.tap()
    await expect.poll(sent).toEqual([...aimKeys, lookKey])
    await receive({ msg: 'input_mode', mode: MouseMode.TARGET })
    await expect(fire).toBeDisabled()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await examine.tap()
    await expect.poll(sent).toEqual([...aimKeys, lookKey, { msg: 'input', text: 'v' }])
  })
})

test.describe('tablet contextual action', () => {
  const viewport = { width: 979, height: 883 }
  test.use({ viewport, screen: viewport, isMobile: true, hasTouch: true })

  test('stacks chat and the underfoot action above spells while the item is present', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
    const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
    await expect.poll(async () => (await result(page)).sent).toContainEqual({ msg: 'input', text: 'I' })
    await page.evaluate(() => window.__orbrunMapLifecycle.showSpellbook())
    await receive({ msg: 'close_menu' })
    await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
    const spells = page.getByRole('group', { name: 'Spell shortcuts' })
    await expect(spells).toBeVisible()
    const tab = page.getByRole('link', { name: 'Show chat' })
    const start = (await tab.boundingBox())!
    const rail = (await spells.boundingBox())!
    await receive({ msg: 'msgs', messages: [{ text: 'You see here a quill talisman.', channel: MSGCH.FLOOR_ITEMS, turn: 381 }] })
    const interact = page.getByRole('button', { name: /quill talisman/i })
    await expect(interact).toBeVisible()
    const item = (await interact.boundingBox())!
    expect(item.x + item.width).toBeCloseTo(rail.x + rail.width, 0)
    expect(item.y + item.height).toBeCloseTo(rail.y - 4, 0)
    expect((await tab.boundingBox())!.y).toBeCloseTo(start.y - item.height - 4, 0)
    await tab.tap()
    await expect(page.locator('.chat')).toBeVisible()
    const chat = (await page.locator('.chat').boundingBox())!
    expect(chat.y + chat.height).toBeLessThan(item.y)
    await receive({ msg: 'player', turn: 382, inv: { 3: { quantity: 1, name: 'quill talisman' } } })
    await expect(interact).toBeHidden()
    await expect(spells).toBeVisible()
    expect((await spells.boundingBox())!.y).toBe(rail.y)
    await page.locator('.chat_hide_button').tap()
    await expect(tab).toBeVisible()
    expect((await tab.boundingBox())!.y).toBe(start.y)
  })
})

test.describe('short landscape on a wide touch device', () => {
  test.use({ viewport: { width: 740, height: 265 }, screen: { width: 1227, height: 673 }, isMobile: true, hasTouch: true, userAgent: androidUserAgent })

  test('fits the minimap, monsters and chat above or between the controls', smoke, async ({ page }) => {
    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 36, top: 0, right: 10, bottom: 16 } })
    await page.goto('/testbed/map-lifecycle.html?mobile-hud')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    await expect(page.locator('.game')).not.toHaveClass(/\bphone\b/)
    const minimap = page.getByRole('button', { name: 'Dungeon minimap, open level map' })
    const monsters = page.locator('.hud .monsters')
    const launcher = page.getByRole('link', { name: 'Chat', exact: true })
    const controls = page.locator('.touchbar.split')
    await expect(launcher).toBeVisible()
    await expect(minimap).toBeVisible()
    await expect(monsters.getByText('goblin', { exact: true })).toBeVisible()
    expect((await minimap.boundingBox())!.height).toBeGreaterThanOrEqual(36)
    const list = (await monsters.boundingBox())!
    expect(list.height).toBeGreaterThanOrEqual(44)
    expect(list.y + list.height).toBeLessThan((await controls.getByRole('button', { name: 'Skills', exact: true }).boundingBox())!.y)
    const badge = (await launcher.boundingBox())!
    const dpad = (await controls.getByRole('button', { name: 'Southeast' }).boundingBox())!
    const commands = (await controls.getByRole('button', { name: 'Explore' }).boundingBox())!
    expect(badge.x).toBeGreaterThan(dpad.x + dpad.width)
    expect(badge.x + badge.width).toBeLessThan(commands.x)
    await page.evaluate(() => window.__orbrunMapLifecycle.receive({
      msg: 'chat', sender: 'Edda', content: '<span class="chat_msg">Nice find!</span>',
    }))
    await launcher.tap()
    const caption = page.locator('.chat_caption')
    await expect(caption).toBeVisible()
    expect((await page.locator('.chat').boundingBox())!.x).toBeGreaterThan(dpad.x + dpad.width)
    await expect(page.locator('.chat_history').getByText('Nice find!')).toBeInViewport()
    await caption.tap()
    await expect(launcher).toBeVisible()
    await expect(caption).toBeHidden()
  })
})

test.describe('portrait action panel', () => {
  const viewport = { width: 806, height: 883 }
  test.use({ viewport, screen: viewport, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('swipes through every item without using one and keeps the menu in place', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/testbed/map-lifecycle.html?mobile-hud&action-panel')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => {
      window.__orbrunMapLifecycle.ready()
      const inv = Object.fromEntries(Array.from({ length: 20 }, (_, slot) => [slot, {
        name: 'item ' + slot, quantity: 1, action_panel_order: slot, tile: 1234,
      }]))
      window.__orbrunMapLifecycle.receive({ msg: 'player', inv })
    })
    await page.getByTitle('Show the action panel').tap()
    const track = page.locator('.panel-track')
    const menu = page.locator('.panel-menu')
    await expect(track).toBeVisible()
    await expect(menu).toBeVisible()
    const fixed = await menu.boundingBox()
    const box = (await track.boundingBox())!
    const y = box.y + box.height / 2
    const device = await page.context().newCDPSession(page)
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    const before = await sent()
    const start = box.x + box.width - 8
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] })
    for (let dx = 24; dx < box.width - 8; dx += 24) {
      await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start - dx, y }] })
    }
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
    await track.hover()
    await page.mouse.wheel(0, 1000)
    await expect.poll(() => track.evaluate(el => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBeLessThan(1)
    expect(await menu.boundingBox()).toEqual(fixed)
    expect(await sent()).toEqual(before)
    await page.touchscreen.tap(box.x + box.width - 8, y)
    await expect.poll(sent).toEqual([...before, { msg: 'inv_item_action', slot: 19 }])
  })

  test('stacks the action panel, minimap and nearby monsters at the upper left in portrait', async ({ page }) => {
    const device = await page.context().newCDPSession(page)
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 8, top: 12 } })
    await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ minimapAlignment: 'Right' })))
    await page.goto('/testbed/map-lifecycle.html?mobile-hud&action-panel')
    const actions = page.locator('.action-panel')
    const icons = page.locator('.action-panel:not(.minimized)')
    const expand = page.getByTitle('Show the action panel')
    const map = page.getByRole('button', { name: 'Dungeon minimap, open level map' })
    const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await expect(actions).toBeHidden()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    for (const size of [viewport, { width: 320, height: 560 }]) {
      await page.setViewportSize(size)
      await expect.poll(() => page.locator('canvas.view').boundingBox().then(box => box?.width)).toBe(size.width)
      await expect(expand).toBeVisible()
      await expect(map).toBeVisible()
      const folded = (await actions.boundingBox())!
      const minimap = (await map.boundingBox())!
      expect(folded).toMatchObject({ x: 16, y: 16 })
      expect(minimap.x).toBe(folded.x)
      expect(minimap.y).toBeGreaterThan(folded.y + folded.height)
      const monster = page.locator('.hud .monsters .group').first()
      await expect(monster).toBeInViewport()
      const row = (await monster.boundingBox())!
      expect(row.x).toBeCloseTo(minimap.x, 0)
      expect(row.y).toBeGreaterThanOrEqual(minimap.y + minimap.height)
      await expand.tap()
      await expect(icons).toBeVisible()
      const panel = (await icons.boundingBox())!
      expect(panel).toMatchObject({ x: folded.x, y: folded.y })
      expect(panel.y + panel.height).toBeLessThan(minimap.y)
      expect(await map.boundingBox()).toEqual(minimap)
      await page.touchscreen.tap(panel.x + 48, panel.y + 16)
      await page.touchscreen.tap(panel.x + 16, panel.y + 16)
      await expect(expand).toBeVisible()
    }
    expect(await sent()).toEqual(Array.from({ length: 2 }).flatMap(() => [
      { msg: 'set_option', line: 'action_panel_show = true' },
      { msg: 'main_menu_action' },
      { msg: 'set_option', line: 'action_panel_show = false' },
    ]))
  })
})

test.describe('wide landscape on a phone', () => {
  const viewport = { width: 1047, height: 473 }
  test.use({ viewport, screen: viewport, hasTouch: true, isMobile: true, userAgent: androidUserAgent })

  test('keeps the action panel and spectator caption accessible', async ({ page }) => {
    await page.goto('/testbed/map-lifecycle.html?mobile-hud&action-panel')
    await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
    await page.evaluate(() => window.__orbrunMapLifecycle.ready())
    await expect(page.locator('.game')).toHaveClass(/\bphone\b/)
    const caption = page.locator('.chat_caption')
    await expect(caption).toBeHidden()
    await page.getByRole('link', { name: 'Show chat' }).tap()
    await expect(caption).toBeVisible()
    await expect(caption).toContainText('0 spectators')
    const expand = page.getByTitle('Show the action panel')
    await expand.tap()
    const panel = page.locator('.action-panel:not(.minimized)')
    await expect(panel).toBeVisible()
    const compass = page.locator('.touchbar.split').getByRole('button', { name: 'Northwest' })
    expect((await panel.boundingBox())!.y + (await panel.boundingBox())!.height).toBeLessThan((await compass.boundingBox())!.y)
    await caption.tap()
    await expect(page.locator('.chat_body')).toBeVisible()
    await caption.tap()
    await expect(page.locator('.chat_body')).toBeHidden()
    await panel.tap({ position: { x: 48, y: 16 } })
    await expect.poll(async () => (await result(page)).sent).toContainEqual({ msg: 'main_menu_action' })

    await page.setViewportSize({ width: 740, height: 230 })
    await expect.poll(() => page.locator('canvas.view').boundingBox().then(box => box?.height)).toBe(230)
    await expect(caption).toBeHidden()
    await expect(panel).toBeVisible()
    const chat = page.getByRole('link', { name: 'Chat', exact: true })
    await chat.tap()
    await expect(page.locator('.chat_body')).toBeVisible()
  })
})

for (const orientation of ['portrait', 'landscape', 'wide-landscape'] as const) {
  const portrait = orientation === 'portrait'
  const wide = orientation === 'wide-landscape'
  test.describe(`mobile HUD ${orientation}`, () => {
    const viewport = wide ? { width: 1227, height: 673 } : portrait ? { width: 390, height: 735 } : { width: 824, height: 300 }
    const screen = wide ? viewport : portrait ? { width: 390, height: 844 } : { width: 844, height: 390 }
    const insets = wide ? { left: 0, top: 0, right: 0, bottom: 0 } : portrait
      ? { left: 0, top: 12, right: 0, bottom: 24 }
      : { left: 36, top: 0, right: 10, bottom: 16 }
    test.use({
      viewport, screen,
      isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: androidUserAgent,
    })

    test('fits touch controls and keeps the dungeon and character sheet readable', portrait ? smoke : {}, async ({ page }) => {
      const device = await page.context().newCDPSession(page)
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets })
      await page.clock.install()
      await page.goto('/testbed/map-lifecycle.html?mobile-hud' + (wide ? '&action-panel' : ''))
      const dungeon = page.locator('canvas.view')
      const stats = page.locator('.hud .stats')
      const log = page.locator('.hud .messages')
      const nearby = page.locator('.hud .monsters')
      const controls = page.locator('.touchbar.split')
      const cog = page.getByRole('button', { name: 'Open system menu' })
      const layoutEditor = page.getByRole('button', { name: 'Edit touch layout', exact: true })
      const commands = ['Explore', 'Fight', 'Skills', 'Examine', 'Gear', 'Map']
      const button = (name: string) => controls.getByRole('button', { name, exact: true })
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      const loading = page.locator('.screen.game > .loading')
      await expect(loading).toBeVisible()
      await expect(loading.getByRole('status')).toHaveText('Loading game data…')
      await expect(stats).toBeHidden()
      await expect(cog).toBeHidden()
      await expect(layoutEditor).toBeHidden()
      expect((await loading.boundingBox())!.height).toBe(viewport.height)
      await page.evaluate(() => window.__orbrunMapLifecycle.ready())
      await expect(loading).toBeHidden()
      await expect.poll(async () => (await result(page)).renderer).toBe('Render25d')
      await expect(stats.getByText('Mara the Slasher', { exact: true })).toBeVisible()
      const lastMessage = log.getByText('A bat comes into view.', { exact: true })
      await expect(lastMessage).toBeVisible()
      if (portrait) {
        const name = stats.getByText('Mara the Slasher', { exact: true })
        expect((await lastMessage.boundingBox())!.x).toBeCloseTo((await name.boundingBox())!.x, 0)
      }
      await expect(stats.locator('.line:has(.stat-bar)')).toHaveCount(1)
      await expect(stats.locator('.stat-bar')).toHaveCount(2)
      await page.evaluate(() => document.fonts.ready)
      await expect(controls).toBeVisible()
      const fit = async (width: number, height: number) => {
        const view = (await dungeon.boundingBox())!
        const messages = (await log.boundingBox())!
        const sheet = (await stats.boundingBox())!
        const wait = (await button('Wait').boundingBox())!
        const fight = (await button('Fight').boundingBox())!
        const map = (await button('Map').boundingBox())!
        const menu = (await cog.boundingBox())!
        const fullscreen = (await page.getByRole('button', { name: 'Enter fullscreen' }).boundingBox())!
        const editor = (await layoutEditor.boundingBox())!
        expect(editor.x + editor.width).toBeCloseTo(fullscreen.x)
        expect(editor.y).toBeCloseTo(fullscreen.y)
        expect(menu.y).toBe(insets.top + 4)
        expect(view.y).toBe(0)
        expect(sheet.x).toBeGreaterThanOrEqual(insets.left)
        expect(sheet.y).toBeGreaterThanOrEqual(insets.top)
        expect(wait.x).toBeLessThan(fight.x)
        expect(map.y + map.height).toBeLessThan(fight.y)
        if (portrait) {
          expect(menu.x + menu.width).toBe(width - insets.right - 4)
          expect(fullscreen.x + fullscreen.width).toBe(menu.x)
          expect(view.height).toBeGreaterThan(height * 0.4)
          expect(messages.y).toBeGreaterThanOrEqual(view.y + view.height - 1)
          expect(sheet.y).toBeGreaterThanOrEqual(messages.y + messages.height - 1)
          expect(sheet.y + sheet.height).toBeLessThan(wait.y)
        } else {
          const list = (await nearby.boundingBox())!
          expect(menu.x + menu.width + 4).toBeCloseTo(sheet.x)
          expect(messages.x + messages.width).toBeLessThan(editor.x)
          expect(fullscreen).toMatchObject({ x: menu.x, y: menu.y + menu.height })
          expect(view.width).toBeGreaterThan(width / 2)
          expect(messages.y + messages.height).toBeLessThan(height / 2)
          expect(sheet.x).toBeGreaterThan(view.x + view.width - 1)
          expect(list.y).toBeGreaterThanOrEqual(sheet.y + sheet.height - 1)
          expect(list.y + list.height).toBeLessThan(fight.y)
          expect(wait.x + wait.width).toBeLessThan(view.width / 2)
          expect(wait.y).toBeGreaterThan(view.height / 2)
          const covered = await stats.locator('.line > span').evaluateAll((spans, buttons) => spans.some(span => {
            const rect = span.getBoundingClientRect()
            return buttons.some(button => rect.top < button.y + button.height && rect.bottom > button.y &&
              rect.left < button.x + button.width && rect.right > button.x)
          }), [menu, fullscreen, editor])
          expect(covered).toBe(false)
        }
        for (const name of [...commands, 'Wait', 'Northwest', 'Northeast', 'Southwest', 'Southeast']) {
          const target = (await button(name).boundingBox())!
          expect(target.width, name).toBeGreaterThanOrEqual(width < 350 ? 38 : 44)
          expect(target.height, name).toBeGreaterThanOrEqual(44)
          expect(target.x, name).toBeGreaterThanOrEqual(insets.left)
          expect(target.x + target.width, name).toBeLessThanOrEqual(width - insets.right)
          expect(target.y + target.height, name).toBeLessThanOrEqual(height - insets.bottom)
        }
      }
      if (!portrait) {
        await expect(nearby.getByText('goblin', { exact: true })).toBeVisible()
        await expect(nearby.getByText('bat', { exact: true })).toBeVisible()
      }
      await fit(viewport.width, viewport.height)
      const sheet = (await stats.boundingBox())!
      const readiedItem = stats.getByText('3 throwing nets', { exact: true })
      if (!portrait) await readiedItem.scrollIntoViewIfNeeded()
      const readied = (await readiedItem.boundingBox())!
      expect(readied.y + readied.height).toBeLessThanOrEqual(sheet.y + sheet.height)
      if (!portrait) await stats.evaluate(el => { el.scrollTop = 0 })
      const upper = await Promise.all(['Skills', 'Map', 'Gear', 'Examine'].map(name => button(name).boundingBox()))
      const primary = await Promise.all(['Explore', 'Fight'].map(name => button(name).boundingBox()))
      expect(upper.every(box => box && box.y === upper[0]?.y)).toBe(true)
      expect(primary.every(box => box && box.y > upper[0]!.y && box.height >= 2 * upper[0]!.height && box.width >= 2 * upper[0]!.width)).toBe(true)
      expect((await button('Wait').boundingBox())!.height).toBeCloseTo(portrait ? 44 * 1.4 : 44, 1)
      if (wide) {
        const expand = page.getByTitle('Show the action panel')
        await expand.tap()
        await expect.poll(sent).toContainEqual({ msg: 'set_option', line: 'action_panel_show = true' })
        const panel = page.locator('.action-panel:not(.minimized)')
        const chat = page.locator('.chat .chat_head')
        await expect(panel).toBeVisible()
        await expect(chat).toBeHidden()
        const showChat = page.getByRole('link', { name: 'Show chat' })
        await showChat.tap()
        await expect(chat).toBeVisible()
        const logBox = (await log.boundingBox())!
        const listBox = (await nearby.boundingBox())!
        const panelBox = (await panel.boundingBox())!
        expect(logBox.y).toBeGreaterThanOrEqual(panelBox.y + panelBox.height)
        await receive({ msg: 'options', options: { action_panel_orientation: 'vertical' } })
        await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(panelBox.height)
        const vertical = (await panel.boundingBox())!
        const below = (await log.boundingBox())!
        expect(below.y).toBeGreaterThanOrEqual(vertical.y + vertical.height)
        expect(below.height).toBe(logBox.height)
        expect((await chat.boundingBox())!.y).toBeGreaterThanOrEqual(listBox.y + listBox.height)
        await chat.locator('.chat_hide_button').tap()
        await expect(showChat).toBeVisible()
        const folded = (await showChat.boundingBox())!
        const spells = (await button('Skills').boundingBox())!
        expect(folded.y + folded.height).toBeLessThanOrEqual(spells.y)
        await showChat.tap()
        await expect(chat).toBeVisible()
      }
      const fireTwice = async () => {
        const before = await sent()
        const fire = (await button('Fire').boundingBox())!
        const tapFire = () => page.touchscreen.tap(fire.x + fire.width / 2, fire.y + fire.height / 2)
        const shot = { msg: 'input', text: 'f' }
        await tapFire()
        await expect.poll(sent).toEqual([...before, shot])
        await receive({ msg: 'msgs', messages: [{ text: 'Press: f - fire, + - next target, Q - select action', channel: MSGCH.PROMPT }] })
        await receive({ msg: 'input_mode', mode: MouseMode.TARGET })
        await receive({ msg: 'cursor', id: 0, loc: { x: 12, y: 3 } })
        const confirm = button('Fire at goblin')
        await expect(confirm).toBeVisible()
        const box = (await confirm.boundingBox())!
        expect(box.width).toBeGreaterThan(2 * fire.width)
        expect(box.height).toBeGreaterThan(2 * fire.height)
        expect(box.x).toBeLessThanOrEqual(fire.x)
        expect(box.y).toBeLessThanOrEqual(fire.y)
        expect(box.x + box.width).toBeGreaterThanOrEqual(fire.x + fire.width)
        expect(box.y + box.height).toBeGreaterThanOrEqual(fire.y + fire.height)
        await expect(button('Northwest')).toBeVisible()
        await expect(button('Esc')).toBeVisible()
        await expect(button('Next target')).toBeVisible()
        await tapFire()
        await expect.poll(sent).toEqual([...before, shot, shot])
        await receive({ msg: 'cursor', id: 0 })
        await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
        await expect(button('Fire')).toBeVisible()
      }
      const edit = page.getByRole('button', { name: 'Edit touch layout', exact: true })
      const dialog = page.getByRole('dialog', { name: 'Edit touch layout' })
      const assignFire = async () => {
        await edit.tap()
        await dialog.getByRole('button', { name: 'Top left, Skills' }).tap()
        await dialog.getByRole('searchbox').fill('Fire')
        await dialog.getByRole('button', { name: 'Fire f', exact: true }).tap()
        await dialog.getByRole('button', { name: 'Close layout editor' }).tap()
      }
      await assignFire()
      await fireTwice()
      if (wide) {
        await page.getByRole('button', { name: 'Dungeon minimap, open level map' }).tap()
        await expect.poll(sent).toContainEqual({ msg: 'input', text: 'X' })
        await receive({ msg: 'ui_state', state: UiState.VIEW_MAP })
        await receive({ msg: 'cursor', id: 2, loc: { x: 10, y: 4 } })
        for (const name of ['Northwest', 'Find…', 'Find down', 'Forget map', 'Unforget map']) await expect(button(name)).toBeVisible()
        await expect(button('Travel here')).toBeInViewport({ ratio: 1 })
        await expect(button('Descend')).toHaveCount(0)
        await receive({ msg: 'cursor', id: 2 })
        await receive({ msg: 'ui_state', state: UiState.NORMAL })
        await expect(button('Northwest')).toBeVisible()
        await page.setViewportSize({ width: 800, height: 1080 })
        await expect(page.locator('.hud.mobile-dungeon')).not.toHaveClass(/mobile-landscape/)
        await expect(button('Northwest')).toBeVisible()
        await fireTwice()
      }
      const short = portrait ? { width: 320, height: 560 } : { width: 740, height: 265 }
      await page.setViewportSize(short)
      const dimension = portrait ? 'width' : 'height'
      await expect.poll(async () => (await dungeon.boundingBox())![dimension]).toBe(short[dimension])
      await edit.tap()
      await dialog.getByRole('combobox', { name: 'Layout preset' }).selectOption('Default')
      await dialog.getByRole('button', { name: 'Close layout editor' }).tap()
      await fit(short.width, short.height)
      if (portrait) {
        await assignFire()
        await fireTwice()
      }

      const beforeMove = await sent()
      const diagonals = [['Northwest', 'y'], ['Northeast', 'u'], ['Southwest', 'b'], ['Southeast', 'n']]
      for (const [name] of diagonals) await button(name).tap()
      await expect.poll(sent).toEqual([...beforeMove, ...diagonals.map(([, text]) => ({ msg: 'input', text }))])
      if (!portrait) {
        await button('Gear').tap()
        await expect.poll(sent).toContainEqual({ msg: 'input', text: 'i' })
        await page.evaluate(() => window.__orbrunMapLifecycle.receive({
          msg: 'menu', tag: 'inventory', flags: 0, title: { text: 'Inventory' },
          items: [{ text: 'a +0 long sword', hotkeys: [97], quantity: 1 }],
        }))
        await page.locator('.touchbar.context-controls').getByRole('button', { name: 'Close', exact: true }).tap()
        await expect.poll(sent).toContainEqual({ msg: 'key', keycode: 27 })
        return
      }
      const press = async (name: string) => {
        const box = (await button(name).boundingBox())!
        await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] })
      }
      const hold = async (name: string, ms: number, end: 'touchEnd' | 'touchCancel' = 'touchEnd') => {
        await press(name)
        await page.clock.runFor(ms)
        await device.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
      }
      const beforeWait = await sent()
      await hold('Wait', 150, 'touchCancel')
      expect(await sent()).toEqual(beforeWait)
      await button('Wait').tap()
      await expect.poll(sent).toContainEqual({ msg: 'input', text: '.' })
      await hold('Wait', 500)
      await expect.poll(sent).toContainEqual({ msg: 'key', keycode: Keys.CK_SHIFT_CLEAR })
      expect((await sent()).slice(beforeWait.length)).toEqual([{ msg: 'input', text: '.' }, { msg: 'key', keycode: Keys.CK_SHIFT_CLEAR }])
      const beforeHold = await sent()
      await hold('Southeast', 150, 'touchCancel')
      expect(await sent()).toEqual(beforeHold)
      await press('Southeast')
      await page.clock.runFor(150)
      expect(await sent()).toEqual(beforeHold)
      await page.clock.runFor(500)
      const afterHold = [...beforeHold, { msg: 'input', text: 'N' }]
      expect(await sent()).toEqual(afterHold)
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.clock.runFor(450)
      expect(await sent()).toEqual(afterHold)
    })

    if (portrait) test('keeps the same tile size when the touch HUD resizes the canvas', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 530 })
      await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ depthTilt: 65 })))
      await page.goto('/testbed/map-lifecycle.html?mobile-hud')
      await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
      await page.evaluate(() => window.__orbrunMapLifecycle.ready())
      const view = page.locator('canvas.view')
      const controls = page.locator('.touchbar.split')
      const stats = page.locator('.hud .stats .line').first()
      const tileSize = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().tileSize!)
      await expect(stats).toBeVisible()
      await expect(controls).toBeVisible()
      const initial = (await view.boundingBox())!.height
      const scale = await tileSize()
      await page.keyboard.press('ArrowUp')
      await expect(controls).toBeHidden()
      await expect.poll(async () => (await view.boundingBox())!.height).toBeGreaterThan(initial)
      expect(await tileSize()).toBeCloseTo(scale, 8)
      await stats.tap()
      await expect(controls).toBeVisible()
      await expect.poll(async () => (await view.boundingBox())!.height).toBe(initial)
      expect(await tileSize()).toBeCloseTo(scale, 8)
    })

    test('keeps spells within thumb reach and uses Crawl’s prompts to cast', portrait ? smoke : {}, async ({ page }) => {
      const device = await page.context().newCDPSession(page)
      await device.send('Emulation.setSafeAreaInsetsOverride', { insets })
      await page.clock.install()
      if (wide) await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ touchActionsWidth: 64 })))
      await page.addInitScript(() => localStorage.setItem('orbrun.spell-layout.v1', JSON.stringify({ tileSpacing: 8 })))
      await page.goto('/testbed/map-lifecycle.html?mobile-hud&spells')
      await expect(page.getByText('Loading game data…', { exact: true })).toBeVisible()
      await page.evaluate(() => window.__orbrunMapLifecycle.ready())
      const sent = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)
      const receive = (msg: ServerMessage) => page.evaluate(msg => window.__orbrunMapLifecycle.receive(msg), msg)
      await expect.poll(sent).toEqual([{ msg: 'input', text: 'I' }])

      const wait = (await page.getByRole('button', { name: 'Wait', exact: true }).boundingBox())!
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: wait.x + wait.width / 2, y: wait.y + wait.height / 2 }] })
      await page.clock.runFor(475)
      await expect.poll(sent).toEqual([{ msg: 'input', text: 'I' }])
      const showSpellbook = () => page.evaluate(() => window.__orbrunMapLifecycle.showSpellbook())
      await showSpellbook()
      await receive({ msg: 'close_menu' })
      await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
      const rest = { msg: 'key', keycode: Keys.CK_SHIFT_CLEAR }
      await expect.poll(sent).toEqual([{ msg: 'input', text: 'I' }, { msg: 'key', keycode: 27 }, rest])
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      expect((await sent()).at(-1)).toEqual(rest)
      expect((await sent()).length).toBe(3)

      const rail = page.getByRole('group', { name: 'Spell shortcuts' })
      const settings = rail.getByRole('button', { name: 'Spell layout settings' })
      await expect(rail.getByRole('button')).toHaveCount(9)
      await expect(rail.getByRole('button', { name: /Foxfire/ })).toBeVisible()
      await expect(settings).toBeVisible()
      await expect(rail).toHaveText('', { useInnerText: true })
      const cog = page.getByRole('button', { name: 'Open system menu', exact: true })
      await expect(cog).toBeVisible()
      const order = async (short = false) => {
        const shortcuts = (await rail.boundingBox())!
        const sheet = (await page.locator('.hud .stats').boundingBox())!
        const compass = (await page.locator('.touchbar.split').boundingBox())!
        const map = (await page.locator('.touchbar.split').getByRole('button', { name: 'Map', exact: true }).boundingBox())!
        expect(shortcuts.height).toBeCloseTo(30)
        expect(shortcuts.x + shortcuts.width).toBeLessThanOrEqual((await page.viewportSize())!.width - insets.right)
        if (portrait) {
          const log = (await page.locator('.hud .messages').boundingBox())!
          expect(log.y + log.height).toBeLessThanOrEqual(shortcuts.y + 1)
          expect(shortcuts.y + shortcuts.height).toBeLessThanOrEqual(sheet.y)
          expect(sheet.y + sheet.height).toBeLessThan(compass.y)
        } else {
          const monsters = (await page.locator('.hud .monsters').boundingBox())!
          expect(monsters.y + monsters.height).toBeLessThanOrEqual(shortcuts.y)
          if (short) {
            const examine = (await page.locator('.command-deck').getByRole('button', { name: 'Examine', exact: true }).boundingBox())!
            const vitals = (await page.locator('.hud .stats .line:has(.stat-bar)').boundingBox())!
            expect(shortcuts.y).toBeCloseTo(examine.y)
            expect(shortcuts.x + shortcuts.width).toBeLessThan(map.x)
            expect(map.y).toBeCloseTo(examine.y)
            expect(map.x + map.width).toBeLessThan(examine.x)
            expect(vitals.y + vitals.height).toBeLessThan(sheet.y + sheet.height)
          } else {
            const actions = (await page.locator('.command-deck').getByRole('button', { name: 'Skills', exact: true }).boundingBox())!
            const examine = (await page.locator('.command-deck').getByRole('button', { name: 'Examine', exact: true }).boundingBox())!
            expect(shortcuts.x).toBeCloseTo(actions.x, 0)
            expect(shortcuts.x + shortcuts.width).toBeCloseTo(examine.x + examine.width, 0)
            expect(shortcuts.y + shortcuts.height).toBeLessThan(compass.y)
            if (wide) {
              await page.getByRole('link', { name: 'Show chat' }).tap()
              await expect(page.locator('.chat')).toBeVisible()
              const chat = (await page.locator('.chat').boundingBox())!
              expect(chat.x).toBeCloseTo(shortcuts.x)
              expect(chat.width).toBeCloseTo(shortcuts.width)
              await page.locator('.chat_hide_button').tap()
            }
          }
        }
      }
      await order()
      await page.evaluate(() => document.fonts.ready)
      await page.setViewportSize(portrait ? { width: 320, height: 560 } : { width: 740, height: 265 })
      await expect.poll(async () => {
        const box = (await page.locator('.touchbar.split').boundingBox())!
        return Math.round(box.x + box.width)
      }).toBe((portrait ? 320 : 740) - insets.right - 8)
      await expect.poll(async () => {
        const box = (await rail.boundingBox())!
        return box.x + box.width
      }).toBeLessThanOrEqual((portrait ? 320 : 740) - insets.right)
      await order(true)

      const track = rail.locator('.spell-track')
      const trackBox = (await track.boundingBox())!
      const settingsBox = await settings.boundingBox()
      const x = trackBox.x + trackBox.width - 15, y = trackBox.y + trackBox.height / 2
      await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 5; i++) {
        await device.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 24 * i, y }] })
      }
      await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
      expect(await settings.boundingBox()).toEqual(settingsBox)
      expect((await sent()).at(-1)).toEqual(rest)
      await track.evaluate(el => { el.scrollLeft = 0 })

      await rail.getByRole('button', { name: /Foxfire/ }).tap()
      await expect.poll(async () => (await sent()).at(-1)).toEqual({ msg: 'input', text: 'z' })
      await receive({ msg: 'msgs', messages: [{ text: 'Cast which spell? (? or * to list)', channel: MSGCH.PROMPT }] })
      await expect.poll(async () => (await sent()).at(-1)).toEqual({ msg: 'input', text: 'a' })
      await receive({ msg: 'msgs', messages: [{ text: 'You conjure some foxfire!' }] })
      await receive({ msg: 'player', turn: 382, mp: 4 })
      await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
      await expect(settings).toBeEnabled()

      const dart = rail.getByRole('button', { name: /Magic Dart/ })
      const drawerToggle = page.getByRole('button', { name: 'Shortcuts', exact: true })
      const firstShortcut = page.getByRole('group', { name: 'Canvas shortcuts' }).getByRole('button', { name: 'Add shortcut' })
      await dart.tap()
      await expect.poll(async () => (await sent()).at(-1)).toEqual({ msg: 'input', text: 'z' })
      await receive({ msg: 'msgs', messages: [{ text: 'Cast which spell? (? or * to list)', channel: MSGCH.PROMPT }] })
      await expect.poll(async () => (await sent()).at(-1)).toEqual({ msg: 'input', text: 'b' })
      await receive({ msg: 'input_mode', mode: MouseMode.PROMPT })
      if (portrait) {
        await expect(firstShortcut).toBeDisabled()
        await expect(drawerToggle).toHaveAttribute('aria-expanded', 'true')
      }
      await receive({ msg: 'input_mode', mode: MouseMode.TARGET })
      await expect(dart).toHaveAttribute('aria-current', 'true')
      await expect(settings).toBeDisabled()
      await receive({ msg: 'cursor', id: 0, loc: { x: 12, y: 3 } })
      const aimControls = page.locator('.touchbar.split')
      const aim = aimControls.getByRole('button', { name: 'Fire at goblin', exact: true })
      await expect(aim).toBeInViewport({ ratio: 1 })
      expect((await aim.boundingBox())!.height).toBeGreaterThan(2 * (await aimControls.getByRole('button', { name: 'Esc', exact: true }).boundingBox())!.height)
      await aim.tap()
      await expect.poll(async () => (await sent()).at(-1)).toEqual({ msg: 'input', text: 'f' })
      await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })

      await settings.tap()
      const editor = page.getByRole('dialog', { name: 'Edit touch layout' })
      await editor.getByRole('button', { name: 'Close layout editor' }).tap()
      await showSpellbook()
      await expect(page.getByText('Your spells (describe)', { exact: true })).toBeVisible()
      const menuControls = page.locator('.touchbar.context-controls')
      const [up, left, down, right] = await Promise.all(['Previous', 'Left', 'Next', 'Right'].map(async name => {
        const arrow = menuControls.getByRole('button', { name, exact: true })
        await expect(arrow).toBeInViewport({ ratio: 1 })
        return (await arrow.boundingBox())!
      }))
      expect(up.x).toBe(down.x)
      expect(up.y + up.height).toBeLessThan(down.y)
      expect(left.y).toBe(down.y)
      expect(left.y).toBe(right.y)
      expect(left.x + left.width).toBeLessThan(down.x)
      expect(down.x + down.width).toBeLessThan(right.x)
      await receive({ msg: 'close_menu' })
      await receive({ msg: 'input_mode', mode: MouseMode.COMMAND })
      const beforeMenu = await sent()
      const system = page.getByRole('tab', { name: 'System', exact: true })
      await expect(system).toBeHidden()
      await cog.tap()
      await system.tap()
      await page.getByRole('button', { name: 'Settings', exact: true }).tap()
      await expect(page.getByText('Polished Crawl settings', { exact: true })).toBeVisible()
      expect(await sent()).toEqual(beforeMenu)
    })
  })
}
