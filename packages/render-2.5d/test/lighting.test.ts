import { afterEach, expect, it, vi } from 'vitest'
import { cellKey, emptyScene } from '@orbrun/scene'
import { DungeonLighting } from '../src/lighting'

function context() {
  return new Proxy({ createRadialGradient: vi.fn(() => ({ addColorStop() {} })) } as Record<string, unknown>, {
    get(target, key: string) { return target[key] ??= vi.fn() },
  }) as unknown as CanvasRenderingContext2D
}
class Canvas {
  private ctx = context()
  constructor(public width: number, public height: number) {}
  getContext() { return this.ctx }
}
afterEach(() => vi.unstubAllGlobals())

it('culls unlit samples while preserving displaced sprite lighting and clearing old light bounds', () => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  const scene = emptyScene()
  scene.playerOnLevel = true
  for (const x of [0, 10]) scene.cells.set(cellKey(x, 0), {
    x, y: 0, kind: 'floor', visibility: 'visible', occluder: false,
    flags: { water: false, lava: false, excluded: false, travelTrail: false, newStair: false, cursor: false },
  })
  const lighting = new DungeonLighting(), ctx = context()
  const projection = { x: 0, y: 0, width: 1000, height: 600, scale: 40, tilt: Math.PI / 4 }
  const source = { x: 0, y: 0, radius: 1, power: 1, colour: [255, 128, 0] as [number, number, number] }
  const near = { x: 490, y: 290, width: 20, height: 20 }, far = { ...near, x: 890 }
  const mask = new Canvas(32, 32) as unknown as OffscreenCanvas
  lighting.build(scene, projection, [source], 1, true)
  lighting.draw(ctx, near, mask, far)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  lighting.draw(ctx, far, mask, near) // A moving sprite samples light at its source footprint.
  expect(ctx.drawImage).toHaveBeenCalledOnce()
  vi.mocked(ctx.drawImage).mockClear()
  lighting.build(scene, projection, [{ ...source, x: 10 }], 2, true)
  lighting.draw(ctx, near, mask)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  lighting.draw(ctx, far, mask)
  expect(ctx.drawImage).toHaveBeenCalledOnce()
  vi.mocked(ctx.drawImage).mockClear()
  lighting.build(scene, projection, [], 3, true)
  lighting.draw(ctx, far, mask)
  expect(ctx.drawImage).not.toHaveBeenCalled()
  lighting.clear()
  lighting.build(scene, projection, [source], 4, false)
  lighting.draw(ctx, near, mask)
  expect(ctx.drawImage).toHaveBeenCalledOnce()
})

it('reuses a pulsing light until its receiving silhouette changes and isolates submitted sprite samples', () => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  const scene = emptyScene(), lighting = new DungeonLighting(), ctx = context()
  const projection = { x: 0, y: 0, width: 200, height: 120, scale: 30, tilt: Math.PI / 4 }
  for (const x of [0, 1]) scene.cells.set(cellKey(x, 0), {
    x, y: 0, kind: 'floor', visibility: 'visible', occluder: false,
    flags: { water: false, lava: false, excluded: false, travelTrail: false, newStair: false, cursor: false },
  })
  const source = { x: 0, y: 0, radius: 2, colour: [80, 180, 240] as [number, number, number], power: 0.65, pulse: 'slow' as const }
  const rect = { x: 90, y: 50, width: 20, height: 20 }
  const mask = new Canvas(36, 36) as unknown as OffscreenCanvas
  lighting.build(scene, projection, [source], 1, true)
  lighting.draw(ctx, rect)
  const field = vi.mocked(ctx.drawImage).mock.calls[0][0] as OffscreenCanvas
  const fieldInk = field.getContext('2d')!
  const stamp = vi.mocked(fieldInk.drawImage).mock.calls[0][0] as OffscreenCanvas
  const gradient = stamp.getContext('2d')!.createRadialGradient
  const power = fieldInk.globalAlpha
  lighting.draw(ctx, rect, mask)
  lighting.draw(ctx, rect, mask)
  const samples = vi.mocked(ctx.drawImage).mock.calls
  expect(samples[1][0]).not.toBe(samples[2][0])

  lighting.build(scene, projection, [source], 2, true)
  expect(gradient).toHaveBeenCalledTimes(1)
  expect(fieldInk.globalAlpha).not.toBe(power)
  lighting.draw(ctx, rect, mask)
  expect(samples[3][0]).toBe(samples[1][0])

  // A fading receiver can stop accepting light between scene updates.
  lighting.build(scene, projection, [source], 3, true, undefined, undefined, c => c.x === 0)
  expect(gradient).toHaveBeenCalledTimes(2)

  lighting.compact = true
  lighting.draw(ctx, rect, mask)
  const [tint, x, y, width, height] = vi.mocked(ctx.drawImage).mock.lastCall!
  expect(tint).toMatchObject({ width: 18, height: 18 })
  expect([x, y, width, height]).toEqual([rect.x, rect.y, rect.width, rect.height])
  expect(mask).toMatchObject({ width: 36, height: 36 })
})

