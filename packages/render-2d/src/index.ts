import {
  cellKey,
  combatActorId, HitEffects, type HitEffect,
  DungeonLife, liquidMaterial, refractLiquid, livingPose, lanternAt, lightingFor, lightPulse,
  flashOf,
  drawWoundTile,
  minibarRects,
  woundBarRects,
  DEFAULT_MINIBAR_APPEARANCE,
  MINIBAR_CELL,
  MINIBAR_ROWS,
  type BarRect,
  type Minibars,
  type MinibarStyle,
  type MinibarPosition,
  type CellKey,
  type MapRenderer,
  type Scene,
  type SceneCursor,
  type TileSource,
  type SceneCell,
  type Billboard,
} from '@orbrun/scene'

/**
 * @orbrun/render-2d
 *
 * Top-down tile grid on Canvas 2D. Also serves as the minimap and level map
 * surface.
 */

export interface Render2dOptions {
  /** Enable atmosphere in the main dungeon, leaving maps and thumbnails static. */
  liquidMotion?: number
  living?: boolean
  lighting?: boolean
  animate?: boolean
  /** Cell size in CSS pixels. */
  cellSize?: number
  /**
   * 'tiles' draws atlas tiles; 'glyphs' draws the cell glyphs in the terminal
   * palette (WebTiles' tile_display_mode = glyphs); 'hybrid' draws tile
   * terrain with glyph foregrounds; 'minimap' draws solid colour blocks.
   */
  mode?: 'tiles' | 'glyphs' | 'hybrid' | 'minimap'
  /** Follow the player (true) or show the whole level (false). */
  follow?: boolean
  /**
   * The grid cell the view is centred on, overriding `follow`: the server's
   * view centre (`vgrdc`), which dungeon_renderer.js `set_view_center` keeps
   * the WebTiles view on. It is the player in normal play and the map cursor
   * while the level map is open, so the map scrolls as the cursor walks.
   */
  center?: { x: number; y: number } | null
  /** Palette for minimap mode. */
  minimapColours?: Partial<
    Record<
      | 'unknown' | 'floor' | 'wall' | 'door' | 'feature' | 'remembered' | 'item' | 'monster' | 'friendly' | 'player' | 'water' | 'lava' | 'up' | 'down' | 'portal' | 'excluded'
      | 'mappedWall' | 'branchStairs' | 'trap' | 'transporter',
      string
    >
  >
  /**
   * The official minimap palette (minimap.js `init_options`): one CSS colour
   * per `map_feature` index, from the `tile_*_col` rc options. When set, a
   * cell that carries its server `mf` takes this colour and `minimapColours`
   * is only the fallback for cells without one.
   */
  mfColours?: (string | undefined)[] | null
  /** Smooth scaled tiles (WebTiles' tile_filter_scaling). Default nearest-neighbour. */
  filterScaling?: boolean
  /** What a frame is cleared to before the cells are drawn: a CSS colour, black by default; translucent for a pane laid over another view. */
  background?: string
  /** Font for glyph modes, CSS shorthand family. */
  glyphFont?: string
  /** Terminal palette for glyph modes, 16 CSS colours. */
  glyphColours?: string[]
  /** Mini health and magic bars on the player cell, subject to the server's RC options. */
  minibars?: Minibars | null
  minibarStyle?: MinibarStyle
  minibarPosition?: MinibarPosition
  /**
   * Orbrun: css px along the canvas's foot that something stands over (a
   * phone's touch bar). The map runs on under them but is centred on what
   * is above, so the cell the view is centred on is never under the bar.
   */
  foot?: number
  /**
   * Orbrun: where on the canvas, in css px, the centre of the cell the view
   * is centred on stands, in place of the canvas's middle: a map wider than
   * the part of it that is its own, the rest under a pane laid over it
   * (a phone's stats pane over its minimap). The cells keep to whole css
   * px. Null (the default) centres the view.
   */
  anchor?: { x: number; y: number } | null
}

/** Default terminal palette, as the official stylesheet. */
const TERM_COLOURS = [
  '#000000',
  '#0000cc',
  '#00aa00',
  '#00aaaa',
  '#cc0000',
  '#aa00aa',
  '#aa5500',
  '#aaaaaa',
  '#555555',
  '#5555ff',
  '#55ff55',
  '#55ffff',
  '#ff5555',
  '#ff55ff',
  '#ffff55',
  '#ffffff',
]

const DEFAULT_MINIMAP = {
  unknown: 'rgba(0,0,0,0)',
  floor: '#333333',
  wall: '#666666',
  remembered: '#222266',
  door: '#a58c50',
  feature: '#8888ff',
  item: '#66ff66',
  monster: '#ff5555',
  friendly: '#55ff55',
  player: '#ffffff',
  water: '#0000aa',
  lava: '#aa2200',
  up: '#00ffff',
  down: '#ff00ff',
  portal: '#ff88ff',
  excluded: '#884444',
  // more of the official tile_*_col set; the scene distinguishes these features
  mappedWall: '#444499',
  branchStairs: '#ffff00',
  trap: '#ff0000',
  transporter: '#ff88ff',
}

