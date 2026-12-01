import { TOUCH_BUTTON_H } from './grid/console'
import { MOBILE_GAP } from './grid/mobile'
import { defaultSettings, type Settings } from './settings'

type Point = { x: number; y: number }
type Edges = { left: number; right: number; top: number; bottom: number }
type DefaultPlacement = Omit<Edges, 'right'>
type Orientation = 'portrait' | 'landscape'
type Press = { pointer: number; start: Point; center: Point; moved: boolean }
type DrawerSettings = Pick<Settings, 'shortcutDrawerDirection' | 'shortcutDrawerVisibleCount'>

const POSITION_KEY = 'orbrun.shortcut-drawer-position.v1'
const TOGGLE_SIZE = 24
const RADIUS = TOGGLE_SIZE / 2
const DRAG_SLOP = 6

function loadPositions(): Partial<Record<Orientation, Point>> {
  const positions: Partial<Record<Orientation, Point>> = {}
  try {
    const saved = JSON.parse(localStorage.getItem(POSITION_KEY) ?? 'null') as typeof positions | null
    for (const orientation of ['portrait', 'landscape'] as const) {
      const point = saved?.[orientation]
      if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) positions[orientation] = point
    }
  } catch { /* Use the default position. */ }
  return positions
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

export class ShortcutDrawerPosition {
  private positions = loadPositions()
  private orientation: Orientation = 'portrait'
  private settings: DrawerSettings = defaultSettings
  private frame?: Edges
  private defaults?: DefaultPlacement
  private center: Point = { x: 0, y: 0 }
  private press?: Press
  placed = false

  constructor(private drawer: HTMLElement, private toggle: HTMLButtonElement, activate: () => void) {
    drawer.style.setProperty('--drawer-toggle-size', TOGGLE_SIZE + 'px')
    let tapped = false
    toggle.addEventListener('click', ev => {
      if (!ev.detail || tapped) activate()
      tapped = false
    })
    toggle.addEventListener('contextmenu', ev => ev.preventDefault())
    toggle.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || !ev.isPrimary || this.press) return
      tapped = false
      this.press = { pointer: ev.pointerId, start: { x: ev.clientX, y: ev.clientY }, center: this.center, moved: false }
      toggle.setPointerCapture(ev.pointerId)
    })
    toggle.addEventListener('pointermove', ev => {
      const press = this.press
      if (press?.pointer !== ev.pointerId) return
      const dx = ev.clientX - press.start.x, dy = ev.clientY - press.start.y
      if (!press.moved) {
        if (Math.hypot(dx, dy) < DRAG_SLOP) return
        press.moved = true
        toggle.setAttribute('data-moving', '')
      }
      this.layout({ x: press.center.x + dx, y: press.center.y + dy })
    })
    toggle.addEventListener('pointerup', ev => {
      const press = this.press
      if (press?.pointer !== ev.pointerId) return
      if (press.moved && this.frame) {
        const { left, right, top, bottom } = this.frame
        this.positions[this.orientation] = {
          x: (this.center.x - left) / (right - left), y: (this.center.y - top) / (bottom - top),
        }
        try { localStorage.setItem(POSITION_KEY, JSON.stringify(this.positions)) } catch { /* Keep the current placement. */ }
      }
      tapped = !press.moved
      // Let the browser finish the click while capture still targets the toggle.
      // Opening on pointerup would put a shortcut under the pending click.
      this.cancel(false)
    })
    for (const event of ['pointercancel', 'lostpointercapture'] as const) {
      toggle.addEventListener(event, ev => { if (this.press?.pointer === ev.pointerId) this.cancel() })
    }
  }

  cancel(releaseCapture = true) {
    const press = this.press
    if (!press) return
    this.press = undefined
    if (releaseCapture && this.toggle.hasPointerCapture(press.pointer)) this.toggle.releasePointerCapture(press.pointer)
    this.toggle.removeAttribute('data-moving')
    if (press.moved) this.layout()
  }

  place(defaults: DefaultPlacement | null | undefined, frame: Edges | null, landscape: boolean, settings: DrawerSettings) {
    const orientation = landscape ? 'landscape' : 'portrait'
    if (orientation !== this.orientation || !frame) this.cancel()
    this.orientation = orientation
    this.settings = settings
    this.frame = frame ?? undefined
    this.defaults = defaults ?? undefined
    this.layout(this.press?.moved ? this.center : undefined)
  }

  private layout(drag?: Point) {
    const frame = this.frame
    const defaults = this.defaults
    const saved = this.positions[this.orientation]
    this.placed = false
    if (!frame || !(defaults || saved || drag)) return

    const landscape = this.orientation === 'landscape'
    const { shortcutDrawerDirection: side, shortcutDrawerVisibleCount: count } = this.settings
    const vertical = side === 'Up' || side === 'Down'
    const custom = drag ?? (saved && {
      x: frame.left + saved.x * (frame.right - frame.left),
      y: frame.top + saved.y * (frame.bottom - frame.top),
    })
    const top = Math.max(frame.top, defaults?.top ?? frame.top)
    const bottom = Math.min(frame.bottom, defaults?.bottom ?? frame.bottom)
    const extent = count * (TOUCH_BUTTON_H + MOBILE_GAP) - MOBILE_GAP
    const gap = RADIUS + MOBILE_GAP
    const defaultCenter = {
      x: (defaults?.left ?? frame.right) + (landscape ? TOUCH_BUTTON_H / 2 : -RADIUS),
      y: (top + bottom) / 2,
    }
    switch (side) {
      case 'Down': defaultCenter.y = Math.max(top + RADIUS, Math.min(defaultCenter.y, bottom - gap - extent)); break
      case 'Up': defaultCenter.y = Math.min(bottom - RADIUS, Math.max(defaultCenter.y, top + gap + extent)); break
      case 'Right': defaultCenter.x = Math.min(defaultCenter.x, frame.right - gap - extent); break
    }
    const preferred = custom ?? defaultCenter
    // Only the toggle itself needs to stay inside the safe area when dragged.
    const x = clamp(preferred.x, frame.left + RADIUS, frame.right - RADIUS)
    const y = clamp(preferred.y, frame.top + RADIUS, frame.bottom - RADIUS)
    const halfTile = TOUCH_BUTTON_H / 2
    const panelLeft = vertical ? clamp(x - halfTile, frame.left, frame.right - TOUCH_BUTTON_H)
      : side === 'Left' ? x - gap : x + gap
    const panelTop = vertical ? side === 'Up' ? y - gap : y + gap
      : clamp(y - halfTile, frame.top, frame.bottom - TOUCH_BUTTON_H)
    // The rail scrolls in the space on its selected side. Its size never constrains the toggle.
    const room = vertical
      ? side === 'Up' ? panelTop - frame.top : frame.bottom - panelTop
      : side === 'Left' ? panelLeft - frame.left : frame.right - panelLeft
    this.placed = true
    this.center = { x, y }
    this.drawer.dataset.side = side.toLowerCase()
    const style = this.drawer.style
    style.setProperty('--drawer-x', x + 'px')
    style.setProperty('--drawer-y', y + 'px')
    style.setProperty('--drawer-panel-x', panelLeft + 'px')
    style.setProperty('--drawer-panel-y', panelTop + 'px')
    style.setProperty('--drawer-list-span', Math.max(0, Math.min(extent, room)) + 'px')
  }
}
