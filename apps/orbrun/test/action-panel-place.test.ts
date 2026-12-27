// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import { defaultSettings } from '../src/settings'
import { Hud } from '../src/hud'
import { GridHost } from '../src/grid/host'
import { gameSplit } from '../src/grid/console'
import { initialState, reduce } from '@orbrun/webtiles'
import { emptyScene } from '@orbrun/scene'

/** the HUD on a 1600×900 screen, and where it put the action panel: its left edge is the strip's own left edge */
function place(opts: { minimapSize?: 'Small' | 'Medium' | 'Large'; hideStats?: boolean; hideSidebar?: boolean; mapView?: boolean; phone?: boolean; dungeon?: boolean; width?: number } = {}) {
  const host = document.createElement('div')
  Object.defineProperty(host, 'clientWidth', { value: opts.width ?? 1600 })
  Object.defineProperty(host, 'clientHeight', { value: 900 })
  document.body.append(host)
  const actions: unknown[] = []
  const hud = new Hud(host, { onSelectMonster() {}, onBarAction(action) { actions.push(action) }, onMinimapClick() {}, onPanelItem() {}, onPanelShow() {} })
  if (opts.minimapSize) hud.setMinimapAppearance({ ...defaultSettings, minimapSize: opts.minimapSize })
  if (opts.dungeon) hud.setMinimapEnabled(false)
  const grid = new GridHost(host, 16)
  grid.setLeast(!!opts.phone)
  const cells = gameSplit(grid.grid, 7, undefined, 0, 0, undefined, 0, 0, 0, opts.dungeon)
  // game.ts gives the HUD the whole view as the free part while the level map is open, the panes stepping aside
  const free = opts.mapView ? cells.view : cells.clear
  hud.layout(grid, cells, free, { stats: !!opts.hideStats, sidebar: !!opts.hideSidebar, messages: false })
  const panel = (hud as unknown as { actionPanel: HTMLElement }).actionPanel
  const stats = grid.px(cells.stats)
  const side = grid.px(cells.sidebar)
  const minimapW = Number.parseFloat((hud as unknown as { minimapCanvas: HTMLCanvasElement }).minimapCanvas.style.width) || 0
  return {
    hud, host, grid, cells, actions,
    left: Number.parseFloat(panel.style.left),
    top: Number.parseFloat(panel.style.top),
    statsRight: stats.left + stats.width,
    statsLeft: stats.left,
    statsBottom: stats.top + stats.height,
    sidebarTop: side.top,
    minimapLeft: side.left + (side.width - minimapW) / 2,
    freeRight: grid.px(free).left + grid.px(free).width,
    cell: grid.grid.cw,
    minimapW,
    width: (hud as unknown as { panelBox: { width: number } }).panelBox.width,
  }
}

it('opens message history from a click on the live log without interrupting targeting', () => {
  const { hud, host, grid, actions } = place({ dungeon: true })
  const st = initialState()
  const scene = emptyScene()
  st.messages.lines.push({ text: 'You hit the rat.', turn: 1, channel: 0 })
  const update = (mode: string, spectating = false) => hud.update(st, scene, { mode, layer: 'macro', hostilesInView: 0 } as never, 'xbox', null, spectating, 'mouse', false)
  const log = host.querySelector<HTMLElement>('.messages')!
  update('command')
  expect(log.classList.contains('history-available')).toBe(true)
  Array.from(log.querySelectorAll<HTMLElement>('.line span')).find(el => el.textContent?.includes('You hit the rat.'))!.click()
  expect(actions).toEqual([{ kind: 'keys', seq: [{ key: 16 }], label: 'Message history' }])
  for (const [mode, spectating] of [['targeting', false], ['command', true]] as const) {
    update(mode, spectating)
    expect(log.classList.contains('history-available')).toBe(false)
    log.click()
  }
  expect(actions).toHaveLength(1)
  hud.destroy(); grid.destroy(); host.remove()
})