/**
 * The billboards standing on each cell of a scene, in the scene's own order,
 * built once per scene: a cell's sprites are looked up rather than filtered
 * out of the whole list for every cell drawn.
 */
const standingOn = new WeakMap<Scene, Map<CellKey, Billboard[]>>()
function billboardsOn(scene: Scene): Map<CellKey, Billboard[]> {
  let index = standingOn.get(scene)
  if (!index) {
    index = new Map()
    for (const b of scene.billboards) {
      const k = cellKey(b.x, b.y)
      const list = index.get(k)
      if (list) list.push(b)
      else index.set(k, [b])
    }
    standingOn.set(scene, index)
  }
  return index
}
const NONE: Billboard[] = []

export class Render2d implements MapRenderer {
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null
  private ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null
  private tiles: TileSource | null = null
  private scene: Scene | null = null
  private cursor: SceneCursor | null = null
  private width = 0
  private height = 0
  private dpr = 1
  private opts: Required<Omit<Render2dOptions, 'minimapColours'>> & { minimapColours: typeof DEFAULT_MINIMAP }
  private origin = { x: 0, y: 0 }
  /** the whole css px the cells are drawn right and down of the origin's own place, under an `anchor` */
  private shift = { x: 0, y: 0 }
  private life = new DungeonLife()
  private hits = new HitEffects()
  private active = false
  private sceneRevision = -1
  private time: number | null = null
  private glow = new Map<CellKey, import('@orbrun/scene').Light>()
  private lightTime = -Infinity
  private lightPools: import('@orbrun/scene').LightPool[] = []

  constructor(opts: Render2dOptions = {}) {
    this.opts = {
      liquidMotion: opts.liquidMotion ?? 1,
      living: opts.living ?? false,
      lighting: opts.lighting ?? true,
      animate: opts.animate ?? true,
      cellSize: opts.cellSize ?? 32,
      mode: opts.mode ?? 'tiles',
      follow: opts.follow ?? true,
      center: opts.center ?? null,
      minimapColours: { ...DEFAULT_MINIMAP, ...(opts.minimapColours || {}) },
      mfColours: opts.mfColours ?? null,
      filterScaling: opts.filterScaling ?? false,
      background: opts.background ?? '#000',
      glyphFont: opts.glyphFont ?? 'monospace',
      glyphColours: opts.glyphColours ?? TERM_COLOURS,
      minibars: opts.minibars ?? null,
      minibarStyle: opts.minibarStyle ?? DEFAULT_MINIBAR_APPEARANCE.minibarStyle,
      minibarPosition: opts.minibarPosition ?? DEFAULT_MINIBAR_APPEARANCE.minibarPosition,
      foot: opts.foot ?? 0,
      anchor: opts.anchor ?? null,
    }
    this.life.setLighting(this.opts.lighting)
  }

  /** css px of one cell on the canvas */
  get cellSize(): number {
    return this.opts.cellSize
  }

  get animating() { return this.opts.living && this.opts.animate && this.active }

  setOptions(opts: Render2dOptions) {
    if (opts.liquidMotion !== undefined) this.opts.liquidMotion = opts.liquidMotion
    if (opts.living !== undefined) this.opts.living = opts.living
    if (opts.lighting !== undefined && opts.lighting !== this.opts.lighting) {
      this.opts.lighting = opts.lighting
      this.life.setLighting(opts.lighting)
      this.lightTime = -Infinity
      this.glow.clear()
      this.lightPools = []
    }
    if (opts.animate !== undefined) this.opts.animate = opts.animate
    if (opts.cellSize !== undefined) this.opts.cellSize = opts.cellSize
    if (opts.mode !== undefined) this.opts.mode = opts.mode
    if (opts.follow !== undefined) this.opts.follow = opts.follow
    if (opts.center !== undefined) this.opts.center = opts.center
    if (opts.minimapColours) this.opts.minimapColours = { ...this.opts.minimapColours, ...opts.minimapColours }
    if (opts.mfColours !== undefined) this.opts.mfColours = opts.mfColours
    if (opts.filterScaling !== undefined) this.opts.filterScaling = opts.filterScaling
    if (opts.background !== undefined) this.opts.background = opts.background
    if (opts.glyphFont !== undefined) this.opts.glyphFont = opts.glyphFont
    if (opts.glyphColours !== undefined) this.opts.glyphColours = opts.glyphColours
    if (opts.minibars !== undefined) this.opts.minibars = opts.minibars
    if (opts.minibarStyle !== undefined) this.opts.minibarStyle = opts.minibarStyle
    if (opts.minibarPosition !== undefined) this.opts.minibarPosition = opts.minibarPosition
    if (opts.foot !== undefined) this.opts.foot = opts.foot
    if (opts.anchor !== undefined) this.opts.anchor = opts.anchor
  }

