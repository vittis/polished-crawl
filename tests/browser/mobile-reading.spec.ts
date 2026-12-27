import { expect, test } from '@playwright/test'
import describes from '../../apps/orbrun/test/fixtures/describes.json' with { type: 'json' }
import type {} from '../../apps/orbrun/testbed/map-lifecycle'
for (const width of [320,360,390,430,1280]) test(`reading ${width} @smoke`, async ({browser}) => {
  const page = await browser.newPage({viewport:{width,height:width===320?568:800},hasTouch:width<600,isMobile:width<600})
  await page.goto('/testbed/map-lifecycle.html?preview-touch')
  await page.waitForSelector('.touchbar button')
  await page.evaluate(async () => {const path='/src/i18n/index.ts'; await (await import(path)).setLang('zh')})
  // Force a layout after the testbed switches languages.
  await page.setViewportSize({ width, height: width === 320 ? 569 : 801 })
  const log = page.locator('.hud > .messages')
  await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'msgs', messages: [
    { text: '兽人祭司施放了法术，你的护甲抵挡了部分伤害，你受到了<red>123</red>点伤害！', channel: 0, turn: 1234 },
  ] }))
  await expect(log).toContainText('123')
  await expect.poll(() => log.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12)
  expect(await log.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  let count=0
  for(const id of ['monster-caster','randart-armour','spell-magic-dart','spell-fail-table','talisman-maw','talisman-blade','randart-ring','brand-flaming']) {
    const d=describes.find(x=>x.id===id)!
    await page.evaluate(d=>window.__orbrunMapLifecycle.receive({msg:'ui-push',type:d.type,title:'测试物品',...d.fields}),d)
    const body=page.locator('.type-'+d.type+' .localized-describe').last()
    await expect(body).toBeVisible()
    const measure = () => body.evaluate(el => {
      const size = (node: Element) => parseFloat(getComputedStyle(node).fontSize)
      const title = el.closest('.popup')!.querySelector('.header > span')!
      return { excess: el.scrollWidth - el.clientWidth, heading: size(title),
        fonts: [...el.querySelectorAll('.reading-prose')].map(size) }
    })
    // A redraw may detach the popup between locator resolution and style reads.
    // Validate the same snapshot that passed the attached-style check.
    let snapshot: Awaited<ReturnType<typeof measure>> | undefined
    await expect.poll(async () => {
      snapshot = await measure()
      return [snapshot.heading, ...snapshot.fonts].every(Number.isFinite)
    }).toBe(true)
    const m = snapshot!
    if (id !== 'spell-fail-table') await expect(body).not.toContainText(/An orc who|A suit made from|Fires a small bolt/)
    await expect(body).not.toContainText(/A miniature, desiccated|A jagged cluster|While we were at grips|Nought can Deform|Nebuchadnezzar|Wie die Mächtigen/)
    expect.soft(m.excess).toBeLessThanOrEqual(1)
    for (const size of m.fonts) {
      expect(size).toBeGreaterThanOrEqual(width < 600 ? 12 : 14)
      expect(size).toBeLessThanOrEqual(m.heading)
      expect(m.heading - size).toBeLessThanOrEqual(2)
    }
    if (id === 'randart-armour' && width < 600) {
      const summary = body.locator('summary')
      const before = await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.length)
      await expect(body).toContainText('6.9 → 5.4')
      await summary.tap()
      await expect(body.locator('details[open]')).toContainText('{inventory}')
      expect((await measure()).excess).toBeLessThanOrEqual(1)
      expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.length)).toBe(before)
    }
    if (id === 'spell-magic-dart' && width < 600) {
      const metrics = body.locator('.describe-metrics > span')
      await expect(metrics).toHaveCount(4)
      expect(await metrics.evaluateAll(nodes => new Set(nodes.map(n => n.getBoundingClientRect().top)).size)).toBeLessThan(4)
      await expect(body).toContainText('1d6')
    }
    count+=m.fonts.length
    await page.evaluate(()=>window.__orbrunMapLifecycle.receive({msg:'ui-pop'}))
    await expect(body).toHaveCount(0)
  }
  expect(count).toBeGreaterThan(0)
  await page.close()
})
