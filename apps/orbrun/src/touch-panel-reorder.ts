import type { TouchPanel } from './settings'

type PanelDrag = { handle: HTMLElement; from: HTMLElement; pointer: number; x: number; y: number; ready: boolean; timer?: number }

/** Confine dragging to the handles so the contents keep their native scrolling. */
export function touchPanelReorder(root: HTMLElement, swap: (from: TouchPanel, to: TouchPanel) => void) {
  let selected: HTMLElement | undefined
  let drag: PanelDrag | undefined
  let target: HTMLElement | undefined
  let suppressClick = false

  function select(block?: HTMLElement) {
    selected?.querySelector('button')?.setAttribute('aria-pressed', 'false')
    selected = block
    selected?.querySelector('button')?.setAttribute('aria-pressed', 'true')
  }

  function highlight(block?: HTMLElement) {
    target?.classList.remove('panel-drop-target')
    target = block
    target?.classList.add('panel-drop-target')
  }

  function finish(commit = false) {
    const active = drag
    if (!active) return
    drag = undefined
    clearTimeout(active.timer)
    active.from.classList.remove('panel-dragging')
    if (active.handle.hasPointerCapture(active.pointer)) active.handle.releasePointerCapture(active.pointer)
    const to = target
    highlight()
    if (commit && to) swap(active.from.dataset.panel as TouchPanel, to.dataset.panel as TouchPanel)
  }

  root.addEventListener('pointerdown', ev => {
    const handle = (ev.target as Element).closest<HTMLElement>('.panel-drag-handle')
    if (!handle || !ev.isPrimary || ev.button !== 0 || drag) return
    const from = handle.closest<HTMLElement>('[data-panel]')!
    const active: PanelDrag = { handle, from, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY, ready: false }
    drag = active
    suppressClick = false
    handle.setPointerCapture(ev.pointerId)
    if (ev.pointerType === 'touch') active.timer = window.setTimeout(() => {
      if (drag !== active) return
      active.ready = true
      suppressClick = true
      select()
      from.classList.add('panel-dragging')
    }, 250)
  })
  root.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.pointer) return
    if (!drag.ready) {
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 6) return
      suppressClick = true
      if (ev.pointerType === 'touch') return finish()
      drag.ready = true
      select()
      drag.from.classList.add('panel-dragging')
    }
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-panel]')
    highlight(hit && hit !== drag.from && root.contains(hit) ? hit : undefined)
  })
  root.addEventListener('pointerup', ev => { if (drag?.pointer === ev.pointerId) finish(drag.ready) })
  root.addEventListener('pointercancel', ev => { if (drag?.pointer === ev.pointerId) finish() })
  root.addEventListener('lostpointercapture', ev => { if (drag?.pointer === ev.pointerId) finish() })
  root.addEventListener('contextmenu', ev => {
    if ((ev.target as Element).closest('.panel-drag-handle')) ev.preventDefault()
  })
  root.addEventListener('click', ev => {
    const block = (ev.target as Element).closest('.panel-drag-handle')?.closest<HTMLElement>('[data-panel]')
    if (!block || suppressClick && ev.detail) return
    const first = selected
    select(first ? undefined : block)
    if (first && first !== block) swap(first.dataset.panel as TouchPanel, block.dataset.panel as TouchPanel)
  })
  return () => { finish(); select() }
}
