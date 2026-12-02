import { HOLD_MS } from './bindings'
import { h } from './dom'
import { TOUCH_BUTTON_H } from './grid/console'
import { MOBILE_GAP } from './grid/mobile'
import type { Settings, ShortcutDrawerDirection } from './settings'

type Point = { x: number; y: number }
export type DrawerBounds = { left: number; right: number; top: number; bottom: number }
type DefaultPlacement = Pick<DrawerBounds, 'top' | 'bottom'> & ({ left: number } | { anchorX: number })
type Orientation = 'portrait' | 'landscape'
type Press = { pointer: number; start: Point; center: Point; moved: boolean; timer?: number }
type HoldAction = { enabled: () => boolean; activate: () => void }
type DrawerGeometry = { direction: ShortcutDrawerDirection; span: number; thickness: number; toggleSize?: number; fitVerticalRail?: boolean }

const POSITION_KEY = 'orbrun.shortcut-drawer-position.v1'
const TOGGLE_SIZE = 24
const DRAG_SLOP = 6

export function shortcutDrawerAddButton(disabled = false) {
  return h('button', {
    type: 'button', class: 'tb shortcut-drawer-add', 'aria-label': 'Add shortcut', 'aria-haspopup': 'dialog', disabled,
  }, h('span', { class: 'shortcut-plus', 'aria-hidden': 'true' }), h('span', { class: 'label' }, 'Add'))
}

export function showShortcutDrawerAdd(settings: Settings, shortcutCount: number) {
  return settings.shortcutDrawerShowAdd || shortcutCount < settings.shortcutDrawerVisibleCount
}

export function styleShortcutDrawer(drawer: HTMLElement, settings: Settings): DrawerGeometry {
  const size = Math.round(TOUCH_BUTTON_H * settings.shortcutDrawerSize / 100)
  const toggleSize = Math.round(TOGGLE_SIZE * settings.shortcutDrawerToggleSize / 100)
  const gap = settings.shortcutDrawerSpacing
  drawer.style.setProperty('--tb-w', size + 'px')
  drawer.style.setProperty('--drawer-toggle-size', toggleSize + 'px')
  drawer.style.setProperty('--drawer-gap', gap + 'px')
  drawer.style.setProperty('--drawer-background-opacity', String(settings.shortcutDrawerBackgroundOpacity / 100))
  drawer.style.setProperty('--drawer-content-opacity', String(settings.shortcutDrawerContentOpacity / 100))
  return {
    direction: settings.shortcutDrawerDirection,
    span: settings.shortcutDrawerVisibleCount * (size + gap) - gap,
    thickness: size,
    toggleSize,
  }
}

