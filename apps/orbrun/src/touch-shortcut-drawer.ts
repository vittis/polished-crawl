import { HOLD_MS } from './bindings'
import { TOUCH_BUTTON_H } from './grid/console'
import { MOBILE_GAP } from './grid/mobile'
import { STARTER_DRAWER_SLOTS } from './touch-shortcuts'

type Point = { x: number; y: number }
type Edges = { left: number; right: number; top: number; bottom: number }
type DefaultPlacement = Omit<Edges, 'right'>
type Orientation = 'portrait' | 'landscape'
type Press = { pointer: number; start: Point; center: Point; timer: ReturnType<typeof setTimeout>; held: boolean; moved: boolean }

const POSITION_KEY = 'orbrun.shortcut-drawer-position.v1'
const TOGGLE_SIZE = 24
const RADIUS = TOGGLE_SIZE / 2
const PANEL_GAP = RADIUS + MOBILE_GAP
const DRAG_SLOP = 8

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

function listHeight(space: number) {
  // Keep room for Add whenever another full row fits, even while Add is hidden.
  const rows = clamp(Math.floor((space + MOBILE_GAP) / (TOUCH_BUTTON_H + MOBILE_GAP)), 0, STARTER_DRAWER_SLOTS + 1)
  return rows ? rows * (TOUCH_BUTTON_H + MOBILE_GAP) - MOBILE_GAP : 0
}

export class ShortcutDrawerPosition {
  private positions = loadPositions()
  private orientation: Orientation = 'portrait'
  private frame?: Edges
  private defaults?: DefaultPlacement
  private center: Point = { x: 0, y: 0 }
  private press?: Press
  fits = false

  constructor(private drawer: HTMLElement, private toggle: HTMLButtonElement, activate: () => void) {
    drawer.style.setProperty('--drawer-toggle-size', TOGGLE_SIZE + 'px')
    toggle.addEventListener('click', ev => { if (!ev.detail) activate() })
    toggle.addEventListener('contextmenu', ev => ev.preventDefault())
    toggle.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || !ev.isPrimary || this.press) return
      const press: Press = {
        pointer: ev.pointerId, start: { x: ev.clientX, y: ev.clientY }, center: this.center,
        held: false, moved: false, timer: setTimeout(() => {
          press.held = true
          toggle.setAttribute('data-moving', '')
        }, HOLD_MS),
      }
      this.press = press
      toggle.setPointerCapture(ev.pointerId)
    })
    toggle.addEventListener('pointermove', ev => {
      const press = this.press
      if (press?.pointer !== ev.pointerId) return
      const dx = ev.clientX - press.start.x, dy = ev.clientY - press.start.y
      if (!press.held) {
        if (Math.hypot(dx, dy) >= DRAG_SLOP) this.cancel()
        return
      }
      if (!press.moved && Math.hypot(dx, dy) < DRAG_SLOP) return
      press.moved = true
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
      this.cancel()
      if (!press.held) activate()
    })
    for (const event of ['pointercancel', 'lostpointercapture'] as const) {
      toggle.addEventListener(event, ev => { if (this.press?.pointer === ev.pointerId) this.cancel() })
    }
  }

  cancel() {
    const press = this.press
    if (!press) return
    this.press = undefined
    clearTimeout(press.timer)
    if (this.toggle.hasPointerCapture(press.pointer)) this.toggle.releasePointerCapture(press.pointer)
    this.toggle.removeAttribute('data-moving')
    if (press.moved) this.layout()
  }

  place(defaults: DefaultPlacement | null | undefined, frame: Edges | null, landscape: boolean) {
    const orientation = landscape ? 'landscape' : 'portrait'
    if (orientation !== this.orientation || !frame) this.cancel()
    this.orientation = orientation
    this.frame = frame ?? undefined
    this.defaults = defaults ?? undefined
    this.layout(this.press?.moved ? this.center : undefined)
  }

  private layout(drag?: Point) {
    const frame = this.frame
    const defaults = this.defaults
    const saved = this.positions[this.orientation]
    this.fits = false
    if (!frame) return

    const landscape = this.orientation === 'landscape'
    const custom = drag ?? (saved && {
      x: frame.left + saved.x * (frame.right - frame.left),
      y: frame.top + saved.y * (frame.bottom - frame.top),
    })
    const track = custom ? frame : defaults
    if (!track) return
    const preferred = custom ?? {
      x: track.left + (landscape ? TOUCH_BUTTON_H / 2 : -RADIUS),
      y: landscape ? track.bottom - RADIUS : (track.top + track.bottom) / 2,
    }
    const x = clamp(preferred.x, frame.left + RADIUS, frame.right - RADIUS)
    const y = clamp(preferred.y, track.top + RADIUS, track.bottom - RADIUS)
    const above = y - track.top - PANEL_GAP
    const below = track.bottom - y - PANEL_GAP
    const opensUp = landscape && above >= below
    const opensLeft = !landscape && x - frame.left >= PANEL_GAP + TOUCH_BUTTON_H
    const height = listHeight(landscape ? Math.max(above, below) : track.bottom - track.top)
    if (!height) return

    const panelLeft = landscape ? clamp(x - TOUCH_BUTTON_H / 2, frame.left, frame.right - TOUCH_BUTTON_H)
      : opensLeft ? x - PANEL_GAP - TOUCH_BUTTON_H : x + PANEL_GAP
    const panelTop = landscape ? opensUp ? y - PANEL_GAP - height : y + PANEL_GAP
      : clamp(y - height / 2, track.top, track.bottom - height)
    this.fits = true
    this.center = { x, y }
    this.drawer.dataset.side = landscape ? opensUp ? 'up' : 'down' : opensLeft ? 'left' : 'right'
    const style = this.drawer.style
    style.left = x + 'px'
    style.top = y + 'px'
    style.setProperty('--drawer-panel-x', panelLeft - x + 'px')
    style.setProperty('--drawer-panel-y', panelTop - y + 'px')
    style.setProperty('--drawer-list-height', height + 'px')
  }
}