  mount(target: HTMLCanvasElement | OffscreenCanvas): void {
    this.canvas = target
    this.ctx = target.getContext('2d') as CanvasRenderingContext2D
  }
  setTiles(tiles: TileSource): void {
    this.tiles = tiles
  }
  setScene(scene: Scene, now = performance.now() / 1000): void {
    this.hits.observe(scene, this.opts.animate && this.opts.living)
    if (this.opts.living && (scene !== this.scene || scene.revision !== this.sceneRevision)) { this.life.observe(scene, now); this.lightTime = -Infinity }
    this.scene = scene
    this.sceneRevision = scene.revision
  }
  setCursor(cursor: SceneCursor | null): void {
    this.cursor = cursor
  }
  resize(width: number, height: number, dpr: number): void {
    this.width = width
    this.height = height
    this.dpr = dpr
    if (this.canvas) {
      this.canvas.width = Math.round(width * dpr)
      this.canvas.height = Math.round(height * dpr)
    }
  }
  destroy(): void {
    this.hits.clear()
    this.life.clear()
    this.active = false
    this.canvas = null
    this.ctx = null
  }

  /**
   * cell_renderer.js `render_cell` for one cell at canvas position (sx, sy):
   * the terrain, whatever stands there with its badges, then the cell's own
   * markers. In glyph mode the glyph stands in for all of it; hybrid draws
   * the terrain with the glyph over it. The WebTiles monster list and action
   * panel draw their thumbnails through this.
   *
   * `bare` drops everything that is the cell rather than the thing: no
   * terrain under it and none of the cell's own markers (the travel trail,
   * exclusions, the new-stairs badge), leaving what stands there and the
   * badges it carries — its status icons and damage bar. The glyph modes
   * lose their black square and their hybrid backing with it. Drawn on a
   * cleared canvas that is the sprite cut out of the dungeon, which is what
   * the edge pips (orbrun pips.ts) want: a marker on the view's edge should
   * be the monster, not a tile of floor with a monster on it.
   */
  renderCell(x: number, y: number, sx: number, sy: number, cs = this.opts.cellSize, { bare = false }: { bare?: boolean } = {}): void {
    const ctx = this.ctx
    const scene = this.scene
    if (!ctx || !scene) return
    this.time = null
    const cell = scene.cells.get(cellKey(x, y))
    if (!cell) return
    const dpr = this.dpr
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = this.opts.filterScaling
    const minimap = this.opts.mode === 'minimap' || !this.tiles
    const glyphs = this.opts.mode === 'glyphs' && !minimap
    const hybrid = this.opts.mode === 'hybrid' && !minimap
    if (glyphs || hybrid) ctx.font = `${Math.floor(cs * 0.8)}px ${this.opts.glyphFont}`
    if (minimap) {
      if (!bare) this.drawMinimapCell(ctx, cell, sx, sy, cs)
    } else if (glyphs) this.drawGlyphCell(ctx, cell, sx, sy, cs, bare ? 'none' : 'fill')
    else {
      if (!bare) this.drawTileCell(ctx, cell, sx, sy, cs)
      const here = billboardsOn(scene).get(cellKey(x, y)) ?? NONE
      for (const b of here) {
        if (hybrid && b.kind !== 'cloud' && b.kind !== 'projectile') continue
        const alpha = b.alpha ?? (b.kind === 'cloud' ? 0.75 : 1)
        if (alpha !== 1) ctx.globalAlpha = alpha
        if (b.layers) for (const l of b.layers) this.drawTile(ctx, l.tile, sx, sy, cs, l.ox, l.oy, l.ymax)
        else this.drawTile(ctx, b.tile, sx, sy, cs)
        if (alpha !== 1) ctx.globalAlpha = 1
      }
      if (hybrid && here.some((b) => b.kind !== 'cloud' && b.kind !== 'projectile')) this.drawGlyphCell(ctx, cell, sx, sy, cs, bare ? 'none' : 'shade')
      for (const b of here) {
        if (b.statusIcons) for (const i of b.statusIcons) this.drawTile(ctx, i.tile, sx, sy, cs, i.ox, i.oy, undefined, i.at)
        if (b.kind === 'monster' && cell.visibility === 'visible') this.drawCreatureBar(ctx, b, sx, sy, cs)
      }
      if (!bare && cell.icons) for (const i of cell.icons) this.drawTile(ctx, i, sx, sy, cs)
    }
    ctx.restore()
  }

  /**
   * One tile (or a stack of them) at canvas position (sx, sy) with no cell
   * behind it: the action panel's item tiles and gui buttons.
   */
  drawTiles(ids: number[], sx: number, sy: number, cs = this.opts.cellSize, ymax?: number): void {
    const ctx = this.ctx
    if (!ctx) return
    const dpr = this.dpr
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = this.opts.filterScaling
    for (const id of ids) this.drawTile(ctx, id, sx, sy, cs, 0, 0, ymax)
    ctx.restore()
  }

  /**
   * One tile blown up to fill a `size` square at (sx, sy) with no cell
   * behind it: its opaque texels alone, scaled to fit inside the square
   * less `pad` on each side and centred, whatever corner of its cell the
   * tile is authored in. A status badge that paints a few texels in a
   * cell's corner comes out as a full-size mark this way (orbrun's status
   * strip).
   */
  drawTileFit(id: number, sx: number, sy: number, size: number, pad = 0): void {
    const ctx = this.ctx
    const tiles = this.tiles
    if (!ctx || !tiles) return
    const rect = tiles.tile(id)
    if (!rect || rect.w <= 0 || rect.h <= 0) return
    const img = tiles.atlas(rect.atlas)
    if (!img) return
    const room = Math.max(0, size - 2 * pad)
    const scale = room / Math.max(rect.w, rect.h)
    const w = rect.w * scale
    const h = rect.h * scale
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.imageSmoothingEnabled = this.opts.filterScaling
    ctx.drawImage(img as CanvasImageSource, rect.sx, rect.sy, rect.w, rect.h, sx + (size - w) / 2, sy + (size - h) / 2, w, h)
    ctx.restore()
  }

