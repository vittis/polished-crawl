import { refractLiquid, type LiquidMaterial, type SceneCell, type TileSource } from '@orbrun/scene'
import type { SurfaceRect } from './projection.js'
import { MEMORY_DARKNESS } from './visibility.js'

export type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Raster = HTMLCanvasElement | OffscreenCanvas

export function releaseRaster(raster: Raster) {
  raster.width = raster.height = 0
}

function cacheKey(layers: Layer[], shade: number, cachedMemory: boolean, flat: boolean,
  flash: { r: number; g: number; b: number; a: number } | undefined, rasterScale: number,
  planeSize?: { width: number; height: number }) {
  let key = `${shade}|${+cachedMemory}|${+flat}|${rasterScale}|${planeSize ? `${planeSize.width},${planeSize.height}` : '-'}`
  for (const layer of layers) key += `|${layer.tile},${layer.ox ?? ''},${layer.oy ?? ''},${layer.ymax ?? ''},${layer.at ?? ''}`
  return key + (flash ? `|${flash.r},${flash.g},${flash.b},${flash.a}` : '|-')
}

function createRaster(width: number, height: number): Raster {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height })
}
function filteredRaster(source: Raster, width: number, height: number, rect: SurfaceRect): Raster | null {
  const target = createRaster(width, height)
  const ink = target.getContext('2d') as Context2d | null
  if (!ink) return null
  ink.imageSmoothingEnabled = true
  ink.imageSmoothingQuality = 'low'
  ink.drawImage(source, rect.x, rect.y, rect.width, rect.height)
  return target
}

function reducedRaster(source: Raster, width: number, height: number, rect: SurfaceRect = { x: 0, y: 0, width, height }): Raster | null {
  // Each bilinear pass can blend at most two adjoining texels along an axis.
  // Halve larger reductions in stages to keep thin markings in the sample.
  while (source.width > rect.width * 2 || source.height > rect.height * 2) {
    const w = Math.max(Math.ceil(rect.width), Math.ceil(source.width / 2))
    const h = Math.max(Math.ceil(rect.height), Math.ceil(source.height / 2))
    const reduced = filteredRaster(source, w, h, { x: 0, y: 0, width: w, height: h })
    if (!reduced) return null
    source = reduced
  }
  return filteredRaster(source, width, height, rect)
}

export interface Layer { tile: number; ox?: number; oy?: number; ymax?: number; at?: 'top' }
export interface SurfaceLighting { draw(ctx: Context2d, rect: SurfaceRect, mask?: HTMLCanvasElement | OffscreenCanvas, sample?: SurfaceRect): void }

/** Keep atlas offsets and doll clipping identical on every projected surface. */
export function drawTile(ctx: Context2d, source: TileSource | null, layer: Layer, x: number, y: number, width: number, height = width): boolean {
  const r = source?.tile(layer.tile)
  const image = r && source?.atlas(r.atlas)
  if (!r || !image) return false
  const sourceHeight = layer.ymax === undefined ? r.h : Math.min(r.h, Math.max(0, layer.ymax - r.oy))
  if (!sourceHeight) return true
  const scaleX = width / r.cell, scaleY = height / r.cell
  ctx.drawImage(image as CanvasImageSource, r.sx, r.sy, r.w, sourceHeight,
    x + (r.ox + (layer.ox ?? 0)) * scaleX,
    y + (layer.at === 'top' ? 0 : r.oy + (layer.oy ?? 0)) * scaleY,
    r.w * scaleX, sourceHeight * scaleY)
  return true
}

/** Bounded, readback-free cache. Padding preserves tall and offset tile art. */
export class TileCache {
  private entries = new Map<string, Raster>()
  private pixels = 0
  private retired = new Set<Raster>()
  compact = false
  private fadeRasters = new Map<string, { canvases: Raster[]; used: number }>()
  private fadePixels = 0
  private frameFades = new Map<string, Raster>()
  private fadeCount = 0
  source: TileSource | null = null
  pixelRatio = 1