function loadPositions(key: string): Partial<Record<Orientation, Point>> {
  const positions: Partial<Record<Orientation, Point>> = {}
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as typeof positions | null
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
  private positions: ReturnType<typeof loadPositions>
  private orientation: Orientation = 'portrait'
  private geometry?: DrawerGeometry
  private frame?: DrawerBounds
  private defaults?: DefaultPlacement
  private center: Point = { x: 0, y: 0 }
  private press?: Press
  placed = false

  constructor(
    private drawer: HTMLElement, private toggle: HTMLButtonElement, activate: () => void,
    private positionKey: string | null = POSITION_KEY, hold?: HoldAction,
  ) {
    this.positions = positionKey === null ? {} : loadPositions(positionKey)
    drawer.style.setProperty('--drawer-toggle-size', TOGGLE_SIZE + 'px')
    toggle.addEventListener('click', ev => { if (!ev.detail) activate() })
    if (hold) {
      toggle.addEventListener('keydown', ev => {
        if (ev.key !== 'Enter' || !ev.shiftKey || !hold.enabled()) return
        ev.preventDefault()
        if (!ev.repeat) hold.activate()
      })
      // A held touch can open the dialog before release, so suppress its compatibility click.
      toggle.addEventListener('touchstart', ev => {
        if (hold.enabled()) ev.preventDefault()
      }, { passive: false })
    }
    toggle.addEventListener('contextmenu', ev => ev.preventDefault())
    toggle.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || !ev.isPrimary || this.press) return
      this.press = { pointer: ev.pointerId, start: { x: ev.clientX, y: ev.clientY }, center: this.center, moved: false }
      if (hold?.enabled()) this.press.timer = window.setTimeout(() => {
        if (!hold.enabled()) return
        this.cancel(false)
        hold.activate()
      }, HOLD_MS)
      toggle.setPointerCapture(ev.pointerId)
    })
    toggle.addEventListener('pointermove', ev => {
      const press = this.press
      if (press?.pointer !== ev.pointerId) return
      const dx = ev.clientX - press.start.x, dy = ev.clientY - press.start.y
      if (!press.moved) {
        if (Math.hypot(dx, dy) < DRAG_SLOP) return
        window.clearTimeout(press.timer)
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
        if (this.positionKey !== null) {
          try { localStorage.setItem(this.positionKey, JSON.stringify(this.positions)) } catch { /* Keep the current placement. */ }
        }
      }
      // Touch browsers can suppress the synthesized click after a drag.
      this.cancel(false)
      if (!press.moved) activate()
    })
    for (const event of ['pointercancel', 'lostpointercapture'] as const) {
      toggle.addEventListener(event, ev => { if (this.press?.pointer === ev.pointerId) this.cancel() })
    }
  }

  get pressing() { return !!this.press }

  setToggleHidden(hidden: boolean) {
    if (this.toggle.hidden === hidden) return
    this.cancel()
    this.toggle.hidden = hidden
  }

  cancel(releaseCapture = true) {
    const press = this.press
    if (!press) return
    window.clearTimeout(press.timer)
    this.press = undefined
    if (releaseCapture && this.toggle.hasPointerCapture(press.pointer)) this.toggle.releasePointerCapture(press.pointer)
    this.toggle.removeAttribute('data-moving')
    if (press.moved) this.layout()
  }

  place(defaults: DefaultPlacement | null | undefined, frame: DrawerBounds | null, landscape: boolean, geometry: DrawerGeometry) {
    const orientation = landscape ? 'landscape' : 'portrait'
    if (orientation !== this.orientation || !frame) this.cancel()
    this.orientation = orientation
    this.geometry = geometry
    this.frame = frame ?? undefined
    this.defaults = defaults ?? undefined
    this.layout(this.press?.moved ? this.center : undefined)
  }

  private layout(drag?: Point) {
    const frame = this.frame
    const defaults = this.defaults
    const saved = this.positions[this.orientation]
    this.placed = false
    if (!frame || !this.geometry || !(defaults || saved || drag)) return

    const landscape = this.orientation === 'landscape'
    const { direction: side, span: extent, thickness, toggleSize = TOGGLE_SIZE, fitVerticalRail } = this.geometry
    const radius = toggleSize / 2
    const vertical = side === 'Up' || side === 'Down'
    const custom = drag ?? (saved && {
      x: frame.left + saved.x * (frame.right - frame.left),
      y: frame.top + saved.y * (frame.bottom - frame.top),
    })
    const top = Math.max(frame.top, defaults?.top ?? frame.top)
    const bottom = Math.min(frame.bottom, defaults?.bottom ?? frame.bottom)
    const gap = radius + MOBILE_GAP
    const defaultCenter = {
      x: defaults && 'anchorX' in defaults ? defaults.anchorX : (defaults?.left ?? frame.right) + (landscape ? Math.max(TOUCH_BUTTON_H / 2, radius) : -radius),
      y: (top + bottom) / 2,
    }
    switch (side) {
      case 'Down': defaultCenter.y = Math.max(top + radius, Math.min(defaultCenter.y, bottom - gap - extent)); break
      case 'Up': defaultCenter.y = Math.min(bottom - radius, Math.max(defaultCenter.y, top + gap + extent)); break
      case 'Right': defaultCenter.x = Math.min(defaultCenter.x, frame.right - gap - extent); break
    }
    const preferred = custom ?? defaultCenter
    // The editor can reserve room for the whole vertical preview while the toggle is dragged.
    const x = clamp(preferred.x, frame.left + radius, frame.right - radius)
    const minY = fitVerticalRail && side === 'Up' ? frame.top + gap + extent : frame.top + radius
    const maxY = fitVerticalRail && side === 'Down' ? frame.bottom - gap - extent : frame.bottom - radius
    const y = clamp(preferred.y, minY, maxY)
    const panelLeft = vertical ? clamp(x - thickness / 2, frame.left, frame.right - thickness)
      : side === 'Left' ? x - gap : x + gap
    const panelTop = vertical ? side === 'Up' ? y - gap : y + gap
      : clamp(y - thickness / 2, frame.top, frame.bottom - thickness)
    // The rail scrolls any tiles beyond the available span.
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