  /** Clear the whole canvas to black (or transparent). */
  clear(transparent = false): void {
    const ctx = this.ctx
    if (!ctx || !this.canvas) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (transparent) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    else {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    }
    ctx.restore()
  }

  /** Where the centre of cell `x`, `y` was drawn in the last render, in css px, before any turn of the map. */
  cellCentre(x: number, y: number): { x: number; y: number } {
    const cs = this.opts.cellSize
    return { x: this.shift.x + (x - this.origin.x + 0.5) * cs, y: this.shift.y + (y - this.origin.y + 0.5) * cs }
  }

  project(x: number, y: number, _height = 0) {
    return this.cellCentre(x, y)
  }

  pick(px: number, py: number): CellKey | null {
    const cs = this.opts.cellSize
    const x = Math.floor((px - this.shift.x) / cs) + this.origin.x
    const y = Math.floor((py - this.shift.y) / cs) + this.origin.y
    if (!this.scene) return null
    const k = cellKey(x, y)
    return this.scene.cells.has(k) ? k : null
  }

  impact(x: number, y: number, strength: number, now: number) {
    if (!this.opts.living || !this.opts.animate || this.scene?.cells.get(cellKey(x, y))?.visibility !== 'visible') return
    this.life.ripple(x, y, now, strength)
    this.active = true
  }

  hit(effect: HitEffect, now: number) {
    if (this.opts.living && this.opts.animate && this.scene && this.hits.spawn(this.scene, effect, now)) this.active = true
  }

