import { expect } from '@playwright/test'
import { result, smoke, test } from './fixtures'
import type {} from '../../apps/orbrun/testbed/live-animation'

// Real ZIP worker, IndexedDB, browser decoding and AudioContext; only the pack HTTP response is local.
test('audio settings load OSP, persist cache and volume, import ZIPs and remove cached assets', smoke, async ({ page }) => {
  const { audioArchive, audioStarts, observeAudio } = await import('./audio-fixture')
  await observeAudio(page)
  await page.routeWebSocket(/wss?:\/\//, socket => socket.close())
  let downloads = 0
  let failUpdate = false
  await page.route('https://osp.nemelex.cards/build/latest.zip', route => {
    downloads++
    if (failUpdate) return route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } })
    return route.fulfill({ body: audioArchive(), contentType: 'application/zip', headers: { 'access-control-allow-origin': '*' } })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/settings/audio')
  await expect(page.locator('.audio-status')).toContainText('Download CNC')
  expect(downloads).toBe(0)
  await page.getByRole('button', { name: 'Sound effects next', exact: true }).click()
  await page.getByRole('button', { name: 'Master volume previous', exact: true }).click()
  await page.getByRole('button', { name: 'Download / refresh OSP', exact: true }).click()
  await expect(page.locator('.audio-status')).toContainText('3 sound rules ready')
  await page.getByText('Test sound', { exact: true }).click()
  await expect.poll(() => audioStarts(page)).toBe(1)
  const requestsBeforeFailedUpdate = downloads
  failUpdate = true
  await page.getByRole('button', { name: 'Download / refresh OSP', exact: true }).click()
  await expect(page.locator('.audio-status')).toHaveText('OSP download failed (503)')
  await page.getByText('Test sound', { exact: true }).click()
  await expect.poll(() => audioStarts(page)).toBe(2)
  expect(downloads).toBe(requestsBeforeFailedUpdate + 1)
  await page.reload()
  await expect(page.locator('.audio-status')).toContainText('3 sound rules ready')
  expect(downloads).toBe(requestsBeforeFailedUpdate + 1)
  await expect(page.locator('[data-focus="setting:Master volume"] .val')).toHaveText('65%')
  await page.getByText('Test sound', { exact: true }).click()
  await expect.poll(() => audioStarts(page)).toBe(1)
  const choosing = page.waitForEvent('filechooser')
  await page.getByText('Import OSP ZIP', { exact: true }).click()
  await (await choosing).setFiles({ name: 'local-osp.zip', mimeType: 'application/zip', buffer: audioArchive() })
  await expect(page.locator('.audio-status')).toContainText('3 sound rules ready')
  await page.getByText('Remove cached pack', { exact: true }).click()
  await expect(page.locator('.audio-status')).toContainText('removed')
  await page.reload()
  await expect(page.locator('.audio-status')).toContainText('Download CNC')
  expect(downloads).toBe(requestsBeforeFailedUpdate + 1)
})

test('the game settings start OSP on a single click and cancel it on a double click', smoke, async ({ page }) => {
  let reply!: () => void
  const wait = new Promise<void>(resolve => { reply = resolve })
  let downloads = 0
  await page.route('**/build/latest.zip', async route => {
    downloads++
    await wait
    await route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } })
  })
  try {
    await page.goto('/testbed/map-lifecycle.html?spectating')
    await page.addStyleTag({ content: '#controls { display: none }' })
    await page.getByRole('button', { name: 'Open system menu', exact: true }).click()
    await page.locator('.sysmenu').getByRole('button', { name: 'Settings', exact: true }).click()
    await page.locator('.settings-groups').getByText('Audio', { exact: true }).click()
    const row = page.getByRole('button', { name: 'Download / refresh OSP', exact: true })
    await row.getByText('Download / refresh OSP', { exact: true }).click()
    await expect(row.locator('.audio-status')).toHaveText('Connecting to CNC for the OSP download…')
    await expect.poll(() => downloads).toBe(1)
    await row.getByText('Download / refresh OSP', { exact: true }).dblclick()
    await expect(row.locator('.audio-status')).toHaveText('Sound loading cancelled. Download or import a pack to try again.')
    expect(downloads).toBe(1)
    await row.getByText('Download / refresh OSP', { exact: true }).click()
    await expect.poll(() => downloads).toBe(2)
    reply()
    await expect(row.locator('.audio-status')).toHaveText('OSP download failed (503)')
  } finally { reply() }
})

test('live sounds follow confirmed message occurrences and stop on screen teardown', smoke, async ({ page }) => {
  const { audioArchive, audioStarts, observeAudio } = await import('./audio-fixture')
  await observeAudio(page)
  await page.routeWebSocket(/wss?:\/\//, socket => socket.close())
  await page.route('https://osp.nemelex.cards/build/latest.zip', route => route.fulfill({ body: audioArchive(), contentType: 'application/zip', headers: { 'access-control-allow-origin': '*' } }))
  await page.goto('/settings/audio')
  await page.getByRole('button', { name: 'Sound effects next', exact: true }).click()
  await page.getByText('Download / refresh OSP', { exact: true }).click()
  await expect(page.locator('.audio-status')).toContainText('3 sound rules ready')
  await page.goto('/testbed/live-animation.html')
  await expect.poll(async () => (await result(page)).playerOnLevel).toBe(true)
  await page.evaluate(async () => {
    // Vite-only inspection of the same controller owned by this real GameScreen.
    const path = '/src/audio/controller.ts'
    const { audio } = await import(path)
    await new Promise<void>(resolve => {
      if (audio().snapshot().info) { resolve(); return }
      const off = audio().subscribe((s: { info?: unknown }) => { if (s.info) { off(); resolve() } })
    })
  })
  // A real gesture unlocks Web Audio without sending a game command.
  await page.locator('#controls').click({ position: { x: 2, y: 2 } })
  const receive = (text: string, rollback = 0) => page.evaluate(({ text, rollback }) => {
    const fixture = window.__orbrunLiveAnimation
    fixture.receive({ msg: 'msgs', rollback, messages: [{ text, turn: 1 }] })
  }, { text, rollback })
  await receive('You hit the goblin.')
  await expect.poll(() => audioStarts(page)).toBe(1)
  await receive('You hit the goblin. You miss the goblin.', 1)
  await expect.poll(() => audioStarts(page)).toBe(2)
  await receive('You hit the goblin. You miss the goblin.', 1)
  await receive('You hit the goblin.')
  await expect.poll(() => audioStarts(page)).toBe(3)
  await page.evaluate(() => {
    const fixture = window.__orbrunLiveAnimation
    fixture.receive({ msg: 'msgs', messages: [{ text: 'You hit the goblin.' }] })
    fixture.destroy()
  })
  // Worker replies and browser audio callbacks must not revive a destroyed screen.
  await page.waitForTimeout(150)
  expect(await audioStarts(page)).toBe(3)
})
