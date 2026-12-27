import { cellKey, type Scene } from '@orbrun/scene'
import { DEATH_ART, DEATH_TEXELS, deathDither, deathPixelColour } from './death-art.js'
import type { DeathParticle } from './death.js'
import { groundDepth, planeRect, project, type Projection, type SurfaceRect } from './projection.js'
import { StampAtlas } from './stamp-atlas.js'
import { releaseRaster, type Context2d } from './tiles.js'
import type { WallSplat } from './wall-splatter.js'

type Stamp = Pick<DeathParticle, 'angle' | 'alpha' | 'colour' | 'sprite'>

// Match the authored stamp minimums at a typical desktop tile width.
const REFERENCE_TILE_PIXELS = 48

/** Cache small shaded stamps, then enlarge whole texels just like the tile art. */
export class DeathArt {
  private cache = new Map<string, HTMLCanvasElement | OffscreenCanvas>()
  private atlas = new StampAtlas(DEATH_TEXELS, 8, 16)
  compact = false

  beginFrame() { this.atlas.beginFrame() }

  private stamp(art: Stamp) {
    const turn = ((Math.round(art.angle / (Math.PI / 2)) % 4) + 4) % 4
    const fade = Math.ceil(art.alpha * 16)
    const key = `${art.sprite}:${art.colour.join(',')}:${turn}:${fade}`
    const paint = (ink: Context2d) => {
      const luminous = ['lightning', 'lightningFork', 'cinder', 'glint', 'frost'].includes(art.sprite)
      const n = DEATH_TEXELS
      DEATH_ART[art.sprite].forEach((row, y) => {
        for (let x = 0; x < n; x++) {
          const shade = Number(row[x])
          if (!shade || fade / 16 <= deathDither(x, y)) continue
          ink.fillStyle = `rgb(${deathPixelColour(shade, art.colour, luminous).join(',')})`
          const rx = turn === 0 ? x : turn === 1 ? y : turn === 2 ? n - 1 - x : n - 1 - y
          const ry = turn === 0 ? y : turn === 1 ? n - 1 - x : turn === 2 ? n - 1 - y : x
          ink.fillRect(rx, ry, 1, 1)
        }
      })
    }
    if (this.compact) return this.atlas.get(key, paint)
    let stamp = this.cache.get(key)
    if (!stamp) {
      const n = DEATH_TEXELS
      stamp = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n)
        : Object.assign(document.createElement('canvas'), { width: n, height: n })
      const ink = stamp.getContext('2d') as Context2d | null
      if (!ink) return
      paint(ink)
      if (this.cache.size >= 512) this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(key, stamp)
    }
    return { canvas: stamp, x: 0, y: 0, edge: DEATH_TEXELS }
  }

  draw(ctx: Context2d, p: Projection, scene: Scene, particle: DeathParticle, dpr: number) {
    const stamp = this.stamp(particle)
    if (!stamp) return
    const q = project(p, particle.x, particle.y, particle.z)
    const minimum = Math.max(2, Math.round((particle.minPixels ?? 0) * p.scale / REFERENCE_TILE_PIXELS * dpr))
    const width = Math.max(minimum, Math.round(particle.size * 2 * p.scale * particle.stretch * dpr)) / dpr
    const height = Math.max(minimum, Math.round(particle.size * 2 * p.scale * (particle.ground ? groundDepth(p.tilt) : 1) * dpr)) / dpr
    ctx.save()
    if (particle.ground) {
      ctx.beginPath()
      const cx = Math.round(particle.x), cy = Math.round(particle.y)
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
        const cell = scene.cells.get(cellKey(x, y))
        if (cell?.visibility !== 'visible' || cell.occluder) continue
        const rect = planeRect(p, x, y, 0, dpr)
        ctx.rect(rect.x, rect.y, rect.width, rect.height)
      }
      ctx.clip()
    }
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(stamp.canvas, stamp.x, stamp.y, stamp.edge, stamp.edge, Math.round((q.x - width / 2) * dpr) / dpr, Math.round((q.y - height / 2) * dpr) / dpr, width, height)
    ctx.restore()
  }

  drawWall(ctx: Context2d, rect: SurfaceRect, marks: WallSplat[], surface: WallSplat['surface'], tilt: number, exposure: number, dpr: number) {
    if (rect.height <= 0 || exposure <= 0 || !marks.some(mark => mark.surface === surface)) return
    const depth = surface === 'face' ? Math.cos(tilt) : groundDepth(tilt)
    ctx.save()
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.width, rect.height); ctx.clip()
    ctx.globalAlpha *= exposure
    ctx.imageSmoothingEnabled = false
    for (const mark of marks) {
      if (mark.surface !== surface) continue
      const stamp = this.stamp(mark)
      if (!stamp) continue
      const width = Math.max(1, Math.round(rect.width * mark.size * dpr)) / dpr
      const height = Math.max(1, Math.round(Math.min(width * depth, rect.height) * dpr)) / dpr
      const x = rect.x + mark.x * rect.width - width / 2, y = rect.y + mark.y * rect.height - height / 2
      ctx.drawImage(stamp.canvas, stamp.x, stamp.y, stamp.edge, stamp.edge, Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, width, height)
    }
    ctx.restore()
  }

  clear() {
    this.atlas.clear()
    for (const canvas of this.cache.values()) releaseRaster(canvas)
    this.cache.clear()
  }
}