it('keeps the soft light field small and reuses light stamps across subpixel camera pans', () => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  const scene = emptyScene(), lighting = new DungeonLighting(), ctx = context()
  scene.cells.set(cellKey(0, 0), {
    x: 0, y: 0, kind: 'floor', visibility: 'visible', occluder: false,
    flags: { water: false, lava: false, excluded: false, travelTrail: false, newStair: false, cursor: false },
  })
  const view = { x: 0, y: 0, width: 390, height: 844, scale: 30, tilt: Math.PI / 4 }
  const source = { x: 0, y: 0, radius: 2, power: 1, colour: [255, 128, 0] as [number, number, number] }
  lighting.build(scene, view, [source], 1, false)
  lighting.draw(ctx, { x: 190, y: 415, width: 10, height: 10 })
  const field = vi.mocked(ctx.drawImage).mock.calls[0][0] as OffscreenCanvas
  expect(field.width).toBe(114)
  const draws = vi.mocked(field.getContext('2d')!.drawImage).mock.calls
  const stamp = draws[0][0] as OffscreenCanvas
  lighting.build(scene, { ...view, x: 0.25 }, [source], 2, false)
  expect(draws[1][0]).toBe(stamp)
  expect(draws[1][1]).toBeCloseTo(Number(draws[0][1]) - 7.5)
  expect(stamp.getContext('2d')!.createRadialGradient).toHaveBeenCalledOnce()
})

it('bounds dense lighting samples across mask sizes and reclaims idle sizes next frame', () => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  const scene = emptyScene(), lighting = new DungeonLighting(), ctx = context()
  scene.cells.set(cellKey(0, 0), {
    x: 0, y: 0, kind: 'floor', visibility: 'visible', occluder: false,
    flags: { water: false, lava: false, excluded: false, travelTrail: false, newStair: false, cursor: false },
  })
  const projection = { x: 0, y: 0, width: 200, height: 120, scale: 30, tilt: Math.PI / 4 }
  const source = { x: 0, y: 0, radius: 2, power: 1, colour: [255, 128, 0] as [number, number, number] }
  const rect = { x: 90, y: 50, width: 20, height: 20 }
  const draw = (size: number) => lighting.draw(ctx, rect, new Canvas(size, 384) as unknown as OffscreenCanvas)
  lighting.build(scene, projection, [source], 1, true)
  for (let size = 384; size < 440; size++) draw(size)
  draw(384)
  const samples = vi.mocked(ctx.drawImage).mock.calls.map(([sample]) => sample as OffscreenCanvas)
  expect(samples.length).toBeGreaterThan(1)
  expect(new Set(samples).size).toBe(samples.length)
  expect(samples.reduce((pixels, sample) => pixels + sample.width * sample.height, 0)).toBeLessThanOrEqual(2 * 1024 * 1024)
  lighting.build(scene, projection, [source], 2, true)
  draw(440)
  expect(vi.mocked(ctx.drawImage).mock.lastCall?.[0]).toMatchObject({ width: 440 })
})

it('reuses the floor light as the camera pans and includes moving silhouettes at its edge', () => {
  vi.stubGlobal('OffscreenCanvas', Canvas)
  const scene = emptyScene(), lighting = new DungeonLighting(), ctx = context()
  const projection = { x: 0, y: 0, width: 390, height: 844, scale: 24.5, tilt: Math.PI / 4 }
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) scene.cells.set(cellKey(x, y), {
    x, y, kind: 'floor', visibility: 'visible', occluder: false,
    flags: { water: false, lava: false, excluded: false, travelTrail: false, newStair: false, cursor: false },
  })
  scene.billboards = [{ kind: 'monster', tile: 1, height: 1, x: 0, y: 0 }]
  const source = { x: 0, y: 0, radius: 3, colour: [255, 118, 30] as [number, number, number], power: 0.45 }
  const frame = (cameraX: number, actorX: number) => lighting.build(scene, { ...projection, x: cameraX }, [source], 0, false,
    undefined, () => ({ x: actorX, y: 0 }))
  frame(0, 0)
  lighting.draw(ctx, { x: 190, y: 415, width: 10, height: 10 })
  const field = vi.mocked(ctx.drawImage).mock.calls[0][0] as OffscreenCanvas
  const draws = vi.mocked(field.getContext('2d')!.drawImage).mock.calls
  const stamp = draws[0][0] as OffscreenCanvas
  const ink = stamp.getContext('2d')!
  frame(0.25, 0.5)
  expect(draws[1][1]).toBeCloseTo(draws[0][1] - projection.scale * 0.25)
  expect(ink.fill).toHaveBeenCalledTimes(1)
  frame(0.25, 1.5)
  expect(ink.fill).toHaveBeenCalledTimes(2)
})
