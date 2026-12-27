import { releaseRaster, type Context2d } from './tiles.js'

/** A fixed page of pixel-art stamps. Slots used this frame are immutable. */
export class StampAtlas {
  private canvas?: HTMLCanvasElement | OffscreenCanvas
  private slots = new Map<string, number>()
  private used = new Set<number>()
  private next = 0

  constructor(private edge: number, private columns = 16, private rows = 16) {}

  beginFrame() { this.used.clear() }

  get(key: string, paint: (ink: Context2d) => void) {
    let slot = this.slots.get(key)
    if (slot === undefined) {
      if (this.next >= this.columns * this.rows) {
        for (const [old, index] of this.slots) {
          if (this.used.has(index)) continue
          this.slots.delete(old)
          slot = index
          break
        }
        if (slot === undefined) return
      } else slot = this.next++
      const width = this.columns * this.edge, height = this.rows * this.edge
      this.canvas ??= typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement('canvas'), { width, height })
      const ink = this.canvas.getContext('2d') as Context2d | null
      if (!ink) { this.clear(); return }
      const [x, y] = this.origin(slot)
      ink.save()
      ink.translate(x, y)
      ink.clearRect(0, 0, this.edge, this.edge)
      ink.beginPath(); ink.rect(0, 0, this.edge, this.edge); ink.clip()
      paint(ink)
      ink.restore()
      this.slots.set(key, slot)
    }
    this.used.add(slot)
    const [x, y] = this.origin(slot)
    return { canvas: this.canvas!, x, y, edge: this.edge }
  }

  private origin(slot: number) {
    return [slot % this.columns * this.edge, Math.floor(slot / this.columns) * this.edge]
  }

  clear() {
    if (this.canvas) releaseRaster(this.canvas)
    this.canvas = undefined
    this.slots.clear(); this.used.clear(); this.next = 0
  }
}
