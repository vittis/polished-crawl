import { describe, expect, it } from 'vitest'
import { cellKey, emptyScene, type CreatureSize, type DeathEffect, type DeathKind, type SceneCell } from '@orbrun/scene'
import { DungeonDeaths as DeathEffects } from '../src/death.js'
import { DEATH_ART, DEATH_TEXELS, deathDither } from '../src/death-art.js'
import { debrisPalettes } from '../src/death.js'
import { elementalPalettes } from '../src/elemental-spray.js'
import type { WallSplats } from '../src/wall-splatter.js'

const death = (kind: DeathKind = 'flesh', id = 1): DeathEffect => ({ actorId: 'id:' + id, kind, x: 0, y: 0, height: 0.8, direction: { x: 1, y: 0 } })
function room(radius = 2) {
  const scene = { ...emptyScene(), playerOnLevel: true, levelKey: 'D:1' }
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) scene.cells.set(cellKey(x, y), {
    x, y, visibility: 'visible', kind: 'floor', occluder: false, floorTile: 1, flags: { water: false, lava: false },
  } as SceneCell)
  return scene
}

describe('enemy death presentation', () => {
  it.each(['fire', 'cold', 'poison', 'acid', 'electric', 'magic'] as const)('mixes %s debris with the body, then fades and clips it', tone => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, { ...death(), tone, intensity: 'heavy' }, 1)
    const spray = fx.sample(scene, 1.12)
    expect(spray.some(p => debrisPalettes.flesh.includes(p.colour))).toBe(true)
    expect(spray.some(p => elementalPalettes[tone].includes(p.colour))).toBe(true)
    expect(fx.sample(scene, 1.12)).toEqual(spray)
    scene.cells.get(cellKey(-1, 0))!.visibility = 'remembered'
    scene.cells.get(cellKey(1, 0))!.occluder = true
    expect(fx.sample(scene, 1.3).every(p => {
      const c = scene.cells.get(cellKey(Math.round(p.x), Math.round(p.y)))!
      return c.visibility === 'visible' && !c.occluder
    })).toBe(true)
    expect(fx.sample(scene, 2.1).some(p => elementalPalettes[tone].includes(p.colour))).toBe(false)
    expect(fx.sample(scene, 4.7)).toEqual([])
  })

  it('controls per-spawn density variation without frame randomness, and bounds maximum elemental gore', () => {
    const scene = room(), fixed = new Set<number>(), varied = new Set<number>()
    let normalDeviation = 0, extremeDeviation = 0
    for (let id = 1; id <= 24; id++) {
      const fx = new DeathEffects()
      fx.observe(scene, true); fx.spawn(scene, { ...death('flesh', id), tone: 'acid' }, 1)
      const baseline = fx.sample(scene, 1, 1, 0.75, 0).length
      const normal = fx.sample(scene, 1, 1, 0.75, 1).length
      fixed.add(baseline)
      varied.add(normal)
      normalDeviation += Math.abs(normal - baseline)
      extremeDeviation += Math.abs(fx.sample(scene, 1, 1, 0.75, 2).length - baseline)
      expect(fx.sample(scene, 1.15, 2, 1, 1).length).toBeLessThanOrEqual(192)
      expect(fx.sample(scene, 1.15, 2, 1, NaN)).toEqual(fx.sample(scene, 1.15, 2, 1, 0.25))
    }
    expect(fixed.size).toBe(1)
    expect(varied.size).toBeGreaterThan(4)
    expect(extremeDeviation).toBeGreaterThan(normalDeviation)
  })

  it('adjusts death direction independently of density, with radial and forward endpoints', () => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, death(), 1)
    const sample = (outward: number) => fx.sample(scene, 1.16, 1.25, outward).filter(p => !p.ground)
    const forward = sample(0), radial = sample(1)
    expect(forward.length).toBe(radial.length)
    expect(forward.every(p => p.x > 0)).toBe(true)
    expect(radial.some(p => p.x < -0.1)).toBe(true)
    expect(radial.some(p => p.y < -0.1)).toBe(true)
    expect(radial.some(p => p.y > 0.1)).toBe(true)
    expect(sample(-1)).toEqual(forward)
    expect(sample(2)).toEqual(radial)
    expect(sample(NaN)).toEqual(sample(0.35))
  })

  it.each(['acid', 'cold'] as const)('changes the travel of both body debris and %s debris', tone => {
    const scene = room(5), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, { ...death(), tone }, 1)
    const sample = (reach: number) => fx.sample(scene, 1.2, 1, 1, 0.25, reach).filter(p => !p.ground)
    const near = sample(0.25), far = sample(4)
    expect(far).toHaveLength(near.length)
    for (const palette of [debrisPalettes.flesh, elementalPalettes[tone]]) {
      const distance = (particles: typeof near) => Math.max(...particles.filter(p => palette.includes(p.colour)).map(p => Math.hypot(p.x, p.y)))
      expect(distance(far)).toBeGreaterThan(distance(near) * 8)
    }
  })

  it('scales the lifetime of elemental debris and settled splatter and stops after expiry', () => {
    const scene = room()
    for (const scale of [0.25, 4]) {
      const fx = new DeathEffects()
      fx.observe(scene, true); fx.spawn(scene, { ...death(), tone: 'acid' }, 1)
      const sample = (age: number) => fx.sample(scene, 1 + age, 1, 0.75, 0.25, 1, scale)
      const hasAcid = (particles: ReturnType<typeof sample>) => particles.some(p => elementalPalettes.acid.includes(p.colour))
      expect(hasAcid(sample(0.5 * scale))).toBe(true)
      expect(hasAcid(sample(0.81 * scale))).toBe(false)
      expect(sample(2.6 * scale).some(p => p.ground && p.alpha > 0 && p.alpha < 1)).toBe(true)
      expect(sample(2.71 * scale)).toEqual([])
      expect(fx.active).toBe(false)
    }
  })

  it.each(['flesh', 'ice', 'slime'] as const)('keeps %s debris at the same fade progress at proportional ages', kind => {
    const scene = room(5)
    const alphas = (scale: number) => {
      const fx = new DeathEffects()
      fx.observe(scene, true); fx.spawn(scene, death(kind), 0)
      return fx.sample(scene, 0.95 * scale, 1, 0.75, 0.25, 1, scale).map(p => p.alpha).sort()
    }
    const baseline = alphas(1)
    expect(baseline.length).toBeGreaterThan(0)
    expect(alphas(0.25)).toEqual(baseline)
    expect(alphas(2)).toEqual(baseline)
  })

  it.each([
    ['flesh', 'physical'], ['ice', 'physical'], ['flesh', 'cold'],
  ] as const)('scales %s debris with %s damage by body size only when enabled', (kind, tone) => {
    const scene = room(5)
    const render = (bodySize: CreatureSize | undefined, sizeScaling: number) => {
      const fx = new DeathEffects()
      fx.spawn(scene, { ...death(kind), tone, bodySize }, 1)
      return fx.sample(scene, 1.06, 0.5, 0.75, 0, 1, 1, undefined, sizeScaling)
    }
    const sizes = ['tiny', 'little', 'small', 'medium', 'large', 'giant'] as const
    const counts = sizes.map(size => render(size, 1).length)
    for (const [i, size] of sizes.entries()) {
      if (i > 0) expect(counts[i]).toBeGreaterThan(counts[i - 1])
      expect(render(size, 0)).toEqual(render(undefined, 1))
    }
    const half = render('giant', 0.5).length
    expect(half).toBeGreaterThan(render('medium', 1).length)
    expect(half).toBeLessThan(render('giant', 1).length)
  })

  it('boosts spray reach in proportion to large and giant size scaling', () => {
    const scene = room(5)
    const distance = (bodySize: CreatureSize, scaling: number, reach = 1) => {
      const fx = new DeathEffects()
      fx.spawn(scene, { ...death(), bodySize }, 0)
      const gib = (age: number) => fx.sample(scene, age, 0.5, 0, 0, reach, 1, undefined, scaling).find(p => p.sprite === 'gib')!
      const start = gib(0), end = gib(0.2)
      return Math.hypot(end.x - start.x, end.y - start.y)
    }
    const baseline = distance('medium', 1)
    for (const size of ['tiny', 'little', 'small', 'medium'] as const) expect(distance(size, 1)).toBe(baseline)
    for (const [size, multiplier] of [['large', 1.85], ['giant', 2.8]] as const) {
      expect(distance(size, 0)).toBe(baseline)
      expect(distance(size, 0.5)).toBe(distance('medium', 1, (1 + multiplier) / 2))
      expect(distance(size, 1)).toBe(distance('medium', 1, multiplier))
      expect(distance(size, 1, 0.5)).toBe(distance('medium', 1, multiplier * 0.5))
    }
  })

  it('enlarges the burst, fragments and floor splats for large and giant creatures', () => {
    const scene = room(5)
    const sizes = (bodySize: CreatureSize, scaling: number) => {
      const fx = new DeathEffects()
      fx.spawn(scene, { ...death(), bodySize }, 0)
      const particles = fx.sample(scene, 0.06, 0.5, 0.75, 0.6, 1, 4 / 3, undefined, scaling)
      return [particles[0].size, particles.find(p => p.sprite === 'gib')!.size, particles.find(p => p.ground)!.size]
    }
    const medium = sizes('medium', 1)
    for (const [bodySize, minimum] of [['large', 1.45], ['giant', 2]] as const) {
      expect(sizes(bodySize, 0)).toEqual(medium)
      const boosted = sizes(bodySize, 1)
      for (const [i, base] of medium.entries()) expect(boosted[i]).toBeGreaterThan(base * minimum)
    }
  })

  it.each([
    ['flesh', 'fire'], ['flesh', 'electric'], ['fire', undefined], ['spirit', undefined],
  ] as const)('keeps %s debris with %s damage at the original look and lifetime', (kind, tone) => {
    const scene = room(), fixed = death(kind)
    Object.assign(scene.cells.get(cellKey(0, -1))!, { kind: 'wall', occluder: true })
    const reference = new DeathEffects(), muted = new DeathEffects(), boosted = new DeathEffects()
    reference.spawn(scene, { ...fixed, tone, bodySize: 'medium' }, 1)
    muted.spawn(scene, { ...fixed, tone, bodySize: 'tiny' }, 1, false)
    boosted.spawn(scene, { ...fixed, tone, bodySize: 'giant' }, 1)
    for (const age of [0.1, 0.5, 1.1, 1.8, 4]) {
      const expectedWall: WallSplats = new Map(), mutedWall: WallSplats = new Map(), boostedWall: WallSplats = new Map()
      const expected = reference.sample(scene, 1 + age, 0.5, 0.75, 0.6, 1, 4 / 3, expectedWall, 1)
      if (age === 0.5) {
        expect(expected.length).toBeGreaterThan(0)
        expect(expectedWall.size).toBeGreaterThan(0)
      }
      expect(muted.sample(scene, 1 + age, 0, 0, 0, 0.25, 0.25, mutedWall, 0)).toEqual(expected)
      expect(boosted.sample(scene, 1 + age, 4, 1, 2, 4, 4, boostedWall, 1)).toEqual(expected)
      expect(mutedWall).toEqual(expectedWall)
      expect(boostedWall).toEqual(expectedWall)
    }
    expect(reference.active || muted.active || boosted.active).toBe(false)
  })

  it('scales death gore independently, caps maximum debris and clears an active death when disabled', () => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, death(), 1)
    expect(fx.sample(scene, 1.1, 2).length).toBeGreaterThan(fx.sample(scene, 1.1, 1).length)
    expect(fx.sample(scene, 1.1, 1).length).toBeGreaterThan(fx.sample(scene, 1.1, 0.5).length)
    expect(fx.sample(scene, 1.1, 2).length).toBeLessThanOrEqual(192)
    const maximum = fx.sample(scene, 1.1, 4)
    expect(maximum.length).toBeGreaterThan(fx.sample(scene, 1.1, 2).length)
    expect(maximum.length).toBeLessThanOrEqual(384)
    expect(fx.sample(scene, 1.1, 999)).toEqual(maximum)
    expect(fx.sample(scene, 1.1, 0)).toEqual([])
    expect(fx.active).toBe(false)
  })

  it.each(['flesh', 'bone', 'slime', 'stone', 'ice', 'plant', 'insect', 'water'] as const)('%s death debris spreads around the origin while favoring the hit direction', kind => {
    const scene = room()
    for (const id of [1, 7, 19]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) {
      const length = Math.hypot(dx, dy), direction = { x: dx / length, y: dy / length }
      const fx = new DeathEffects()
      fx.observe(scene, true); fx.spawn(scene, { ...death(kind, id), direction }, 1)
      const launch = fx.sample(scene, 1).filter(p => p.sprite !== 'burst')
      expect(launch.every(p => Math.hypot(p.x, p.y) < 0.1)).toBe(true)
      const particles = fx.sample(scene, 1.25).filter(p => !p.ground)
      const travel = particles.map(p => p.x * direction.x + p.y * direction.y)
      const lateral = particles.map(p => p.y * direction.x - p.x * direction.y)
      expect(travel.reduce((sum, d) => sum + d, 0) / travel.length).toBeGreaterThan(0.12)
      expect(travel.filter(d => d > 0).length / travel.length).toBeGreaterThan(0.6)
      expect(Math.min(...travel)).toBeLessThan(-0.12)
      expect(Math.max(...travel)).toBeGreaterThan(0.3)
      expect(Math.min(...lateral)).toBeLessThan(-0.12)
      expect(Math.max(...lateral)).toBeGreaterThan(0.12)
    }
  })

  it('keeps the directional death spray bounded and visible longer across every material and profile', () => {
    const scene = room()
    for (const kind of ['flesh', 'bone', 'slime', 'stone', 'spirit', 'fire', 'ice', 'plant', 'insect', 'water'] as const) {
      for (const height of [0.35, 0.8, 1.4]) for (let id = 1; id <= 24; id++) {
        const fx = new DeathEffects()
        fx.observe(scene, true); fx.spawn(scene, { ...death(kind, id), height }, 1)
        expect(fx.sample(scene, 1).length).toBeLessThanOrEqual(96)
        for (const age of [0.15, 0.3, 0.6, 0.9, 1.5, 2.4]) {
          const particles = fx.sample(scene, 1 + age)
          if (age === 0.3 || age === 0.9) expect(particles.length).toBeGreaterThan(0)
          expect(particles.every(p => Math.hypot(p.x, p.y) <= 1.8)).toBe(true)
        }
        expect(fx.sample(scene, 3.81)).toEqual([])
        expect(fx.active).toBe(false)
      }
    }
  })

  it('varies count, launch speed and spray shape between consecutive enemies of every material', () => {
    const scene = room()
    for (const kind of ['flesh', 'bone', 'slime', 'stone', 'spirit', 'fire', 'ice', 'plant', 'insect', 'water'] as const) {
      const counts = new Set<number>(), travel = new Set<number>(), shapes = new Set<number>()
      for (let id = 1; id <= 24; id++) {
        const fx = new DeathEffects()
        fx.observe(scene, true); fx.spawn(scene, death(kind, id), 1)
        const launch = fx.sample(scene, 1).filter(p => p.sprite !== 'burst')
        const spray = fx.sample(scene, 1.2).filter(p => !p.ground && p.sprite !== 'burst')
        counts.add(launch.length)
        expect(launch.length).toBeGreaterThan(10)
        expect(launch.length).toBeLessThan(96)
        // Mean displacement measures energy; lateral/forward spread measures shape.
        travel.add(Math.round(spray.reduce((sum, p) => sum + Math.hypot(p.x, p.y), 0) / spray.length * 100))
        const lateral = spray.reduce((sum, p) => sum + p.y * p.y, 0)
        const forward = spray.reduce((sum, p) => sum + p.x * p.x, 0)
        shapes.add(Math.round(lateral / forward * 100))
      }
      expect(counts.size, kind).toBeGreaterThan(4)
      expect(travel.size, kind).toBeGreaterThan(4)
      expect(shapes.size, kind).toBeGreaterThan(8)
    }
  })

  it('keeps each death deterministic across redraws and different frame cadences', () => {
    const scene = room(), continuous = new DeathEffects(), sparse = new DeathEffects()
    for (const fx of [continuous, sparse]) {
      fx.observe(scene, true); fx.spawn(scene, death(), 1)
    }
    for (const t of [1, 1.04, 1.1, 1.3]) continuous.sample(scene, t)
    const particles = continuous.sample(scene, 1.4)
    expect(particles).toEqual(sparse.sample(scene, 1.4))
    expect(continuous.sample(scene, 1.4)).toEqual(particles)
    const landed = continuous.sample(scene, 2.2)
    expect(landed).toEqual(sparse.sample(scene, 2.2))
    expect(landed.filter(p => p.ground).length).toBeGreaterThan(0)
  })

  it('draws the burst and debris on the exact frame the enemy is removed', () => {
    const scene = room(), fx = new DeathEffects(), now = 1.234
    fx.observe(scene, true)
    fx.spawn(scene, death(), now)
    const particles = fx.sample(scene, now)
    expect(particles.some(p => p.sprite === 'splat' && p.alpha === 1)).toBe(true)
    expect(particles.some(p => p.sprite === 'gib' && p.alpha === 1)).toBe(true)
  })

  it('retains a delayed killing blow, then bursts, lands and fades without timers', () => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true)
    fx.spawn(scene, death('bone'), 1.15)
    expect(fx.sample(scene, 1)).toEqual([])
    expect(fx.active).toBe(true)
    const burst = fx.sample(scene, 1.2)
    expect(burst.some(p => p.sprite === 'burst')).toBe(true)
    expect(burst.filter(p => p.sprite === 'shard').length).toBeGreaterThan(15)
    const settled = fx.sample(scene, 2.1)
    expect(settled.length).toBeGreaterThan(0)
    expect(settled.every(p => p.z < 0.08)).toBe(true)
    expect(settled.some(p => p.alpha < 1)).toBe(true)
    expect(fx.sample(scene, 6)).toEqual([])
    expect(fx.active).toBe(false)
  })

  it.each(['level', 'remote', 'still', 'hidden'] as const)('removes effects after %s changes', change => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, death(), 1)
    if (change === 'level') scene.levelKey = 'D:2'
    if (change === 'remote') scene.playerOnLevel = false
    if (change === 'hidden') scene.cells.get(cellKey(0, 0))!.visibility = 'remembered'
    fx.observe(scene, change !== 'still')
    expect(fx.sample(scene, 1.1)).toEqual([])
    expect(fx.active).toBe(false)
  })

  it('bounds simultaneous deaths, deduplicates an actor and clips debris at walls and hidden cells', () => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true)
    expect(fx.spawn(scene, death(), 1)).toBe(true)
    expect(fx.spawn(scene, death(), 1.01)).toBe(false)
    scene.cells.get(cellKey(1, 0))!.occluder = true
    scene.cells.get(cellKey(0, 1))!.visibility = 'remembered'
    for (let i = 2; i < 100; i++) fx.spawn(scene, death('bone', i), 1)
    const particles = fx.sample(scene, 1.2, 4, 0.35, 0.25, 4)
    expect(particles.length).toBeLessThanOrEqual(24 * 384)
    expect(particles.every(p => {
      const c = scene.cells.get(cellKey(Math.round(p.x), Math.round(p.y)))
      return c?.visibility === 'visible' && !c.occluder && p.z >= 0 && p.alpha <= 1
    })).toBe(true)
  })

  it('gives spectral enemies pixel wisps, slimes floor splats and skeletons bone shards', () => {
    const scene = room()
    const sample = (kind: DeathKind, t: number) => {
      const fx = new DeathEffects(); fx.observe(scene, true); fx.spawn(scene, death(kind), 1)
      return fx.sample(scene, 1 + t)
    }
    expect(sample('spirit', 0.5).every(p => p.sprite === 'wisp' && !p.ground && p.z > 0.3)).toBe(true)
    expect(sample('slime', 0.7).every(p => p.sprite === 'splat' && p.ground)).toBe(true)
    const blue = sample('blue-slime', 0.7)
    expect(blue.length).toBeGreaterThan(0)
    expect(blue.every(p => p.sprite === 'splat' && p.ground && p.colour[2] > p.colour[0])).toBe(true)
    expect(sample('bone', 0.7).every(p => p.sprite === 'shard' && !p.ground)).toBe(true)
  })

  it('throws larger flesh gibs, leaves blood below actors and dissolves the residue after a short lifetime', () => {
    const scene = room(), fx = new DeathEffects()
    fx.observe(scene, true); fx.spawn(scene, death(), 1)
    const spray = fx.sample(scene, 1.2)
    expect(spray.length).toBeGreaterThan(20)
    expect(spray.length).toBeLessThanOrEqual(96)
    expect(spray.filter(p => p.sprite === 'gib').length).toBeGreaterThanOrEqual(3)
    expect(spray.some(p => p.sprite === 'drop' && !p.ground && p.z > 0.2)).toBe(true)
    expect(spray.some(p => p.ground && p.sprite === 'splat' && p.size >= 0.16)).toBe(true)
    const remains = fx.sample(scene, 2.5)
    expect(remains.filter(p => p.ground).length).toBeGreaterThan(8)
    expect(remains.every(p => p.z < 0.08)).toBe(true)
    expect(fx.sample(scene, 3.4).some(p => p.ground && p.alpha > 0 && p.alpha < 1)).toBe(true)
    expect(fx.sample(scene, 3.8)).toEqual([])
    expect(fx.active).toBe(false)
  })

  it('uses complete pixel masks and a stable dissolve covering all sixteen texel thresholds', () => {
    for (const rows of Object.values(DEATH_ART)) {
      expect(rows).toHaveLength(DEATH_TEXELS)
      expect(rows.every(row => row.length === DEATH_TEXELS && /^[0-5]+$/.test(row))).toBe(true)
      expect(rows.some(row => row.includes('1') && row.includes('4'))).toBe(true)
    }
    const thresholds = Array.from({ length: 16 }, (_, i) => deathDither(i % 4, Math.floor(i / 4)))
    expect(new Set(thresholds).size).toBe(16)
    expect(Math.min(...thresholds)).toBeGreaterThan(0)
    expect(Math.max(...thresholds)).toBeLessThan(1)
  })
})
