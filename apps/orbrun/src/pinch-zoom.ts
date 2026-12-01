export interface PinchZoomOptions {
  scale(): number | null
  range: { min: number; max: number }
  preview(scale: number): void
  finish(scale: number, changed: boolean): void
}

function spread(a: Touch, b: Touch): number {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}

/** Keep native one-finger scrolling and claim the gesture when both fingers start inside the panel. */
export function attachPinchZoom(panel: HTMLElement, options: PinchZoomOptions): () => void {
  let pinch: { first: number; second: number; distance: number; initial: number; scale: number; events: AbortController } | null = null
  const end = (cancelled: boolean) => {
    if (!pinch) return
    const { initial, scale, events } = pinch
    pinch = null
    events.abort()
    options.finish(cancelled ? initial : scale, !cancelled && scale !== initial)
  }
  const move = (event: Event) => {
    if (!pinch) return
    const ev = event as TouchEvent
    const [a, b] = Array.from(ev.touches)
    if (ev.touches.length !== 2) return end(true)
    const ids = [a.identifier, b.identifier]
    if (!ids.includes(pinch.first) || !ids.includes(pinch.second)) return end(true)
    if (ev.cancelable) ev.preventDefault()
    const { min, max } = options.range
    const scale = Math.max(min, Math.min(max, Math.round(pinch.initial * spread(a, b) / pinch.distance * 100) / 100))
    if (scale === pinch.scale) return
    pinch.scale = scale
    options.preview(scale)
  }
  const lift = (event: Event) => {
    if (!pinch) return
    const ev = event as TouchEvent
    const { first, second } = pinch
    if (Array.from(ev.changedTouches).some(touch => touch.identifier === first || touch.identifier === second)) end(false)
  }
  const cancel = () => end(true)
  // Install the blocking listener before the first contact so the browser can
  // offer us the gesture even when the second finger arrives later.
  panel.addEventListener('touchmove', move, { passive: false })
  panel.addEventListener('touchend', lift)
  panel.addEventListener('touchcancel', cancel)

  panel.addEventListener('touchstart', ev => {
    if (ev.touches.length !== 2) return end(true)
    if (pinch) return
    const [a, b] = Array.from(ev.touches)
    if (!panel.contains(a.target as Node) || !panel.contains(b.target as Node)) return
    const scale = options.scale()
    if (scale === null) return
    if (ev.cancelable) ev.preventDefault()
    const events = new AbortController()
    pinch = { first: a.identifier, second: b.identifier, distance: Math.max(1, spread(a, b)), initial: scale, scale, events }
    const listener = { passive: false, signal: events.signal }
    panel.ownerDocument.addEventListener('touchstart', next => {
      if (next.touches.length > 2) cancel()
    }, { capture: true, passive: true, signal: events.signal })
    // A touch keeps its original target even if resizing replaces a stats row.
    const onDetachedTarget = (handle: (event: Event) => void) => (event: Event) => {
      if (!panel.contains(event.target as Node)) handle(event)
    }
    for (const target of new Set([a.target, b.target])) {
      if (target === panel) continue
      target.addEventListener('touchmove', onDetachedTarget(move), listener)
      target.addEventListener('touchend', onDetachedTarget(lift), listener)
      target.addEventListener('touchcancel', onDetachedTarget(cancel), listener)
    }
  }, { passive: false })
  return () => end(true)
}