  beginFrame() {
    for (const raster of this.retired) releaseRaster(raster)
    this.retired.clear()
    this.frameFades.clear()
    for (const pool of this.fadeRasters.values()) pool.used = 0
  }

  clear() {
    this.beginFrame()
    for (const raster of this.entries.values()) releaseRaster(raster)
    for (const pool of this.fadeRasters.values()) for (const raster of pool.canvases) releaseRaster(raster)
    this.entries.clear(); this.pixels = 0
    this.fadeRasters.clear(); this.fadePixels = 0; this.fadeCount = 0
  }

  draw(ctx: Context2d, layers: Layer[], x: number, y: number, size: number, light: number, memory: boolean | number, flash?: { r: number; g: number; b: number; a: number }, lighting?: SurfaceLighting, sample?: SurfaceRect, rasterScale = 1): boolean {
    const surface = this.composite(layers, light, memory, false, flash, rasterScale)
    if (!surface) return false
    const extent = size * surface.width / (32 * rasterScale)
    const margin = (extent - size) / 2
    const rect = { x: x - margin, y: y - margin, width: extent, height: extent }
    ctx.drawImage(surface, rect.x, rect.y, extent, extent)
    lighting?.draw(ctx, rect, surface, sample && extent !== size * 3 ? {
      x: sample.x + size - margin, y: sample.y + size - margin, width: extent, height: extent,
    } : sample)
    return true
  }

  /** Terrain has no transparent padding to bleed into its edges when filtered. */
  drawPlane(ctx: Context2d, layers: Layer[], rect: SurfaceRect, light: number, memory: boolean | number, flash?: { r: number; g: number; b: number; a: number }, lighting?: SurfaceLighting, sample?: SurfaceRect, reduce = true): boolean {
    const planeSize = reduce && !this.compact ? this.planeSize(rect) : undefined
    if (!planeSize && !ctx.imageSmoothingEnabled && !lighting && !memory && !flash && light === 1 && layers.length === 1) {
      const layer = layers[0], tile = this.source?.tile(layer.tile)
      // With no filtering pass, shading or clipping needed, use the atlas
      // directly instead of allocating a copy on the first visible frame.
      if (tile && tile.ox === 0 && tile.oy === 0 && tile.w === tile.cell && tile.h === tile.cell
        && !layer.ox && !layer.oy && layer.ymax === undefined) {
        return drawTile(ctx, this.source, layer, rect.x, rect.y, rect.width, rect.height)
      }
    }
    const surface = this.composite(layers, light, memory, true, flash, 1, planeSize)
    if (!surface) return false
    ctx.drawImage(surface, rect.x, rect.y, rect.width, rect.height)
    lighting?.draw(ctx, rect, surface, sample)
    return true
  }