  render(now = performance.now() / 1000): void {
    const ctx = this.ctx
    const scene = this.scene
    if (!ctx || !scene || !this.canvas) return
    this.active = false
    this.hits.observe(scene, this.opts.animate && this.opts.living)
    this.hits.tick(scene, now)
    if (this.hits.active) this.active = true
    const living = this.opts.living && this.opts.mode === 'tiles' && !!this.tiles
    this.time = living && this.opts.animate ? now : null
    this.life.tick(now)
    if (living && this.opts.lighting && now - this.lightTime > 0.1) {
      const lighting = lightingFor(scene, this.life.emitters(now))
      this.glow = lighting.field
      this.lightPools = lighting.pools
      this.lightTime = now
    }
    const cs = this.opts.cellSize
    const dpr = this.dpr
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // a translucent background must replace the last frame, not stack on it
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = this.opts.background
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.imageSmoothingEnabled = this.opts.filterScaling
    const cols = Math.ceil(this.width / cs)
    // the rows the view is centred in: those above the foot (`foot`)
    const rows = Math.ceil(Math.max(cs, this.height - this.opts.foot) / cs)
    const cam = scene.player
    let ox: number
    let oy: number
    const centre = this.opts.center
    if (centre) {
      // dungeon_renderer.js set_view_center: view.x = centre - floor(cols / 2)
      ox = centre.x - Math.floor(cols / 2)
      oy = centre.y - Math.floor(rows / 2)
    } else if (this.opts.follow && cam) {
      ox = cam.x - Math.floor(cols / 2)
      oy = cam.y - Math.floor(rows / 2)
    } else {
      const b = scene.bounds
      const bw = b.right - b.left + 1
      const bh = b.bottom - b.top + 1
      ox = b.left - Math.floor((cols - bw) / 2)
      oy = b.top - Math.floor((rows - bh) / 2)
    }
    // the centred cell's top-left corner on the anchor less half a cell, on a whole css px: the origin a whole cell, and
    // what is left of the way there a shift of the whole drawing
    const anchored = this.opts.anchor ? (centre ?? (this.opts.follow && cam ? cam : null)) : null
    let shiftX = 0
    let shiftY = 0
    if (anchored && this.opts.anchor) {
      const kx = Math.round(this.opts.anchor.x - cs / 2)
      const ky = Math.round(this.opts.anchor.y - cs / 2)
      ox = anchored.x - Math.floor(kx / cs)
      oy = anchored.y - Math.floor(ky / cs)
      shiftX = kx - Math.floor(kx / cs) * cs
      shiftY = ky - Math.floor(ky / cs) * cs
    }
    this.origin = { x: ox, y: oy }
    this.shift = { x: shiftX, y: shiftY }
    if (shiftX || shiftY) ctx.translate(shiftX, shiftY)
    const minimap = this.opts.mode === 'minimap' || !this.tiles
    const glyphs = this.opts.mode === 'glyphs' && !minimap
    const hybrid = this.opts.mode === 'hybrid' && !minimap
    const inView = (sx: number, sy: number) => {
      return !(sx + shiftX < -cs || sy + shiftY < -cs || sx + shiftX > this.width || sy + shiftY > this.height)
    }
    if (glyphs || hybrid) ctx.font = `${Math.floor(cs * 0.8)}px ${this.opts.glyphFont}`
    /** Fetch only the minimap's visible cells, preserving tile-view drawing order. */
    const minimapCells = (): Iterable<SceneCell> => {
      const minX = -cs / 2 - shiftX, minY = -cs / 2 - shiftY
      const maxX = this.width + cs / 2 - shiftX, maxY = this.height + cs / 2 - shiftY
      const x0 = Math.floor(minX / cs - 0.5) - 1 + ox
      const x1 = Math.ceil(maxX / cs - 0.5) + 1 + ox
      const y0 = Math.floor(minY / cs - 0.5) - 1 + oy
      const y1 = Math.ceil(maxY / cs - 0.5) + 1 + oy
      if ((x1 - x0 + 1) * (y1 - y0 + 1) >= scene.cells.size) return scene.cells.values()
      const found: SceneCell[] = []
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const cell = scene.cells.get(cellKey(x, y))
          if (cell) found.push(cell)
        }
      }
      return found
    }
    for (const cell of minimap ? minimapCells() : scene.cells.values()) {
      const sx = (cell.x - ox) * cs
      const sy = (cell.y - oy) * cs
      if (!inView(sx, sy)) continue
      if (minimap) this.drawMinimapCell(ctx, cell, sx, sy, cs)
      else if (glyphs) this.drawGlyphCell(ctx, cell, sx, sy, cs, 'fill')
      else this.drawTileCell(ctx, cell, sx, sy, cs, living ? this.time ?? 0 : undefined)
    }
    // on the floor, under what stands on it
    if (!minimap && !glyphs) {
      // things standing in cells, in scene order, then their badges
      for (const b of scene.billboards) {
        const sx = (b.x - ox) * cs
        const sy = (b.y - oy) * cs
        if (!inView(sx, sy)) continue
        if (hybrid && b.kind !== 'cloud' && b.kind !== 'projectile') continue
        const alpha = b.alpha ?? (b.kind === 'cloud' ? 0.75 : 1)
        if (alpha !== 1) ctx.globalAlpha = alpha
        {
          const visible = scene.cells.get(cellKey(b.x, b.y))?.visibility === 'visible'
          const pose = livingPose(b.life, b.x, b.y, now, living && this.opts.animate && visible)
          if (living && visible && b.life?.motion && b.life.motion !== 'still' && !b.life.held) this.active = true
          ctx.save()
          if (living && this.opts.animate && visible && b.life) {
            ctx.translate(sx + cs / 2 + pose.x * cs, sy + cs - pose.y * cs)
            ctx.rotate(pose.angle); ctx.scale(pose.sx, pose.sy)
            ctx.translate(-sx - cs / 2, -sy - cs)
          }
          const brightness = this.hits.brightness(combatActorId(b), now)
          if (brightness > 1) {
            if (typeof ctx.filter === 'string') ctx.filter = `brightness(${brightness})`
            else ctx.globalAlpha *= 1 - (brightness - 1) * 0.5
          }
          if (b.layers) for (const l of b.layers) this.drawTile(ctx, l.tile, sx, sy, cs, l.ox, l.oy, l.ymax)
          else this.drawTile(ctx, b.tile, sx, sy, cs)
          if (living && visible && (b.life?.motion === 'gold' || b.life?.motion === 'gem') && pose.glow > 0.05) {
            ctx.globalAlpha = pose.glow * 0.8
            ctx.fillStyle = b.life.motion === 'gold' ? '#fff0b0' : '#c4f4ff'
            const size = Math.max(1, cs / 32)
            ctx.fillRect(sx + cs * 0.5 - size * 2, sy + cs * 0.7, size * 5, size)
            ctx.fillRect(sx + cs * 0.5, sy + cs * 0.7 - size * 2, size, size * 5)
          }
          ctx.restore()
        }
        if (alpha !== 1) ctx.globalAlpha = 1
      }
      if (hybrid) {
        // hybrid: the glyph stands in for the sprite, so it goes under the badges
        const on = billboardsOn(scene)
        for (const cell of scene.cells.values()) {
          const sx = (cell.x - ox) * cs
          const sy = (cell.y - oy) * cs
          if (!inView(sx, sy)) continue
          if (on.get(cellKey(cell.x, cell.y))?.some((b) => b.kind !== 'cloud' && b.kind !== 'projectile')) this.drawGlyphCell(ctx, cell, sx, sy, cs, 'shade')
        }
      }
      // Status badges and health bars over the sprite or its hybrid glyph.
      for (const b of scene.billboards) {
        if (!b.statusIcons && !b.damage) continue
        const sx = (b.x - ox) * cs
        const sy = (b.y - oy) * cs
        if (!inView(sx, sy)) continue
        if (b.statusIcons) for (const i of b.statusIcons) this.drawTile(ctx, i.tile, sx, sy, cs, i.ox, i.oy, undefined, i.at)
        if (b.kind === 'monster' && scene.cells.get(cellKey(b.x, b.y))?.visibility === 'visible') this.drawCreatureBar(ctx, b, sx, sy, cs)
      }
    } else if (minimap) {
      // Protocol map features take precedence over remembered actor and item art.
      for (const b of scene.billboards) {
        const sx = (b.x - ox) * cs
        const sy = (b.y - oy) * cs
        if (!inView(sx, sy)) continue
        const cell = scene.cells.get(cellKey(b.x, b.y))
        if (cell?.mf !== undefined && this.opts.mfColours?.[cell.mf]) continue
        if (!cell || cell.visibility === 'unseen' || (b.kind === 'monster' && cell.visibility !== 'visible')) continue
        const c = this.opts.minimapColours
        if (b.kind === 'monster' || b.kind === 'item') {
          ctx.fillStyle = b.kind === 'monster' ? (b.attitude === 'friendly' ? c.friendly : c.monster) : c.item
          ctx.fillRect(sx, sy, cs, cs)
        }
      }
    }
    if (living) for (const { source, cells } of this.lightPools) {
      const x = (source.x - ox + 0.5) * cs, y = (source.y - oy + 0.5) * cs, radius = source.radius * cs
      if (!inView(x - cs / 2, y - cs / 2) && (x + radius < 0 || y + radius < 0 || x - radius > this.width || y - radius > this.height)) continue
      this.active = true
      ctx.save(); ctx.beginPath()
      for (const cell of cells) ctx.rect((cell.x - ox) * cs, (cell.y - oy) * cs, cs, cs)
      ctx.clip(); ctx.globalCompositeOperation = 'screen'
      const power = source.power * (this.opts.animate ? lightPulse(source, now) : 1)
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, `rgba(${source.colour},${power * 0.5})`)
      gradient.addColorStop(0.45, `rgba(${source.colour},${power * 0.12})`)
      gradient.addColorStop(1, `rgba(${source.colour},0)`)
      ctx.fillStyle = gradient; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2); ctx.restore()
    }
    // cell badges (travel trail, new stairs, exclusions) and veils, above everything at the cell
    if (!minimap) {
      for (const cell of scene.cells.values()) {
        const sx = (cell.x - ox) * cs
        const sy = (cell.y - oy) * cs
        if (!inView(sx, sy)) continue
        if (cell.icons && !glyphs) for (const i of cell.icons) this.drawTile(ctx, i, sx, sy, cs)
        if (cell.kind === 'unknown') continue
        if (cell.visibility !== 'visible') {
          ctx.fillStyle = living ? 'rgba(10,20,42,0.62)' : cell.flags.magicMapped ? 'rgba(0,0,40,0.45)' : 'rgba(0,0,0,0.45)'
          ctx.fillRect(sx, sy, cs, cs)
        } else if (cell.flags.outOfRange) {
          // Match the opacity of WebTiles' OOR_MESH.
          ctx.fillStyle = 'rgba(0,0,0,0.43)'
          ctx.fillRect(sx, sy, cs, cs)
        }
        if (living) this.livingCell(ctx, cell, sx, sy, cs, now)
        // the flash covers the whole cell, over everything drawn in it
        // (cell_renderer.js `render_flash`).
        const flash = flashOf(cell)
        if (flash.a > 0) {
          const c = (v: number) => Math.round(v * 255)
          ctx.fillStyle = `rgba(${c(flash.r)},${c(flash.g)},${c(flash.b)},${flash.a})`
          ctx.fillRect(sx, sy, cs, cs)
        }
      }
    }
    // The player's own cell on the minimap.
    if (scene.playerOnLevel && minimap) {
      const px = (scene.player.x - ox) * cs
      const py = (scene.player.y - oy) * cs
      {
        ctx.fillStyle = this.opts.minimapColours.player
        ctx.fillRect(px, py, cs, cs)
      }
    }
    if (scene.playerOnLevel && !minimap && this.opts.minibars) {
      const px = (scene.player.x - ox) * cs
      const py = (scene.player.y - oy) * cs
      const bars = minibarRects(this.opts.minibars, this.opts.minibarStyle)
      this.drawBarRects(ctx, bars, px, py, cs, this.opts.minibarStyle === 'default')
    }
    const cursor = this.cursor
    if (cursor) {
      if (cursor.grid && !minimap) {
        // a faint outline on every known cell: where the cursor may go
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'
        ctx.lineWidth = 1
        for (const cell of scene.cells.values()) {
          if (cell.kind === 'unknown') continue
          const sx = (cell.x - ox) * cs
          const sy = (cell.y - oy) * cs
          if (!inView(sx, sy)) continue
          ctx.strokeRect(sx + 0.5, sy + 0.5, cs - 1, cs - 1)
        }
      }
      const cx = (cursor.x - ox) * cs
      const cy = (cursor.y - oy) * cs
      // the same icon WebTiles paints over the cell; an outline when the gamedata has none
      const icon = cursor.tile
      if (minimap && cs === 1) {
        ctx.fillStyle = cursor.mode === 'map' ? '#ffffff' : '#ff8800'
        ctx.fillRect(cx, cy, 1, 1)
      } else if (icon !== undefined && this.tiles && this.tiles.tile(icon)) this.drawTile(ctx, icon, cx, cy, cs)
      else
        {
          ctx.strokeStyle = cursor.mode === 'map' ? '#ffffff' : '#ff8800'
          ctx.lineWidth = 2
          ctx.strokeRect(cx + 1, cy + 1, cs - 2, cs - 2)
        }
    }
    ctx.restore()
  }

  private drawMinimapCell(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cell: SceneCell, sx: number, sy: number, cs: number) {
    const c = this.opts.minimapColours
    // minimap.js `update`: the server's map feature indexes the rc palette directly
    const mfc = this.opts.mfColours
    if (mfc && cell.mf !== undefined && mfc[cell.mf]) {
      ctx.fillStyle = mfc[cell.mf] as string
      ctx.fillRect(sx, sy, cs, cs)
      return
    }
    let colour = c.unknown
    const f = cell.feature
    if (cell.kind === 'unknown') colour = c.unknown
    else if (cell.flags.excluded) colour = c.excluded
    else if (f?.type === 'stairs' && f.branch) colour = c.branchStairs
    else if (cell.beacon === 'up') colour = c.up
    else if (cell.beacon === 'down') colour = c.down
    else if (f?.type === 'transporter') colour = c.transporter
    else if (cell.beacon === 'portal') colour = c.portal
    else if (f?.type === 'trap') colour = c.trap
    else if (cell.kind === 'door') colour = c.door
    else if (cell.kind === 'feature') colour = c.feature
    else if (cell.flags.lava) colour = c.lava
    else if (cell.flags.water) colour = c.water
    else if (cell.kind === 'wall') colour = cell.visibility === 'visible' ? c.wall : c.mappedWall
    else colour = cell.visibility === 'visible' ? c.floor : c.remembered
    ctx.fillStyle = colour
    ctx.fillRect(sx, sy, cs, cs)
  }

  /** Shared atmospheric decoration for tile-based supporting views. */
  private livingCell(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cell: SceneCell, sx: number, sy: number, cs: number, now: number) {
    if (cell.visibility !== 'visible' || !this.scene) return
    const time = this.opts.animate ? now : 0
    ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, cs, cs); ctx.clip()
    const warm = lanternAt(this.scene, cell)
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = `rgba(255,191,110,${warm})`; ctx.fillRect(sx, sy, cs, cs)
    const light = this.glow.get(cellKey(cell.x, cell.y))
    if (light && cell.occluder) { ctx.fillStyle = `rgba(${light.colour},${light.strength})`; ctx.fillRect(sx, sy, cs, cs); this.active = true }
    ctx.globalCompositeOperation = 'source-over'
    const motion = cell.life?.motion
    if (motion && motion !== 'still' && !liquidMaterial(cell)) this.active = true
    const pose = livingPose(cell.life, cell.x, cell.y, time, this.opts.animate)
    if (pose.glow && !liquidMaterial(cell)) { ctx.fillStyle = `rgba(180,215,255,${pose.glow * 0.035})`; ctx.fillRect(sx, sy, cs, cs) }
    for (const ripple of this.opts.animate ? this.life.ripples : []) {
      const age = now - ripple.born
      if (age < 0 || age >= 1.5) continue
      this.active = true; ctx.strokeStyle = `rgba(225,235,245,${ripple.strength * (1 - age / 1.5) * 0.4})`
      ctx.beginPath(); ctx.arc(sx + (ripple.x - cell.x + 0.5) * cs, sy + (ripple.y - cell.y + 0.5) * cs, cs * (0.1 + age * 1.6), 0, Math.PI * 2); ctx.stroke()
    }
    // Dark, curling fingers sit only along unknown neighbours; no hidden tiles are sampled.
    for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const n = this.scene.cells.get(cellKey(cell.x + dx, cell.y + dy))
      if (n && n.kind !== 'unknown' && n.visibility !== 'unseen') continue
      const x = sx + cs * (dx > 0 ? 1 : dx < 0 ? 0 : 0.5), y = sy + cs * (dy > 0 ? 1 : dy < 0 ? 0 : 0.5)
      const g = ctx.createLinearGradient(x, y, x - dx * cs * 0.23, y - dy * cs * 0.23)
      g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(sx, sy, cs, cs)
    }
    ctx.restore()
  }

  private drawTileCell(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cell: SceneCell, sx: number, sy: number, cs: number, liquidTime?: number) {
    if (cell.kind === 'unknown') return
    if (cell.kind === 'wall') {
      this.drawTile(ctx, cell.wallTile ?? cell.floorTile, sx, sy, cs)
      if (cell.wallOverlays) for (const o of cell.wallOverlays) this.drawTile(ctx, o, sx, sy, cs)
      return
    }
    this.drawTile(ctx, cell.floorTile, sx, sy, cs)
    if (liquidTime !== undefined && this.opts.liquidMotion > 0) {
      const material = liquidMaterial(cell)
      if (material) {
        const tile = this.tiles?.tile(cell.floorTile)
        const image = tile && this.tiles?.atlas(tile.atlas)
        if (tile && image) {
          const scale = cs / tile.cell
          const rect = { x: sx + tile.ox * scale, y: sy + tile.oy * scale, width: tile.w * scale, height: tile.h * scale }
          refractLiquid(ctx, image as CanvasImageSource, tile, rect, material, cell, liquidTime, this.dpr, this.opts.liquidMotion)
          this.active = true
        }
      }
    }
    if (cell.underlays) for (const o of cell.underlays) this.drawTile(ctx, o, sx, sy, cs)
    if (cell.featureTile !== undefined) {
      const feature = cell.featureTile
      if (this.time === null || cell.visibility !== 'visible' || !cell.life) this.drawTile(ctx, feature, sx, sy, cs)
      else {
        const pose = livingPose(cell.life, cell.x, cell.y, this.time)
        ctx.save(); ctx.translate(sx + cs / 2, sy + cs); ctx.rotate(pose.angle); ctx.scale(pose.sx, pose.sy)
        ctx.translate(-sx - cs / 2, -sy - cs); this.drawTile(ctx, feature, sx, sy, cs); ctx.restore()
      }
    }
    if (cell.kind === 'door' && cell.wallOverlays) for (const o of cell.wallOverlays) this.drawTile(ctx, o, sx, sy, cs)
    if (cell.overlays) for (const o of cell.overlays) this.drawTile(ctx, o, sx, sy, cs)
  }

  /**
   * Glyph rendering: the server's glyph and colour for the cell, as WebTiles'
   * glyph and hybrid modes. `bg` is what goes behind the glyph: the cell's
   * black square in glyph mode, hybrid's dark backing over the tile, or
   * nothing at all for a bare cell, where the glyph is the whole sprite.
   */
  private drawGlyphCell(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cell: SceneCell, sx: number, sy: number, cs: number, bg: 'fill' | 'shade' | 'none') {
    const g = cell.glyph || ' '
    if (bg === 'fill') {
      ctx.fillStyle = '#000'
      ctx.fillRect(sx, sy, cs, cs)
    } else if (bg === 'shade') {
      // hybrid: a dark square so the glyph reads over the tile
      ctx.fillStyle = 'rgba(0,0,0,0.75)'
      ctx.fillRect(sx + cs * 0.15, sy + cs * 0.1, cs * 0.7, cs * 0.8)
    }
    if (g === ' ') return
    const col = (cell.colour ?? 7) & 15
    ctx.fillStyle = this.opts.glyphColours[col] || '#aaaaaa'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(g, sx + cs / 2, sy + cs / 2)
  }

  private drawCreatureBar(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, b: Billboard, x: number, y: number, cs: number) {
    if (!b.damage || b.damage === 'uninjured') return
    if (this.opts.minibarStyle === 'default' && b.damageTile !== undefined && drawWoundTile(ctx, this.tiles, b.damageTile,
      { x, y, width: cs, height: cs }, this.dpr, this.opts.minibarPosition)) return
    this.drawBarRects(ctx, woundBarRects(b.damage), x, y, cs)
  }

  /** Draw a bar stack against the selected edge of the cell. */
  private drawBarRects(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, rects: readonly BarRect[], x: number, y: number, cs: number, flat = false) {
    const last = rects.at(-1)
    if (!last) return
    const s = cs / MINIBAR_CELL
    const barHeight = Math.floor(Math.round(cs * this.dpr) / 16) / this.dpr
    if (flat && barHeight === 0) return
    const row = (t: number) => flat ? t * barHeight / MINIBAR_ROWS : Math.round(t * s)
    const thickness = flat ? row(last.y + last.h) : Math.max(row(last.y + last.h), row(last.y) + 1)
    const edge = this.opts.minibarPosition === 'bottom' ? y + cs - thickness : y
    for (const r of rects) {
      // edges snapped, not widths, so adjoining run segments neither gap nor overlap
      const top = row(r.y)
      const h = flat ? barHeight : Math.max(1, row(r.y + r.h) - top)
      const left = Math.round(r.x * s)
      const w = flat ? r.w * s : Math.max(1, Math.round((r.x + r.w) * s) - left)
      ctx.globalAlpha = r.alpha
      ctx.fillStyle = r.colour
      ctx.fillRect(x + left, edge + top, w, h)
    }
    ctx.globalAlpha = 1
  }

  private drawTile(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    id: number,
    sx: number,
    sy: number,
    cs: number,
    ox = 0,
    oy = 0,
    ymax?: number,
    at?: 'top',
  ) {
    const tiles = this.tiles
    if (!tiles) return
    const rect = tiles.tile(id)
    if (!rect) return
    // a badge pinned to the top edge: its opaque texels start on row 0 of the frame
    if (at === 'top') oy = -rect.oy
    const img = tiles.atlas(rect.atlas)
    if (!img) return
    const scale = cs / rect.cell
    let h = rect.h
    let sh = rect.h
    if (ymax !== undefined && ymax < rect.oy + rect.h) {
      sh = Math.max(0, ymax - rect.oy)
      h = sh
    }
    if (h <= 0) return
    ctx.drawImage(
      img as CanvasImageSource,
      rect.sx,
      rect.sy,
      rect.w,
      sh,
      sx + (rect.ox + ox) * scale,
      sy + (rect.oy + oy) * scale,
      rect.w * scale,
      h * scale,
    )
  }
}
