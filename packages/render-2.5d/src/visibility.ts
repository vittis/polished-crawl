import { cellKey, type CellKey, type Scene, type SceneCell } from '@orbrun/scene'

/** Neutral memory shading, independent of game visibility and interaction. */
export const MEMORY_DARKNESS = 0.56
export const VISIBILITY_FADE_DURATION = { min: 0.04, max: 0.4, default: 0.14 } as const
interface Fade { from: number; to: number; start: number; duration: number }
const target = (cell: SceneCell) => cell.visibility === 'visible' ? 0 : MEMORY_DARKNESS
const sample = (fade: Fade, now: number) => {
  const t = Math.max(0, Math.min(1, (now - fade.start) / fade.duration))
  if (t >= 1 - 1e-9) return fade.to
  return fade.from + (fade.to - fade.from) * t * t * (3 - 2 * t)
}

/** Snapshot scalar values: producers may mutate Scene cells before observation. */
export class DungeonVisibility {
  private cells = new Map<CellKey, Fade>()
  private initialized = false
  private level: string | undefined
  private onLevel = false
  private player = { x: 0, y: 0 }
  private active = false
  private animate = false

  observe(scene: Scene, now: number, animate: boolean, duration: number = VISIBILITY_FADE_DURATION.default) {
    this.animate = animate
    // Fast explore/travel can deliver only the destination. Settle the whole
    // view on these arrivals instead of fading the new surroundings from black.
    const jumped = Math.max(Math.abs(scene.player.x - this.player.x), Math.abs(scene.player.y - this.player.y)) > 1
    const snap = !this.initialized || !animate || jumped || !scene.playerOnLevel || scene.levelKey !== this.level || scene.playerOnLevel !== this.onLevel
    const next = new Map<CellKey, Fade>()
    let hasActive = false
    for (const [key, cell] of scene.cells) {
      if (cell.visibility === 'unseen' || cell.kind === 'unknown') continue
      const to = target(cell), old = this.cells.get(key)
      let fade: Fade
      if (snap) fade = { from: to, to, start: now, duration }
      else if (old?.to === to) fade = old
      else fade = { from: old ? sample(old, now) : 1, to, start: now, duration }
      next.set(key, fade)
      if (fade.from !== fade.to) hasActive = true
    }
    this.cells = next
    this.active = hasActive
    this.initialized = true; this.level = scene.levelKey; this.onLevel = scene.playerOnLevel
    this.player = { x: scene.player.x, y: scene.player.y }
  }

  darkness(cell: SceneCell, now: number) {
    if (!this.animate && !this.active) return target(cell)
    const fade = this.cells.get(cellKey(cell.x, cell.y))
    return fade ? sample(fade, now) : target(cell)
  }

  moving(cell: SceneCell, now: number) {
    if (!this.active) return false
    const fade = this.cells.get(cellKey(cell.x, cell.y))
    return !!fade && fade.from !== fade.to && now < fade.start + fade.duration - 1e-9
  }

  finish() { for (const fade of this.cells.values()) fade.from = fade.to; this.active = false }
  clear() { this.cells.clear(); this.initialized = false; this.active = false }
}
