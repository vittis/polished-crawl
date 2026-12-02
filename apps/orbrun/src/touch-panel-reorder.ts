import type { TouchPanel } from './settings'

const HOLD_MS = 250
const SWIPE_DISTANCE = 6

type PanelDrag = { from: HTMLElement; pointer: number; x: number; y: number; hold: number; lifted: boolean }

/** A swipe can scroll until the hold lifts a panel. Keyboard users can select two panels to swap. */
export function touchPanelReorder(root: HTMLElement, status: HTMLElement, swap: (from: TouchPanel, to: TouchPanel) => void) {
  let selected: HTMLElement | undefined
  let drag: PanelDrag | undefined
  let target: HTMLElement | undefined

  function select(block?: HTMLElement) {
    selected?.classList.remove('panel-selected')
    selected = block
    block?.classList.add('panel-selected')
    status.textContent = block ? block.getAttribute('aria-label') + ' selected. Press Enter on another panel to swap.' : ''
  }

  function highlight(block?: HTMLElement) {
    if (target === block) return
    target?.classList.remove('panel-drop-target')
    target = block
    target?.classList.add('panel-drop-target')
  }

  function swapPanels(from: HTMLElement, to: HTMLElement) {
    swap(from.dataset.panel as TouchPanel, to.dataset.panel as TouchPanel)
    status.textContent = 'Panels swapped.'
  }

  function finish(commit = false) {
    const active = drag
    if (!active) return
    drag = undefined
    clearTimeout(active.hold)
    active.from.classList.remove('panel-dragging')
    if (root.hasPointerCapture(active.pointer)) root.releasePointerCapture(active.pointer)
    const to = target
    highlight()
    if (commit && active.lifted && to) swapPanels(active.from, to)
  }

  root.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary) { finish(); return }
    if (ev.button !== 0 || drag) return
    const from = (ev.target as Element).closest<HTMLElement>('[data-panel]')
    if (!from || !root.contains(from)) return
    const active: PanelDrag = { from, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY, hold: 0, lifted: false }
    drag = active
    active.hold = window.setTimeout(() => {
      if (drag !== active || !root.isConnected) return
      try { root.setPointerCapture(active.pointer) } catch { finish(); return }
      select()
      active.lifted = true
      from.classList.add('panel-dragging')
    }, HOLD_MS)
  })
  root.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.pointer) return
    if (!drag.lifted) {
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) >= SWIPE_DISTANCE) finish()
      return
    }
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-panel]')
    highlight(hit && hit !== drag.from && root.contains(hit) ? hit : undefined)
  })
  root.addEventListener('pointerup', ev => { if (drag?.pointer === ev.pointerId) finish(true) })
  root.addEventListener('pointerleave', () => { if (!drag?.lifted) finish() })
  root.addEventListener('pointercancel', ev => { if (drag?.pointer === ev.pointerId) finish() })
  root.addEventListener('lostpointercapture', ev => { if (ev.target === root && drag?.pointer === ev.pointerId) finish() })
  root.addEventListener('touchmove', ev => {
    if (drag?.lifted && ev.touches.length === 1 && ev.cancelable) ev.preventDefault()
  }, { passive: false })
  root.addEventListener('contextmenu', ev => {
    if ((ev.target as Element).closest('[data-panel]')) ev.preventDefault()
  })
  root.addEventListener('keydown', ev => {
    const block = ev.target
    if (!(block instanceof HTMLElement) || !block.dataset.panel || !['Enter', ' '].includes(ev.key)) return
    ev.preventDefault()
    if (ev.repeat) return
    const first = selected
    select(first ? undefined : block)
    if (first && first !== block) swapPanels(first, block)
  })
  return () => { finish(); select() }
}
