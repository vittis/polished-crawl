import { describe, it, expect } from 'vitest'
import { initialState, reduce, MouseMode, type GameState } from '@orbrun/webtiles'
import { cellKey, emptyScene, type Feature, type Scene } from '@orbrun/scene'
import { deriveContext } from '../src/context'
import { contextualLabel, NO_ACTION } from '../src/bindings'

/** A door just walked through is behind the player, so A must find open doors beside, not only ahead. */

function cell(scene: Scene, x: number, y: number, feature?: Feature) {
  scene.cells.set(cellKey(x, y), { x, y, kind: 'floor', visibility: 'visible', occluder: false, floorTile: 1, feature, label: feature ? 'open door' : 'floor' } as never)
}

const OPEN: Feature = { type: 'door', state: 'open' } as Feature

/** the player at (4, 4) facing north, in a 5x5 room */
function room(doors: [number, number][], under?: Feature): Scene {
  const scene = emptyScene()
  scene.player = { x: 4, y: 4 }
  scene.playerOnLevel = true
  for (let x = 2; x <= 6; x++) for (let y = 2; y <= 6; y++) cell(scene, x, y)
  for (const [x, y] of doors) cell(scene, x, y, OPEN)
  if (under) cell(scene, 4, 4, under)
  return scene
}

function playing(): GameState {
  const st = initialState()
  st.phase = 'playing' as GameState['phase']
  st.inputMode = MouseMode.COMMAND
  reduce(st, { msg: 'player', pos: { x: 4, y: 4 }, turn: 100 })
  return st
}

describe('an open door beside the player', () => {
  it('is offered for closing after what is underfoot and the door ahead', () => {
    const behind = deriveContext(playing(), room([[4, 5]]), 0, 'micro')
    expect(behind.ahead.kind).toBe('none')
    expect(behind.openDoorsBeside).toEqual([4])
    expect(contextualLabel(behind)).toBe('Close door')
    expect(deriveContext(playing(), room([[5, 4], [3, 3]]), 0, 'micro').openDoorsBeside).toEqual([2, 7])
    // stairs underfoot still come first
    expect(contextualLabel(deriveContext(playing(), room([[4, 5]], { type: 'stairs', dir: 'down' } as Feature), 0, 'micro'))).toBe('Descend')
  })

  it('is not one two cells away or underfoot', () => {
    const ctx = deriveContext(playing(), room([[4, 6]], OPEN), 0, 'micro')
    expect(ctx.openDoorsBeside).toBeUndefined()
    expect(contextualLabel(ctx)).toBe(NO_ACTION)
  })
})
