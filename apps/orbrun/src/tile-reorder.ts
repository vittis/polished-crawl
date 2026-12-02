import type { ShortcutDrawerDirection } from './settings'

const DRAG_DISTANCE = 6
const TOUCH_HOLD_MS = 250
const EDGE_SCROLL_PX = 16

type Drag = {
  pointer: number
  item: HTMLElement
  startX: number
  startY: number
  x: number
  y: number
  hold?: number
  original?: HTMLElement[]
  rect?: DOMRect
  ghost?: HTMLElement
}
type Removal = { target: HTMLElement; remove: (id: string) => void }

/** Pick up a tile with a mouse drag or a touch hold in any scroll direction. */
export class TileReorder {
  enabled = true
  direction: ShortcutDrawerDirection = 'Right'
  private drag?: Drag
  private suppressClick = false
  private scrollFrame = 0
  private motion = new Map<HTMLElement, Animation>()

  constructor(
    private track: HTMLElement, private itemAttribute: 'data-spell' | 'data-shortcut-index',
    private onDrop: (ids: string[], moved: string) => void, private clipParent?: HTMLElement, private removal?: Removal,
  ) {
    track.addEventListener('pointerdown', ev => this.start(ev))
    track.addEventListener('pointermove', ev => this.update(ev))
    track.addEventListener('pointerup', ev => {
      if (ev.pointerId !== this.drag?.pointer) return
      if (this.drag.ghost && this.overRemovalTarget(ev.clientX, ev.clientY)) this.finish('remove')
      else this.finish(this.inside(ev.clientX, ev.clientY, this.visibleBounds()) ? 'reorder' : 'cancel')
    })
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
      track.addEventListener(type, ev => {
        if (ev.pointerId === this.drag?.pointer && (type === 'pointercancel' || ev.target === track)) this.cancel()
      })
    }
    track.addEventListener('pointerleave', () => { if (!this.drag?.ghost) this.cancel() })
    // A swipe starts native scrolling. Only a hold that already picked up a tile consumes the touchmove.
    track.addEventListener('touchmove', ev => {
      if (this.drag?.ghost && ev.touches.length === 1 && ev.cancelable) ev.preventDefault()
    }, { passive: false })
    track.addEventListener('contextmenu', ev => ev.preventDefault())
    track.addEventListener('click', ev => {
      if (this.suppressClick && ev.detail) {
        ev.preventDefault()
        ev.stopImmediatePropagation()
      }
    }, true)
  }

  get pending() { return this.drag !== undefined }

  cancel() { this.finish('cancel') }

  setOrder(items: readonly HTMLElement[]) {
    const afterItems = this.items().at(-1)?.nextSibling ?? null
    for (const item of items) this.track.insertBefore(item, afterItems)
  }

  swap(first: HTMLElement, second: HTMLElement) {
    const items = this.items()
    const from = items.indexOf(first)
    const to = items.indexOf(second)
    if (from === -1 || to === -1 || from === to) return
    const focused = document.activeElement
    items[from] = second
    items[to] = first
    this.animate(() => this.setOrder(items))
    if (focused instanceof HTMLElement && this.track.contains(focused)) focused.focus({ preventScroll: true })
    this.onDrop(items.map(item => item.getAttribute(this.itemAttribute)!), first.getAttribute(this.itemAttribute)!)
  }

  private move(item: HTMLElement, index: number) {
    const items = this.items()
    const from = items.indexOf(item)
    if (from === -1 || from === index || !items[index]) return
    this.animate(() => this.track.insertBefore(item, index < from ? items[index] : items[index].nextSibling))
  }

  private items() { return Array.from(this.track.querySelectorAll<HTMLElement>(`:scope > [${this.itemAttribute}]`)) }

  private start(ev: PointerEvent) {
    if (!ev.isPrimary || ev.button !== 0) return
    this.suppressClick = false
    if (!this.enabled || this.drag) return
    const item = (ev.target as Element).closest<HTMLElement>(`[${this.itemAttribute}]`)
    if (item?.parentElement !== this.track || (!this.removal && this.items().length < 2)) return
    const drag: Drag = { pointer: ev.pointerId, item, startX: ev.clientX, startY: ev.clientY, x: ev.clientX, y: ev.clientY }
    this.drag = drag
    if (ev.pointerType === 'touch') {
      drag.hold = window.setTimeout(() => this.pickUp(drag), TOUCH_HOLD_MS)
    }
  }

  private update(ev: PointerEvent) {
    const drag = this.drag
    if (!drag || ev.pointerId !== drag.pointer) return
    drag.x = ev.clientX
    drag.y = ev.clientY
    if (!drag.ghost && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= DRAG_DISTANCE) {
      if (ev.pointerType === 'touch') { this.cancel(); return }
      this.pickUp(drag)
    }
    if (drag.ghost) this.place(drag)
  }

  private pickUp(drag: Drag) {
    try { this.track.setPointerCapture(drag.pointer) } catch { this.cancel(); return }
    drag.original = this.items()
    const rect = drag.rect = drag.item.getBoundingClientRect()
    const ghost = drag.ghost = drag.item.cloneNode(true) as HTMLElement
    const art = drag.item.querySelector('canvas')
    if (art) ghost.querySelector('canvas')?.getContext('2d')?.drawImage(art, 0, 0)
    ghost.removeAttribute(this.itemAttribute)
    ghost.classList.add('tile-drag-ghost')
    ghost.classList.toggle('spell-keys', !!this.track.closest('.spell-keys'))
    ghost.classList.remove('down')
    ghost.inert = true
    ghost.setAttribute('aria-hidden', 'true')
    Object.assign(ghost.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' })
    const layer = this.track.closest('dialog') ?? document.body
    layer.append(ghost)
    drag.item.classList.add('tile-drag-origin')
    this.removal?.target.setAttribute('data-drop-ready', '')
    this.suppressClick = true
    this.place(drag)
  }

  private visibleBounds(track = this.track.getBoundingClientRect()) {
    const parent = this.clipParent?.getBoundingClientRect()
    return parent ? {
      top: Math.max(track.top, parent.top), bottom: Math.min(track.bottom, parent.bottom),
      left: Math.max(track.left, parent.left), right: Math.min(track.right, parent.right),
    } : track
  }

  private inside(x: number, y: number, bounds: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>) {
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom
  }

  private overRemovalTarget(x: number, y: number) {
    return this.removal?.target.contains(document.elementFromPoint(x, y)) ?? false
  }

  private place(drag: Drag) {
    if (!drag.ghost || !drag.rect) return
    drag.ghost.style.transform = `translate3d(${drag.x - drag.startX}px, ${drag.y - drag.startY}px, 0)`
    this.removal?.target.toggleAttribute('data-drop-target', this.overRemovalTarget(drag.x, drag.y))
    const bounds = this.track.getBoundingClientRect()
    const visible = this.visibleBounds(bounds)
    if (!this.inside(drag.x, drag.y, visible)) return
    // Read the grid positions underneath the running animations.
    let distance = Infinity
    let nearest = 0
    const x = drag.x - bounds.left + this.track.scrollLeft
    const y = drag.y - bounds.top + this.track.scrollTop
    for (const [index, item] of this.items().entries()) {
      const d = Math.hypot(x - item.offsetLeft - item.offsetWidth / 2, y - item.offsetTop - item.offsetHeight / 2)
      if (d < distance) { distance = d; nearest = index }
    }
    this.move(drag.item, nearest)
    const scroller = this.track
    const vertical = this.direction === 'Up' || this.direction === 'Down'
    const reverse = this.direction === 'Up' || this.direction === 'Left'
    const size = vertical ? visible.bottom - visible.top : visible.right - visible.left
    const position = vertical ? drag.y - visible.top : drag.x - visible.left
    const scroll = vertical ? scroller.scrollTop : scroller.scrollLeft
    const range = vertical ? scroller.scrollHeight - scroller.clientHeight : scroller.scrollWidth - scroller.clientWidth
    const gutter = Math.min(EDGE_SCROLL_PX, size / 4)
    const towardStart = position < gutter && scroll > (reverse ? -range : 0)
    const towardEnd = size - position < gutter && scroll < (reverse ? 0 : range)
    if (!this.scrollFrame && (towardStart || towardEnd)) {
      const delta = towardStart ? -6 : 6
      this.scrollFrame = requestAnimationFrame(() => {
        this.scrollFrame = 0
        if (vertical) scroller.scrollTop += delta
        else scroller.scrollLeft += delta
        this.place(drag)
      })
    }
  }

  private finish(result: 'cancel' | 'reorder' | 'remove') {
    const drag = this.drag
    if (!drag) return
    this.drag = undefined
    clearTimeout(drag.hold)
    cancelAnimationFrame(this.scrollFrame)
    this.scrollFrame = 0
    const { ghost, original } = drag
    if (!ghost || !original) return
    if (this.track.hasPointerCapture(drag.pointer)) this.track.releasePointerCapture(drag.pointer)
    drag.item.classList.remove('tile-drag-origin', 'down')
    this.removal?.target.removeAttribute('data-drop-ready')
    this.removal?.target.removeAttribute('data-drop-target')
    const items = this.items()
    const changed = items.some((item, index) => item !== original[index])
    if (result === 'remove') {
      this.removal?.remove(drag.item.getAttribute(this.itemAttribute)!)
    } else if (result === 'reorder') {
      const from = ghost.getBoundingClientRect()
      if (changed) this.onDrop(items.map(item => item.getAttribute(this.itemAttribute)!), drag.item.getAttribute(this.itemAttribute)!)
      const to = drag.item.getBoundingClientRect()
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.slide(drag.item, from.left - to.left, from.top - to.top)
    } else if (changed) {
      this.animate(() => this.setOrder(original))
    }
    ghost.remove()
  }

  private animate(change: () => void) {
    const items = this.items()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const before = reduceMotion ? [] : items.map(item => item.getBoundingClientRect())
    for (const animation of this.motion.values()) animation.cancel()
    this.motion.clear()
    change()
    if (reduceMotion) return
    items.forEach((item, index) => {
      if (item === this.drag?.item) return
      const after = item.getBoundingClientRect()
      const x = before[index].left - after.left
      const y = before[index].top - after.top
      this.slide(item, x, y)
    })
  }

  private slide(item: HTMLElement, x: number, y: number) {
    if (!x && !y) return
    this.motion.get(item)?.cancel()
    const animation = item.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
      { duration: 150, easing: 'ease-out' })
    this.motion.set(item, animation)
    animation.onfinish = () => this.motion.delete(item)
  }
}
