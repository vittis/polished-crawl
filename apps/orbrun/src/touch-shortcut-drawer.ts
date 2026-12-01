import { TOUCH_BUTTON_H } from './grid/console'
import { MOBILE_GAP } from './grid/mobile'
import type { ShortcutDrawerDirection } from './settings'
import { STARTER_DRAWER_SLOTS } from './touch-shortcuts'

type Point = { x: number; y: number }
type Edges = { left: number; right: number; top: number; bottom: number }
type DefaultPlacement = Omit<Edges, 'right'>
type Orientation = 'portrait' | 'landscape'
type Press = { pointer: number; start: Point; center: Point; moved: boolean }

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

function listHeight(space: number) {
  // Keep room for Add whenever another full row fits, even while Add is hidden.
  const rows = clamp(Math.floor((space + MOBILE_GAP) / (TOUCH_BUTTON_H + MOBILE_GAP)), 0, STARTER_DRAWER_SLOTS + 1)
  return rows ? rows * (TOUCH_BUTTON_H + MOBILE_GAP) - MOBILE_GAP : 0
}

export class ShortcutDrawerPosition {
  private positions = loadPositions()
  private orientation: Orientation = 'portrait'
  private direction: ShortcutDrawerDirection = 'Auto'
  private frame?: Edges
  private defaults?: DefaultPlacement
  private center: Point = { x: 0, y: 0 }
  private press?: Press
  fits = false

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

  place(defaults: DefaultPlacement | null | undefined, frame: Edges | null, landscape: boolean, direction: ShortcutDrawerDirection) {
    const orientation = landscape ? 'landscape' : 'portrait'
    if (orientation !== this.orientation || direction !== this.direction || !frame) this.cancel()
    this.orientation = orientation
    this.direction = direction
    this.frame = frame ?? undefined
    this.defaults = defaults ?? undefined
    this.layout(this.press?.moved ? this.center : undefined)
  }

  private layout(drag?: Point) {
    const frame = this.frame
    const defaults = this.defaults
    const saved = this.positions[this.orientation]
    this.fits = false
    if (!frame || !(defaults || saved || drag)) return

    const landscape = this.orientation === 'landscape'
    const side = this.direction === 'Auto' ? (landscape ? 'Up' : 'Left') : this.direction
    const vertical = side === 'Up' || side === 'Down'
    const backward = side === 'Left' || side === 'Up'
    const custom = drag ?? (saved && {
      x: frame.left + saved.x * (frame.right - frame.left),
      y: frame.top + saved.y * (frame.bottom - frame.top),
    })
    const top = Math.max(frame.top, defaults?.top ?? frame.top)
    const bottom = Math.min(frame.bottom, defaults?.bottom ?? frame.bottom)
    const toggleSpace = vertical ? TOGGLE_SIZE + 2 * MOBILE_GAP : 0
    const height = listHeight(bottom - top - toggleSpace)
      || (custom ? listHeight(frame.bottom - frame.top - toggleSpace) : 0)
    if (!height) return
    // Measure from the closed toggle. The open toggle travels past the list, whose
    // height depends on the available space alone so editing or dragging won't resize it.
    const travel = (vertical ? height : TOUCH_BUTTON_H) + 2 * MOBILE_GAP
    const track = custom ? frame : { ...frame, top, bottom }
    const preferred = custom ?? {
      x: (defaults?.left ?? frame.right) + (landscape ? TOUCH_BUTTON_H / 2 : -RADIUS),
      y: landscape ? (side === 'Down' ? top + RADIUS : bottom - RADIUS) : (top + bottom) / 2,
    }
    const x = vertical ? clamp(preferred.x, frame.left + TOUCH_BUTTON_H / 2, frame.right - TOUCH_BUTTON_H / 2)
      : clamp(preferred.x, frame.left + RADIUS + (backward ? travel : 0), frame.right - RADIUS - (backward ? 0 : travel))
    const y = vertical
      ? clamp(preferred.y, track.top + RADIUS + (backward ? travel : 0), track.bottom - RADIUS - (backward ? 0 : travel))
      : clamp(preferred.y, track.top + RADIUS, track.bottom - RADIUS)

    const panelEdge = RADIUS - MOBILE_GAP
    const panelLeft = vertical ? x - TOUCH_BUTTON_H / 2
      : backward ? x + panelEdge - TOUCH_BUTTON_H : x - panelEdge
    const panelTop = vertical ? backward ? y + panelEdge - height : y - panelEdge
      : clamp(y - height / 2, track.top, track.bottom - height)
    const slide = backward ? -travel : travel
    this.fits = true
    this.center = { x, y }
    this.drawer.dataset.side = side.toLowerCase()
    const style = this.drawer.style
    style.left = x + 'px'
    style.top = y + 'px'
    style.setProperty('--drawer-panel-x', panelLeft - x + 'px')
    style.setProperty('--drawer-panel-y', panelTop - y + 'px')
    style.setProperty('--drawer-list-height', height + 'px')
    style.setProperty('--drawer-travel-x', (vertical ? 0 : slide) + 'px')
    style.setProperty('--drawer-travel-y', (vertical ? slide : 0) + 'px')
  }
}
