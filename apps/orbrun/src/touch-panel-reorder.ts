import type { TouchPanel } from './settings'

type PanelDrag = { handle: HTMLElement; from: HTMLElement; pointer: number; x: number; y: number; moved: boolean }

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
    drag = { handle, from, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false }
    suppressClick = false
    from.classList.add('panel-dragging')
    handle.setPointerCapture(ev.pointerId)
  })
  root.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.pointer) return
    if (!drag.moved) {
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 4) return
      suppressClick = true
      drag.moved = true
      select()
    }
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-panel]')
    highlight(hit && hit !== drag.from && root.contains(hit) ? hit : undefined)
  })
  root.addEventListener('pointerup', ev => { if (drag?.pointer === ev.pointerId) finish(drag.moved) })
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
