import { BLUE_SLIME_PALETTE, cellKey, liquidDebris, type CreatureSize, type DeathEffect, type DeathKind, type Scene } from '@orbrun/scene'
import { debrisRandom, profileRandom, sampleElementalSpray, sprayVisible } from './elemental-spray.js'
import { DEFAULT_DEATH_PARTICLES, DEATH_SIZE_SCALING, PARTICLE_AMOUNT, particleBudget } from './combat-options.js'
export { debrisRandom } from './elemental-spray.js'
import type { DeathSprite } from './death-art.js'
import { sampleWallSplats, type WallSplats } from './wall-splatter.js'

export interface DeathParticle {
  x: number; y: number; z: number
  size: number; angle: number; stretch: number; alpha: number
  colour: readonly [number, number, number]
  sprite: DeathSprite
  /** Floor stains are drawn underneath creatures and raised terrain. */
  ground: boolean
  /** Minimum stamp size in CSS pixels at the reference tile width. */
  minPixels?: number
}

export const debrisPalettes: Record<DeathKind, readonly (readonly [number, number, number])[]> = {
  flesh: [[139, 19, 31], [173, 30, 40], [98, 14, 26]],
  bone: [[231, 220, 177], [168, 157, 125], [255, 244, 211]],
  slime: [[132, 206, 55], [190, 236, 86], [61, 133, 49]],
  'blue-slime': BLUE_SLIME_PALETTE,
  stone: [[152, 143, 128], [205, 193, 163], [94, 97, 106]],
  spirit: [[133, 239, 232], [182, 166, 255], [222, 255, 246]],
  fire: [[255, 103, 36], [255, 205, 88], [151, 69, 48]],
  ice: [[139, 213, 246], [221, 251, 255], [77, 143, 197]],
  plant: [[112, 151, 55], [172, 192, 78], [107, 75, 41]],
  insect: [[115, 121, 47], [159, 142, 57], [80, 85, 32]],
  water: [[89, 164, 227], [175, 233, 255], [66, 119, 171]],
}
const durations: Record<DeathKind, number> = { flesh: 2.7, bone: 2.2, slime: 2.8, 'blue-slime': 2.8, stone: 2.2, spirit: 1.2, fire: 1.2, ice: 1.8, plant: 2.2, insect: 2.6, water: 1.65 }
const bodyDensity: Record<CreatureSize, number> = { tiny: 0.42, little: 0.58, small: 0.75, medium: 1, large: 1.85, giant: 2.8 }
const DEATH_SPLAT_FADE = 0.45
interface Burst extends DeathEffect { born: number; seed: number; fixed: boolean }

function fixedDebris({ kind, tone }: DeathEffect): boolean {
  return kind === 'fire' || kind === 'spirit' || tone === 'fire' || tone === 'electric'
}

/** Bounded, deterministic gore history for the 2.5D dungeon view. */
export class DungeonDeaths {
  private bursts: Burst[] = []
  private level: string | undefined
  private onLevel = false
  private sequence = 0
  get active() { return this.bursts.length > 0 }

  observe(scene: Scene, animate: boolean) {
    if (!animate || !scene.playerOnLevel || !this.onLevel || scene.levelKey !== this.level) this.clear()
    this.level = scene.levelKey
    this.onLevel = scene.playerOnLevel
  }

  spawn(scene: Scene, effect: DeathEffect, now: number, standardEnabled = true) {
    const cell = scene.cells.get(cellKey(effect.x, effect.y))
    if (!scene.playerOnLevel || cell?.visibility !== 'visible' || cell.occluder || this.bursts.some(b => b.actorId === effect.actorId)) return false
    const sequence = this.sequence++, fixed = fixedDebris(effect)
    if (!fixed && !standardEnabled) return false
    let seed = 0
    for (const c of effect.actorId) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0
    this.bursts.push({ ...effect, direction: { ...effect.direction }, born: now, seed: seed ^ Math.imul(sequence, 0x9e3779b9), fixed })
    this.bursts = this.bursts.slice(-24)
    return true
  }