  /** Refract just the native floor. Decals, shoreline foam and actors keep their anchors. */
  drawLiquidFloor(ctx: Context2d, material: LiquidMaterial, cell: SceneCell, rect: SurfaceRect, memory: number, time: number, dpr: number, intensity: number) {
    const planeSize = this.compact ? undefined : this.planeSize(rect)
    const floor = this.composite([{ tile: cell.floorTile }], 1, false, true, undefined, 1, planeSize)
    if (floor) {
      ctx.drawImage(floor, rect.x, rect.y, rect.width, rect.height)
      refractLiquid(ctx, floor, { sx: 0, sy: 0, w: floor.width, h: floor.height }, rect, material, cell, time, dpr, intensity)
    }
    if (this.source && memory !== 0) {
      ctx.fillStyle = `rgba(0,0,0,${memory})`; ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    }
    if (this.source && cell.flash) {
      const { r, g, b, a } = cell.flash
      ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`; ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    }
  }

  /** Turn the roof edge down into shallow stonework, keeping texels roughly square. */
  drawWallFace(ctx: Context2d, layers: Layer[], rect: SurfaceRect, light: number, memory: number, flash?: { r: number; g: number; b: number; a: number }, lighting?: SurfaceLighting) {
    if (rect.height <= 0) return
    const surface = this.composite(layers, light, memory, true, flash)
    if (!surface) return
    // Reflect only the adjoining band: the first face row matches the cap,
    // then the stone shapes continue instead of stretching into vertical lines.
    // Sampling by face depth also keeps low corridor cutaways from squeezing
    // an entire tile of artwork into their narrow lip.
    const depth = Math.min(surface.height, Math.max(1, Math.ceil(surface.width * rect.height / rect.width)))
    ctx.save()
    ctx.translate(rect.x, rect.y + rect.height)
    ctx.scale(1, -1)
    if (Math.round(rect.width * this.pixelRatio) < surface.width) {
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'medium'
    }
    ctx.drawImage(surface, 0, surface.height - depth, surface.width, depth, 0, 0, rect.width, rect.height)
    ctx.restore()
    lighting?.draw(ctx, rect)
  }

  private planeSize(rect: SurfaceRect) {
    const width = Math.min(32, Math.max(1, Math.round(rect.width * this.pixelRatio)))
    const height = Math.min(32, Math.max(1, Math.round(rect.height * this.pixelRatio)))
    if (width < 32 || height < 32) return { width, height }
  }

  /** Numeric memory is continuous black opacity; booleans retain static shading. */
  private composite(layers: Layer[], light: number, memory: boolean | number, flat: boolean, flash?: { r: number; g: number; b: number; a: number }, rasterScale = 1, planeSize?: { width: number; height: number }): Raster | null {
    const shade = Math.round(Math.max(0.2, Math.min(1, light)) * 16) / 16
    const darkness = typeof memory === 'number' ? Math.max(0, Math.min(1, memory)) : memory ? MEMORY_DARKNESS : 0
    const cachedMemory = darkness === MEMORY_DARKNESS
    const fading = darkness !== 0 && !cachedMemory
    const cachedFlash = fading ? undefined : flash
    const key = cacheKey(layers, shade, cachedMemory, flat, cachedFlash, rasterScale, planeSize)
    let surface = this.entries.get(key)
    if (surface) { this.entries.delete(key); this.entries.set(key, surface) }
    if (!surface) {
      if (planeSize) {
        // The same floor or roof can need several projected sizes. Share its
        // native composite with the other sizes (and with the wall face).
        const native = this.composite(layers, shade, cachedMemory, flat, cachedFlash)
        if (!native) return null
        const reduced = reducedRaster(native, planeSize.width, planeSize.height)
        if (!reduced) return native
        surface = reduced
      } else {
        const painted = this.paint(layers, shade, cachedMemory, flat, cachedFlash, rasterScale)
        if (!painted) return null
        surface = painted
      }
      this.store(key, surface)
    }
    if (fading) {
      // Shade a reusable scratch surface, preserving sprite alpha and flash
      // ordering without quantized cache entries for every animation frame.
      const fadeKey = `${key}|${darkness}|${flash ? `${flash.r},${flash.g},${flash.b},${flash.a}` : '-'}`
      const cached = this.frameFades.get(fadeKey)
      if (cached) return cached
      // Keep rasters immutable after submission. Pool by size so mixed padded
      // sprites and floor tiles never resize or clip each other's rasters.
      const sizeKey = surface.width + 'x' + surface.height
      let pool = this.fadeRasters.get(sizeKey)
      const pixels = surface.width * surface.height
      const pixelLimit = (this.compact ? 1 : 2) * 1024 * 1024
      const countLimit = this.compact ? 128 : 512
      const existing = pool?.canvases[pool.used]
      if (!existing && (this.fadeCount >= countLimit || this.fadePixels + pixels > pixelLimit)) {
        // Preserve the memory shade even when the smooth fade pool is full.
        return this.composite(layers, light, darkness >= MEMORY_DARKNESS / 2, flat, flash, rasterScale, planeSize)
      }
      if (!pool) this.fadeRasters.set(sizeKey, pool = { canvases: [], used: 0 })
      let fadingSurface = existing
      if (!fadingSurface) {
        fadingSurface = createRaster(surface.width, surface.height)
        pool.canvases.push(fadingSurface); this.fadePixels += pixels; this.fadeCount++
      }
      pool.used++
      const c = fadingSurface.getContext('2d') as Context2d | null
      if (!c) return surface
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, surface.width, surface.height)
      c.drawImage(surface, 0, 0)
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = `rgba(0,0,0,${darkness})`; c.fillRect(0, 0, surface.width, surface.height)
      if (flash) {
        c.fillStyle = `rgba(${flash.r},${flash.g},${flash.b},${flash.a / 255})`
        c.fillRect(0, 0, surface.width, surface.height)
      }
      this.frameFades.set(fadeKey, fadingSurface)
      return fadingSurface
    }
    return surface
  }

  private paint(layers: Layer[], shade: number, memory: boolean, flat: boolean, flash: { r: number; g: number; b: number; a: number } | undefined, rasterScale: number) {
    // Atlases may still be loading: never cache a partial composite.
    if (!layers.some(l => this.source?.tile(l.tile))) return null
    if (layers.some(l => { const r = this.source?.tile(l.tile); return r && !this.source?.atlas(r.atlas) })) return null
    // Keep a filtering gutter for sprites and a full three-cell footprint
    // for overhanging art and offset equipment.
    const fits = !flat && layers.every(layer => {
      const tile = this.source?.tile(layer.tile)
      if (!tile) return true
      const left = tile.ox + (layer.ox ?? 0), top = layer.at === 'top' ? 0 : tile.oy + (layer.oy ?? 0)
      return left >= 0 && top >= 0 && left + tile.w <= tile.cell && top + tile.h <= tile.cell
    })
    const origin = flat ? 0 : fits ? 2 : 32, size = 32 + origin * 2
    const sourceScale = Math.max(1, rasterScale)
    const surface = createRaster(size * sourceScale, size * sourceScale)
    const c = surface.getContext('2d') as Context2d | null
    if (!c) return null
    // Enlarge whole source pixels before filtering so the atlas texels stay crisp.
    c.imageSmoothingEnabled = false
    c.scale(sourceScale, sourceScale)
    let painted = false
    for (const layer of layers) painted = drawTile(c, this.source, layer, origin, origin, 32) || painted
    if (!painted) return null
    c.globalCompositeOperation = 'source-atop'
    if (shade < 1) {
      c.fillStyle = `rgba(0,0,0,${1 - shade})`
      c.fillRect(0, 0, size, size)
    }
    if (memory) {
      c.fillStyle = `rgba(0,0,0,${MEMORY_DARKNESS})`
      c.fillRect(0, 0, size, size)
    }
    if (flash) {
      c.fillStyle = `rgba(${flash.r},${flash.g},${flash.b},${flash.a / 255})`
      c.fillRect(0, 0, size, size)
    }
    if (rasterScale >= 1) return surface
    // Reduce the unposed sprite once, keeping its tile origin aligned.
    const margin = Math.ceil(origin * rasterScale)
    const offset = margin - origin * rasterScale
    const extent = size * rasterScale
    const edge = Math.round(32 * rasterScale) + margin * 2
    return reducedRaster(surface, edge, edge, { x: offset, y: offset, width: extent, height: extent })
  }

  private store(key: string, surface: Raster) {
    const pixels = surface.width * surface.height
    while (this.entries.size && (this.entries.size >= (this.compact ? 512 : 1024)
      || this.pixels + pixels > (this.compact ? 4 * 1024 * 1024 : 1024 * 96 * 96))) {
      const oldest = this.entries.keys().next().value!
      const previous = this.entries.get(oldest)!
      this.pixels -= previous.width * previous.height
      this.entries.delete(oldest)
      this.retired.add(previous)
    }
    this.entries.set(key, surface)
    this.pixels += pixels
  }
}
