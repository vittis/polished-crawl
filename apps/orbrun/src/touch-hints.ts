import { formattedStringToText } from '@orbrun/webtiles'
import type { Context } from './context'
import type { HintMode } from './gamepad-hints'

const STORAGE_KEY = 'orbrun.touch-learning.v1'
const RESPONSE_WINDOW = 1500
const LESSONS = ['map', 'mutations'] as const
export type TouchLesson = typeof LESSONS[number]

/** Remember a touch lesson when the server confirms that the gesture opened its screen. */
export class TouchHints {
  private learned = new Set<TouchLesson>()
  private pending: { lesson: TouchLesson; at: number } | null = null

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
      if (Array.isArray(saved)) for (const lesson of LESSONS) {
        if (saved.includes(lesson)) this.learned.add(lesson)
      }
    } catch { /* unavailable or old/corrupt storage: teach normally */ }
  }

  reset() {
    this.learned.clear()
    this.pending = null
    this.save()
  }

  private save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.learned])) } catch { /* session-only learning still works */ }
  }

  get waiting(): boolean { return this.pending !== null }

  attempt(lesson: TouchLesson, now: number) {
    this.pending = this.learned.has(lesson) ? null : { lesson, at: now }
  }

  observe(mode: Context['mode'], now: number, menuTitle = '') {
    if (!this.pending) return
    const { lesson, at } = this.pending
    if (now - at > RESPONSE_WINDOW) { this.pending = null; return }
    const confirmed = lesson === 'map' ? mode === 'levelmap' :
      mode === 'menu' && formattedStringToText(menuTitle).startsWith('Innate Abilities')
    if (!confirmed) return
    this.learned.add(lesson)
    this.pending = null
    this.save()
  }

  shown(lesson: TouchLesson, ctx: Context, mode: HintMode, overlayOpen: boolean): boolean {
    return !this.learned.has(lesson) && mode === 'adaptive' && ctx.mode === 'command' && !overlayOpen && ctx.hostilesInView === 0
  }
}

let shared: TouchHints | undefined
export function touchHints(): TouchHints { return shared ??= new TouchHints() }