  sample(scene: Scene, now: number, amount = 1, sprayOutward = 0.35, burstVariation = 0.25, sprayReach = 1, lifetimeScale = 1,
    wallSplats?: WallSplats, sizeScaling: number = DEATH_SIZE_SCALING.default): DeathParticle[] {
    amount = Number.isFinite(amount) ? Math.max(PARTICLE_AMOUNT.min, Math.min(PARTICLE_AMOUNT.max, amount)) : 1
    sprayOutward = Number.isFinite(sprayOutward) ? Math.max(0, Math.min(1, sprayOutward)) : 0.35
    this.bursts = this.bursts.filter(b => (b.fixed || amount > 0)
      && now - b.born < durations[b.kind] * (b.fixed ? DEFAULT_DEATH_PARTICLES.duration : lifetimeScale)
      && scene.cells.get(cellKey(b.x, b.y))?.visibility === 'visible')
    const particles: DeathParticle[] = []
    for (const b of this.bursts) {
      const t = now - b.born, duration = durations[b.kind]
      if (t < 0) continue
      const gore = b.fixed ? DEFAULT_DEATH_PARTICLES.gore : amount
      const outward = b.fixed ? DEFAULT_DEATH_PARTICLES.outward : sprayOutward
      const variation = b.fixed ? DEFAULT_DEATH_PARTICLES.variation : burstVariation
      const durationScale = b.fixed ? DEFAULT_DEATH_PARTICLES.duration : lifetimeScale
      const sizeMultiplier = b.fixed ? 1 : 1 + (bodyDensity[b.bodySize ?? 'medium'] - 1) * sizeScaling
      const densityAmount = gore * sizeMultiplier
      const sprayScale = Math.max(1, sizeMultiplier)
      const reach = b.fixed ? DEFAULT_DEATH_PARTICLES.reach : sprayReach * sprayScale
      // Larger stamps keep the burst readable even when surrounding terrain clips the spray.
      const stampScale = 1 + (sprayScale - 1) * 0.65
      const debrisBudget = particleBudget(150, gore), totalBudget = particleBudget(192, gore)
      // Use the scaled age for fading while the debris keeps its original motion clock.
      const fadeAge = t / durationScale
      const palette = debrisPalettes[b.kind], airy = b.kind === 'spirit' || b.kind === 'fire'
      const fadeDuration = airy ? 0.3 : DEATH_SPLAT_FADE
      if (wallSplats) sampleWallSplats(scene, wallSplats, { origin: b, direction: b.direction, palette, tone: b.tone ?? 'physical',
        seed: b.seed, age: t, duration: duration * durationScale, fadeDuration: fadeDuration * durationScale,
        gore, outward, reach, strength: 1, death: true })
      const gory = b.kind === 'flesh' || b.kind === 'insect'
      const liquid = liquidDebris(b.kind)
      const leafy = b.kind === 'plant'
      // Sample the same profile every frame: variation belongs to the death,
      // not the render clock. Keep material-specific art and motion intact.
      const start = particles.length
      const random = debrisRandom(b.seed), profile = profileRandom(random, variation)
      const density = (0.75 + profile() * 0.55) * 1.12 * densityAmount, energy = (0.75 + profile() * 0.6) * 0.95
      const liftScale = (0.85 + profile() * 0.25) * 0.85, sizeScale = (0.85 + profile() * 0.3) * (0.95 + gore * 0.1) * stampScale
      const distribution = Math.floor(profile() * 3) // Broad, narrow, or split forward fans.
      const heading = (b.direction.x || b.direction.y ? Math.atan2(b.direction.y, b.direction.x) : profile() * Math.PI * 2)
        + (profile() - 0.5) * 0.6
      const spread = 0.9 + profile() * 1.4, width = 0.8 + profile() * 0.5
      const push = (0.65 + profile() * 0.7) * 0.9, originSpread = (0.03 + profile() * 0.1) * 0.65
      const poolCount = Math.ceil((3 + Math.floor(profile() * 4)) * densityAmount), poolScale = (0.8 + profile() * 0.4) * (0.8 + gore * 0.15)
      // A ragged, coloured impact silhouette replaces the smooth shock ring.
      if (fadeAge < 0.12) particles.push({ x: b.x, y: b.y, z: b.height * 0.4, size: (0.24 + Math.floor(fadeAge * 35) * 0.045) * sizeScale,
        angle: Math.round(heading / (Math.PI / 2)) * Math.PI / 2, stretch: width,
        alpha: 1 - fadeAge / 0.12, colour: palette[1], sprite: gory || liquid ? 'splat' : 'burst', ground: false })
      const chunks = Math.round((gory ? 9 : b.kind === 'bone' ? 10 : 7) * density)
      const count = Math.min(debrisBudget, chunks + Math.round(((gory ? 38 : 24) + b.height * 8) * density))
      const splashCount = Math.round(count * outward), splashPhase = random() * Math.PI * 2
      let splashIndex = 0
      for (let i = 0; i < count; i++) {
        const large = i < chunks
        // Interleave chunks and flecks around the body in jittered sectors.
        // The rest retain the killing blow's forward fan and directional push.
        const splash = Math.floor((i + 1) * splashCount / count) > Math.floor(i * splashCount / count)
        const angle = splash ? splashPhase + (splashIndex++ + (random() - 0.5) * 0.4) * Math.PI * 2 / splashCount
          : heading + (random() - 0.5) * spread * (distribution === 0 ? 1.2 : 1)
            + (distribution === 2 ? i % 2 ? 0.35 : -0.35 : 0)
        const speed = (large ? 1.2 + random() * 1.6 : 1.6 + random() * 2.5) * energy * (leafy || airy ? 0.65 : 1)
        const weight = b.kind === 'stone' ? 1.35 : leafy ? 0.7 : 1
        const lift = (0.65 + random() * 1.65) * liftScale / weight, z0 = b.height * (0.18 + random() * 0.38)
        const size = (large ? 0.065 + random() * 0.048 : 0.018 + random() * 0.027) * Math.sqrt(b.height) * sizeScale
        const spin = (random() - 0.5) * 14, fade = 0.8 + random() * 0.2
        const originAngle = random() * Math.PI * 2, originRadius = Math.sqrt(random()) * originSpread
        // A brisk launch with enough travel and residue to read the hit direction.
        const elapsed = Math.floor(t * 1.4 * 60) / 60
        const drag = large ? 3.2 : 3.8, drift = (1 - Math.exp(-elapsed * drag)) / drag
        const swirl = airy ? elapsed * 1.6 : 0
        const along = Math.cos(angle + swirl - heading) * speed, across = Math.sin(angle + swirl - heading) * speed * (splash ? 1 : width)
        const directionalPush = splash ? 0 : (gory ? 1.3 : 0.8) * push
        const vx = (Math.cos(heading) * along - Math.sin(heading) * across + b.direction.x * directionalPush) * reach
        const vy = (Math.sin(heading) * along + Math.cos(heading) * across + b.direction.y * directionalPush) * reach
        const x = b.x + Math.round((Math.cos(originAngle) * originRadius + vx * drift) * 64) / 64
        const y = b.y + Math.round((Math.sin(originAngle) * originRadius + vy * drift) * 64) / 64
        const gravity = 4 * weight
        const hit = (lift + Math.sqrt(lift * lift + 4 * gravity * z0)) / (2 * gravity)
        const grounded = !airy && elapsed >= hit
        const leavesStain = liquid || gory && !large
        const stain = grounded && leavesStain
        const z = airy ? z0 + elapsed * (b.kind === 'spirit' ? 0.42 : 0.3) + Math.sin(angle + elapsed * 4) * 0.04
          : grounded ? 0.018 + (stain ? 0 : Math.max(0, Math.sin((elapsed - hit) * 15)) * 0.07 * Math.exp(-(elapsed - hit) * 8))
          : z0 + lift * elapsed - gravity * elapsed * elapsed
        if (!sprayVisible(scene, b, x, y)) continue
        // A droplet keeps the same fade schedule when it becomes a stain.
        const lifetime = airy || large || leavesStain ? duration * fade : Math.min(duration * fade, 1.15)
        const alpha = Math.max(0, Math.min(1, (lifetime - fadeAge) / fadeDuration))
        if (!alpha) continue
        const colour = palette[i % palette.length]
        const sprite: DeathSprite = stain ? 'splat' : airy ? 'wisp' : gory && !large || liquid ? 'drop'
          : b.kind === 'bone' || b.kind === 'ice' ? 'shard' : b.kind === 'flesh' ? 'gib' : 'chip'
        const particle: DeathParticle = { x, y, z: Math.max(0.012, Math.round(z * 64) / 64),
          size: size * (stain ? 2.5 : airy ? Math.max(0.25, 1 - fadeAge / duration) : 1),
          angle: Math.round((angle + spin * Math.min(elapsed, hit)) / (Math.PI / 2)) * Math.PI / 2,
          stretch: stain ? 1.4 : b.kind === 'bone' && large ? 1.4 : leafy ? 1.5 : 1,
          alpha, colour, sprite, ground: stain }
        particles.push(particle)
        // Short, stepped blood trails make the initial spray read at tile scale.
        if (gory && !large && i % 6 === 0 && t > 0.035 && fadeAge < 0.26) {
          const trailX = x - Math.round(vx * 0.045 * Math.exp(-elapsed * drag) * 64) / 64
          const trailY = y - Math.round(vy * 0.045 * Math.exp(-elapsed * drag) * 64) / 64
          if (sprayVisible(scene, b, trailX, trailY)) particles.push({ ...particle,
            x: trailX, y: trailY, size: size * 0.75, alpha: alpha * 0.7 })
        }
      }
      const poolStart = particles.length
      // Pools are irregular stamps, with separate flecks; no circular decals.
      if ((gory || liquid) && t > 0.04) for (let i = 0; i < poolCount; i++) {
        const a = random() * Math.PI * 2, reach = (i === 0 ? 0 : 0.15 + random() * 0.48) * poolScale
        const size = (i === 0 ? 0.3 + Math.min(3, Math.floor(t * 12)) * 0.035 : 0.09 + random() * 0.13) * poolScale * stampScale
        const angle = Math.floor(random() * 4) * Math.PI / 2
        const x = b.x + Math.cos(a) * reach + b.direction.x * reach * 0.6
        const y = b.y + Math.sin(a) * reach + b.direction.y * reach * 0.6
        if (!sprayVisible(scene, b, x, y)) continue
        const colour = palette[i % palette.length].map(c => Math.round(c * (liquid ? 0.75 : 0.62))) as [number, number, number]
        particles.push({ x, y, z: 0.012, size,
          angle, stretch: i === 0 ? 1.25 : 1,
          alpha: Math.max(0, Math.min(1, (duration - fadeAge) / DEATH_SPLAT_FADE)), colour, sprite: 'splat', ground: true })
      }
      const elemental = sampleElementalSpray(scene, b, b.direction, b.height, b.tone ?? 'physical', b.intensity,
        b.seed, t, true, densityAmount, outward, variation, reach, durationScale)
      // Keep floor splatter and the elemental signature at maximum gore.
      const excess = Math.max(0, particles.length - start + elemental.length - totalBudget)
      if (excess) particles.splice(Math.max(start, poolStart - excess), excess)
      particles.push(...elemental)
    }
    return particles
  }

  clearStandard() { this.bursts = this.bursts.filter(b => b.fixed) }

  clear() { this.bursts = []; this.level = undefined; this.onLevel = false }
}
