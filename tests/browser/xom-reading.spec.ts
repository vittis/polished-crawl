import { expect, test } from '@playwright/test'
import type {} from '../../apps/orbrun/testbed/map-lifecycle'

for (const width of [320, 1280]) test(`Xom powers and log fit at ${width}px @smoke`, async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 800 }, hasTouch: width === 320 })
  try {
    await page.goto('/testbed/map-lifecycle.html?preview-touch')
    await page.waitForSelector('.touchbar button')
    await page.evaluate(async () => {
      const path = '/src/i18n/index.ts'
      await (await import(path)).setLang('zh')
      const { receive } = window.__orbrunMapLifecycle
      receive({ msg: 'msgs', messages: [{ text: 'Xom grants you chaotic knowledge of <lightblue>Magic Dart</lightblue>.', channel: 0, turn: 1234 }] })
      receive({ msg: 'ui-push', type: 'describe-god', title: 'Xom of Chaos', name: 'Xom', favour: 'A plaything of Xom.',
        description: 'Xom is a wild and unpredictable god of chaos, who seeks not worshippers but playthings with which to toy. Many choose to follow Xom in the hope of receiving fabulous rewards and mighty powers, but Xom is nothing if not capricious - throwing followers into peril almost as readily as saving them from it.',
        powers: "Mortals who attract Xom's interest through their devotion will be granted powerful chaos blessings.",
        powers_list: 'Granted powers: (Cost)\nYou have no special abilities.' })
    })
    const popup = page.locator('.type-describe-god')
    await expect(popup).toContainText('佐姆的玩物')
    await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-state', type: 'describe-god', pane: 1 }))
    await expect(popup).toContainText('星标')
    await expect(popup).toContainText('伪装')
    expect(await popup.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-pop' }))
    await expect(page.locator('.hud > .messages')).toContainText('混沌知识')
  } finally {
    await page.close()
  }
})
