import { expect } from '@playwright/test'
import { androidUserAgent, smoke, test } from './fixtures'

const resumeCases = [
  { event: 'visibilitychange', mobile: true },
  { event: 'contextrestored', mobile: false },
  { event: 'pageshow', mobile: false },
] as const

for (const { event, mobile } of resumeCases) {
  test.describe(event, () => {
    if (mobile) test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: androidUserAgent })

    test('repaints the dungeon after losing cached tile pixels', smoke, async ({ page }) => {
      await page.addInitScript(() => {
        // Simulate the browser discarding canvas pixels while keeping the cached objects alive.
        const rasters = new Set<OffscreenCanvas>()
        const drawImage = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, ...args: number[]) {
          if (this.canvas.classList.contains('view') && image instanceof OffscreenCanvas) rasters.add(image)
          Reflect.apply(drawImage, this, [image, ...args])
        }
        document.addEventListener('discard-tile-rasters', () => {
          for (const raster of rasters) raster.width = raster.width
          rasters.clear()
        })
        localStorage.setItem('orbrun.settings', JSON.stringify({ depthIdleIntensity: 0, depthFoliageSway: 0, liquidMotion: 0 }))
      })
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await expect(page.locator('.hud .stats')).toContainText('Mara')
      const canvas = page.locator('canvas.view')
      const sample = () => canvas.evaluate(node => {
        const point = window.__orbrunMapLifecycle.projectCell(11, 6)!
        const x = Math.round(point.x * devicePixelRatio), y = Math.round(point.y * devicePixelRatio)
        return Array.from((node as HTMLCanvasElement).getContext('2d')!.getImageData(x - 4, y - 4, 9, 9).data)
      })
      await expect.poll(async () => new Set(await sample()).size).toBeGreaterThan(4)
      const tiles = await sample()

      await canvas.evaluate((node, event) => {
        if (event === 'visibilitychange') {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true })
          document.dispatchEvent(new Event(event))
        }
        document.dispatchEvent(new Event('discard-tile-rasters'))
        const view = node as HTMLCanvasElement
        view.width = view.width
        if (event === 'visibilitychange') {
          Reflect.deleteProperty(document, 'hidden')
          document.dispatchEvent(new Event(event))
        } else if (event === 'pageshow') {
          window.dispatchEvent(new PageTransitionEvent(event, { persisted: true }))
        } else node.dispatchEvent(new Event(event))
      }, event)

      await expect.poll(sample).toEqual(tiles)
      const state = await page.evaluate(() => window.__orbrunMapLifecycle.snapshot())
      expect(state).toMatchObject({ presentation: 'dungeon', sent: [] })
    })
  })
}