describe('the action panel stands in the strip between the stats pane and the minimap', () => {
  it('keeps the list below wrapped character statuses and restores its position', () => {
    const { hud, host, grid, cells } = place({ dungeon: true })
    const st = initialState(), scene = emptyScene()
    const update = () => hud.update(st, scene, { mode: 'command', layer: 'macro', hostilesInView: 0 } as never, 'xbox', null, false, 'keyboard', false)
    update()
    const sidebar = host.querySelector<HTMLElement>('.sidebar')!
    const originalTop = parseFloat(sidebar.style.top)
    expect(sidebar.querySelector<HTMLElement>('.chat-space')!.hidden).toBe(true)
    reduce(st, { msg: 'player', status: Array.from({ length: 30 }, (_, i) => ({ light: 'LongStatus' + i, text: 'LongStatus' + i, col: 7 })) })
    update()
    const rows = host.querySelector('.stats')!.children.length - 1
    const statsBottom = grid.px(cells.stats).top + rows * grid.grid.ch
    expect(parseFloat(sidebar.style.top)).toBeGreaterThan(statsBottom)
    expect(parseFloat(sidebar.style.top)).toBeGreaterThan(originalTop)
    reduce(st, { msg: 'player', status: [] })
    update()
    expect(parseFloat(sidebar.style.top)).toBe(originalTop)
    hud.destroy(); grid.destroy(); host.remove()
  })
  it('keeps long narrow character sheets and lists in scrollable bands above the prompts', () => {
    const { hud, host, grid, cells } = place({ dungeon: true, width: 390 })
    const st = initialState()
    reduce(st, { msg: 'player', status: Array.from({ length: 30 }, (_, i) => ({ light: 'LongStatus' + i, text: 'LongStatus' + i, col: 7 })) })
    hud.update(st, emptyScene(), { mode: 'command', layer: 'macro', hostilesInView: 0 } as never, 'xbox', null, false, 'keyboard', false)
    const stats = host.querySelector<HTMLElement>('.stats')!
    const sidebar = host.querySelector<HTMLElement>('.sidebar')!
    expect(host.querySelector('.hud')!.classList.contains('stacked-desktop')).toBe(true)
    expect(stats.style.height).not.toBe('auto')
    expect(stats.children.length - 1).toBeGreaterThan(cells.stats.h)
    expect(parseFloat(sidebar.style.top)).toBe(grid.px(cells.sidebar).top)
    expect(parseFloat(sidebar.style.top) + parseFloat(sidebar.style.height)).toBeLessThan(grid.px(cells.clear).top)
    expect(sidebar.querySelector('.statuses')).not.toBeNull()
    const scrollFoot = sidebar.querySelector<HTMLElement>('.chat-space')!
    expect(scrollFoot.hidden).toBe(false)
    expect(scrollFoot).toBe(sidebar.lastElementChild)
    expect(parseFloat(scrollFoot.style.height)).toBe(2 * grid.grid.ch)
    for (const selector of ['.actionbar', '.menubar']) {
      expect(host.querySelector<HTMLElement>(selector)!.style.maxHeight).toBe(grid.px(cells.clear).height + 'px')
    }
    hud.destroy(); grid.destroy(); host.remove()
  })
  it('moves the dungeon character pane right, leaves the item strip left and starts the list below the character', () => {
    const p = place({ dungeon: true })
    expect(p.statsLeft).toBeGreaterThan(place().statsLeft)
    expect(p.statsRight).toBeGreaterThan(p.freeRight)
    expect(p.sidebarTop).toBeGreaterThan(p.statsBottom)
    expect(p.left).toBeLessThan(p.statsLeft)
    expect(p.width).toBeGreaterThan(0)
    expect(p.left + p.width).toBeLessThanOrEqual(p.statsLeft)
    expect(p.minimapW).toBe(0)
  })
  it('is left aligned in the strip, along the top of the view, as action_panel.js stands it in the dungeon corner', () => {
    const p = place()
    expect(p.minimapW).toBeGreaterThan(0)
    // a gutter clear of the stats pane, and well short of the minimap it must not reach
    expect(p.left).toBeGreaterThan(p.statsRight)
    expect(p.left).toBeCloseTo(p.statsRight + p.cell, -1)
    expect(p.left).toBeLessThan(p.minimapLeft)
    expect(p.top).toBeCloseTo(3, 0)
  })
  it('keeps its left edge when the minimap size changes', () => {
    const wide = place({ minimapSize: 'Small' })
    expect(wide.minimapW).toBeLessThan(place().minimapW)
    expect(wide.left).toBe(place().left)
    expect(wide.left).toBeLessThan(wide.minimapLeft)
  })
  it('takes the room a pane that has stepped aside leaves', () => {
    // the new-game chooser hides the stats pane: the strip reaches the view's left edge
    const noStats = place({ hideStats: true })
    expect(noStats.left).toBeLessThan(place().left)
    // the level map hides both and gives the HUD the whole view: the strip starts at the screen's own edge
    const bare = place({ hideStats: true, hideSidebar: true, mapView: true })
    expect(bare.left).toBeCloseTo(noStats.left, -1)
  })
})

describe('on a phone', () => {
  it('has no strip for the action panel, upright or on its side: it stands nowhere', () => {
    expect(place({ phone: true }).width).toBe(0)
    expect(place().width).toBeGreaterThan(0)
  })
})
