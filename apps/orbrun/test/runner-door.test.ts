import { describe, it, expect, vi } from 'vitest'
import { emptyScene } from '@orbrun/scene'
import { cm, initialState, MouseMode } from '@orbrun/webtiles'
import { Runner, type RunnerHooks } from '../src/runner'
import type { Session, SessionEvent } from '../src/session'
import type { DoorInteraction } from '../src/context'

/**
 * A: close the open door ahead. Crawl (movement.cc close_door_action) closes a
 * lone adjacent door on `C` alone when easy_door is on (the default), and
 * prompts "Which direction?" in MOUSE_MODE_TARGET_DIR otherwise
 * (target-compass.cc prompt_compass_direction). The rc is not published to
 * the client, so the direction goes out only when that mode arrives.
 */
function harness(action: DoorInteraction['action'] = 'close') {
  const sent: { msg: string; text?: string }[] = []
  const listeners: ((e: SessionEvent) => void)[] = []
  const state = initialState()
  state.phase = 'playing'
  state.inputMode = MouseMode.COMMAND
  const session = {
    watching: false,
    scene: emptyScene(),
    state,
    send: (m: { msg: string; text?: string }) => sent.push(m),
    on: (fn: (e: SessionEvent) => void) => (listeners.push(fn), () => listeners.splice(listeners.indexOf(fn), 1)),
  } as unknown as Session
  const ctx = { mode: 'command', under: { kind: 'none' }, doors: [{ dir: 2, action }], hostilesInView: 0 }
  const hooks = { context: () => ctx, now: () => 1000 } as unknown as RunnerHooks
  const r = new Runner(session, hooks)
  const emit = (e: SessionEvent) => listeners.slice().forEach((fn) => fn(e))
  const mode = (m: number) => {
    state.inputMode = m
    emit({ type: 'state', msg: { msg: 'input_mode', mode: m } })
  }
  return { r, sent, state, emit, mode, keys: () => sent.map((m) => m.text) }
}

describe('contextual door command', () => {
  it.each([['open', 'O'], ['close', 'C']] as const)('waits for the compass prompt to %s the selected door', (action, key) => {
    const h = harness(action)
    h.r.contextual()
    h.r.contextual() // A second tap during the same command cannot queue another.
    h.mode(MouseMode.NORMAL)
    h.emit({ type: 'scene', scene: emptyScene() })
    expect(h.keys()).toEqual([key])
    h.mode(MouseMode.TARGET_DIR)
    h.mode(MouseMode.COMMAND)
    expect(h.keys()).toEqual([key, 'l'])
  })

  it('with easy_door the door closes on C alone: the map moves on and no direction is sent', () => {
    const h = harness()
    h.r.contextual()
    expect(h.keys()).toEqual(['C'])
    h.emit({ type: 'state', msg: { msg: 'msgs' } })
    h.emit({ type: 'scene', scene: emptyScene() })
    h.mode(MouseMode.COMMAND)
    // a later prompt is some other command's, not ours
    h.mode(MouseMode.TARGET_DIR)
    expect(h.keys()).toEqual(['C'])
  })

  it('drops the reply when the player sends another key', () => {
    const h = harness()
    h.r.contextual()
    h.r.send(cm.input('x'))
    h.mode(MouseMode.TARGET_DIR)
    expect(h.keys()).toEqual(['C', 'x'])
  })

  it('gives up quietly when nothing comes back', () => {
    vi.useFakeTimers()
    const h = harness()
    h.r.contextual()
    vi.advanceTimersByTime(2000)
    h.mode(MouseMode.TARGET_DIR)
    expect(h.keys()).toEqual(['C'])
    vi.useRealTimers()
  })
})
