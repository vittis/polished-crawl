import { MINIMAP_ALIGNMENTS, MINIMAP_SIZES, type MinimapAlignment, type MinimapSize } from './minimap'
import { DUNGEON_ZOOM, DUNGEON_TILT } from '@orbrun/render-2.5d/projection'
import { BUMP_STRENGTH, BURST_VARIATION, DEFAULT_DEATH_PARTICLES, DEATH_SIZE_SCALING, LIGHT_INTENSITY, PARTICLE_AMOUNT, PARTICLE_SCALE, VISIBILITY_FADE_DURATION } from '@orbrun/render-2.5d'
import { BUMP_SPEED, DEFAULT_MINIBAR_APPEARANCE, bumpTiming, type MinibarPosition, type MinibarStyle } from '@orbrun/scene'
import { LAYOUT_PRESETS, type LayoutPreset } from './grid/layout'
import type { HintMode } from './gamepad-hints'

export const TOUCH_PANEL_LAYOUTS = ['stacked', 'split', 'split-left', 'rows-top', 'rows-bottom'] as const
export type TouchPanelLayout = typeof TOUCH_PANEL_LAYOUTS[number]
export const TOUCH_PANEL_WIDTH = { min: 25, max: 100, step: 1 }
export const TOUCH_PANEL_COLUMN_WIDTH = { min: 50, max: 100, step: 1 }
export const TOUCH_CHARACTER_PANEL_ROWS = { min: 0, max: 16, step: 1 }
export const TOUCH_PANELS = ['messages', 'spells', 'character'] as const
export type TouchPanel = typeof TOUCH_PANELS[number]

export const VISIBILITY_MODES = ['Auto', 'Show', 'Hide'] as const
export const SHORTCUT_DRAWER_DIRECTIONS = ['Down', 'Up', 'Left', 'Right'] as const
export const SHORTCUT_DRAWER_VISIBLE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8] as const
export const SHORTCUT_SIZE_PERCENT = { min: 50, max: 200, step: 5 }
export const SHORTCUT_SPACING = { min: 0, max: 24, step: 1 }
export const SHORTCUT_BACKGROUND_OPACITY = { min: 0, max: 100, step: 1 }
export const SHORTCUT_CONTENT_OPACITY = { min: 20, max: 100, step: 1 }
export const CHARACTER_PANEL_SCALE = { min: 0.6, max: 1.5 }
export const MESSAGE_LOG_SCALE = { min: 0.6, max: 1.5 }
export const MESSAGE_HISTORY_TEXT_SCALE = { min: 0.6, max: 2 }
export const TEXT_SIZES = ['standard', 'medium', 'large'] as const
export const TEXT_SIZE_SCALE = { standard: 1, medium: 1.08, large: 1.15 } as const
export const LOW_HEALTH_VIGNETTE_INTENSITY = { min: 0, max: 1.5, default: 1 }
export const LOW_HEALTH_VIGNETTE_DURATION = { min: 1, max: 10, default: 5.6 }
export type ShortcutDrawerDirection = typeof SHORTCUT_DRAWER_DIRECTIONS[number]

export interface Settings {
  audioEnabled: boolean
  masterVolume: number
  effectsVolume: number
  singleSoundChannel: boolean
  depthShowFps: boolean
  depthPerspective: boolean
  depthTilt: number
  depthZoom: number
  pinchToZoom: boolean
  depthCorridorCutaway: boolean
  depthLighting: boolean
  depthLightIntensity: number
  depthLightAnimation: boolean
  offlineLowMemory: boolean
  depthLosFade: boolean
  /** Seconds per terrain visibility transition. */
  depthLosFadeDuration: number
  depthIdleIntensity: number
  depthFoliageSway: number
  liquidMotion: number
  depthMovement: boolean
  /** Seconds per confirmed move in Dungeon. */
  depthMovementDuration: number
  depthMovementEasing: 'ease-out' | 'smooth' | 'linear'
  depthMovementHopHeight: number
  depthMovementSquash: number
  depthMovementSway: number
  minibarStyle: MinibarStyle
  minibarPosition: MinibarPosition
  showMoreCue: boolean
  showLevelUpAnimation: boolean
  lowHealthVignetteIntensity: number
  /** Total duration of the low-health vignette in seconds. */
  lowHealthVignetteDuration: number
  meleeBumpStrength: number
  meleeBumpSpeed: number
  meleeBumpSnap: number
  hitGore: number
  deathGore: number
  deathSizeScaling: number
  hitSprayOutward: number
  hitSprayReach: number
  deathSprayOutward: number
  deathSprayReach: number
  deathEffectDuration: number
  combatVfxVariation: number
  uiScale: number
  textSize: typeof TEXT_SIZES[number]
  layoutPreset: LayoutPreset
  keyboardHints: typeof VISIBILITY_MODES[number]
  menuFooters: typeof VISIBILITY_MODES[number]
  swapTouchControls: boolean
  hideEditTouchLayout: boolean
  touchPanelLayout: TouchPanelLayout
  touchPanelAreaWidth: number
  touchPanelOrder: readonly TouchPanel[]
  touchCharacterPanelWidth: number
  touchCharacterPanelRows: number
  touchMessageLogWidth: number
  compactCharacterPanel: boolean
  shortcutDrawerDirection: ShortcutDrawerDirection
  shortcutDrawerVisibleCount: number
  shortcutDrawerShowAdd: boolean
  shortcutDrawerHideToggle: boolean
  shortcutDrawerToggleSize: number
  shortcutDrawerSize: number
  shortcutDrawerSpacing: number
  shortcutDrawerBackgroundOpacity: number
  shortcutDrawerContentOpacity: number
  showActionPanel: boolean
  characterPanelScale: number
  messageLogScale: number
  pinchPanelText: boolean
  messageHistoryTextScale: number
  touchMovementWidth: number
  touchActionsWidth: number
  /** Zero follows the viewport. Positive values are explicit height multipliers. */
  touchControlHeight: number
  showCharacterPortrait: boolean
  showNearbyMonsters: boolean
  confirmStairs: boolean
  showMinimap: boolean
  minimapBackgroundOpacity: number
  minimapAlignment: MinimapAlignment
  minimapOutline: boolean
  minimapSize: MinimapSize
  messageLines: number
  hints: HintMode
  swipeToMove: boolean
  tapToMove: boolean
  tapCharacterPanel: boolean
  tapMessageLog: boolean
}

const HINT_MODES: readonly string[] = ['adaptive', 'contextual', 'off']

/**
 * What a saved settings object says about hints, in the one field or in the
 * two it used to be split into: `gamepadHints` (adaptive/contextual/off) and
 * `keyHints` (a boolean), merged 2026-09-09. An old pad mode carries over; a
 * keyboard opt-out alone was the older global opt-out and still means off.
 */
function hintsFrom(saved: Record<string, unknown>): HintMode {
  for (const v of [saved.hints, saved.gamepadHints]) if (typeof v === 'string' && HINT_MODES.includes(v)) return v as HintMode
  if (saved.keyHints === false) return 'off'
  return 'adaptive'
}

const SETTINGS_KEY = 'orbrun.settings'
export const defaultSettings: Settings = {
  audioEnabled: false,
  masterVolume: 0.7,
  effectsVolume: 1,
  singleSoundChannel: true,
  depthShowFps: false,
  depthPerspective: true,
  depthTilt: 35,
  depthZoom: 1,
  pinchToZoom: true,
  depthCorridorCutaway: true,
  depthLighting: false,
  depthLightIntensity: LIGHT_INTENSITY.default,
  depthLightAnimation: true,
  offlineLowMemory: false,
  depthLosFade: false,
  depthLosFadeDuration: VISIBILITY_FADE_DURATION.default,
  depthIdleIntensity: 1,
  depthFoliageSway: 1,
  liquidMotion: 1,
  depthMovement: true,
  depthMovementDuration: 0.14,
  depthMovementEasing: 'ease-out',
  depthMovementHopHeight: 0.4,
  depthMovementSquash: 0.6,
  depthMovementSway: 1,
  ...DEFAULT_MINIBAR_APPEARANCE,
  showMoreCue: true,
  showLevelUpAnimation: true,
  lowHealthVignetteIntensity: LOW_HEALTH_VIGNETTE_INTENSITY.default,
  lowHealthVignetteDuration: LOW_HEALTH_VIGNETTE_DURATION.default,
  meleeBumpStrength: 1.75,
  meleeBumpSpeed: bumpTiming().duration / 0.21,
  meleeBumpSnap: 0.7,
  hitGore: 1,
  deathGore: DEFAULT_DEATH_PARTICLES.gore,
  deathSizeScaling: DEATH_SIZE_SCALING.default,
  hitSprayOutward: 1,
  hitSprayReach: 1,
  deathSprayOutward: DEFAULT_DEATH_PARTICLES.outward,
  deathSprayReach: DEFAULT_DEATH_PARTICLES.reach,
  deathEffectDuration: DEFAULT_DEATH_PARTICLES.duration,
  combatVfxVariation: DEFAULT_DEATH_PARTICLES.variation,
  uiScale: 1,
  textSize: 'standard',
  layoutPreset: 'Auto',
  keyboardHints: 'Auto',
  menuFooters: 'Show',
  swapTouchControls: false,
  hideEditTouchLayout: false,
  touchPanelLayout: 'stacked',
  touchPanelAreaWidth: 100,
  touchPanelOrder: TOUCH_PANELS,
  touchCharacterPanelWidth: 100,
  touchCharacterPanelRows: 0,
  touchMessageLogWidth: 100,
  compactCharacterPanel: false,
  shortcutDrawerDirection: 'Down',
  shortcutDrawerVisibleCount: 3,
  shortcutDrawerShowAdd: true,
  shortcutDrawerHideToggle: false,
  shortcutDrawerToggleSize: 100,
  shortcutDrawerSize: 100,
  shortcutDrawerSpacing: 4,
  shortcutDrawerBackgroundOpacity: 80,
  shortcutDrawerContentOpacity: 100,
  showActionPanel: true,
  characterPanelScale: 1,
  messageLogScale: 1,
  pinchPanelText: true,
  messageHistoryTextScale: 1,
  touchMovementWidth: 0,
  touchActionsWidth: 0,
  touchControlHeight: 0,
  showCharacterPortrait: false,
  showNearbyMonsters: true,
  confirmStairs: false,
  showMinimap: true,
  minimapBackgroundOpacity: 0,
  minimapAlignment: 'Center',
  minimapOutline: false,
  minimapSize: 'Medium',
  messageLines: 0,
  hints: 'adaptive',
  swipeToMove: false,
  tapToMove: true,
  tapCharacterPanel: true,
  tapMessageLog: true,
}

/**
 * Supported preference domains match the settings UI, without snapping custom
 * values to its stops. Count and millisecond preferences use whole units.
 * Zero remains Auto for map/message sizes; -1 remains Instant for explore.
 * These bounds intentionally normalize unsupported values from older storage.
 */
type NumericSetting = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]
const numericDomains: Record<NumericSetting, { min: number; max: number; integer?: boolean; auto?: boolean }> = {
  masterVolume: { min: 0, max: 1 },
  effectsVolume: { min: 0, max: 1 },
  depthTilt: DUNGEON_TILT,
  depthZoom: DUNGEON_ZOOM,
  depthLightIntensity: LIGHT_INTENSITY,
  depthLosFadeDuration: VISIBILITY_FADE_DURATION,
  depthMovementDuration: { min: 0.04, max: 0.25 },
  depthMovementHopHeight: { min: 0, max: 2 },
  depthMovementSquash: { min: 0, max: 2 },
  depthIdleIntensity: { min: 0, max: 2 },
  depthFoliageSway: { min: 0, max: 2 },
  liquidMotion: { min: 0, max: 2 },
  depthMovementSway: { min: 0, max: 2 },
  lowHealthVignetteIntensity: LOW_HEALTH_VIGNETTE_INTENSITY,
  lowHealthVignetteDuration: LOW_HEALTH_VIGNETTE_DURATION,
  meleeBumpStrength: BUMP_STRENGTH,
  meleeBumpSpeed: BUMP_SPEED,
  meleeBumpSnap: { min: 0, max: 1 },
  hitGore: PARTICLE_AMOUNT,
  deathGore: PARTICLE_AMOUNT,
  deathSizeScaling: DEATH_SIZE_SCALING,
  hitSprayOutward: { min: 0, max: 1 },
  hitSprayReach: PARTICLE_SCALE,
  deathSprayOutward: { min: 0, max: 1 },
  deathSprayReach: PARTICLE_SCALE,
  deathEffectDuration: PARTICLE_SCALE,
  combatVfxVariation: BURST_VARIATION,
  uiScale: { min: 0.85, max: 1.5 },
  minimapBackgroundOpacity: { min: 0, max: 1 },
  characterPanelScale: CHARACTER_PANEL_SCALE,
  messageLogScale: MESSAGE_LOG_SCALE,
  messageHistoryTextScale: MESSAGE_HISTORY_TEXT_SCALE,
  touchMovementWidth: { min: 1, max: 100, integer: true, auto: true },
  touchActionsWidth: { min: 1, max: 100, integer: true, auto: true },
  touchControlHeight: { min: 1, max: 2, auto: true },
  touchPanelAreaWidth: { ...TOUCH_PANEL_WIDTH, integer: true },
  touchCharacterPanelWidth: { ...TOUCH_PANEL_COLUMN_WIDTH, integer: true },
  touchCharacterPanelRows: { ...TOUCH_CHARACTER_PANEL_ROWS, integer: true },
  touchMessageLogWidth: { ...TOUCH_PANEL_COLUMN_WIDTH, integer: true },
  shortcutDrawerVisibleCount: { min: SHORTCUT_DRAWER_VISIBLE_COUNTS[0], max: SHORTCUT_DRAWER_VISIBLE_COUNTS.at(-1)!, integer: true },
  shortcutDrawerToggleSize: { ...SHORTCUT_SIZE_PERCENT, integer: true },
  shortcutDrawerSize: { ...SHORTCUT_SIZE_PERCENT, integer: true },
  shortcutDrawerSpacing: { ...SHORTCUT_SPACING, integer: true },
  shortcutDrawerBackgroundOpacity: { ...SHORTCUT_BACKGROUND_OPACITY, integer: true },
  shortcutDrawerContentOpacity: { ...SHORTCUT_CONTENT_OPACITY, integer: true },
  messageLines: { min: 2, max: 20, integer: true, auto: true },
}

function normalizeSettings(value: unknown): Settings {
  const saved = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  const s = { ...defaultSettings }
  for (const key of Object.keys(defaultSettings) as (keyof Settings)[]) {
    const value = saved[key]
    const fallback = defaultSettings[key]
    if (typeof value === typeof fallback && (typeof value !== 'number' || Number.isFinite(value))) {
      (s as unknown as Record<string, unknown>)[key] = value
    }
  }
  if (!MINIMAP_SIZES.includes(s.minimapSize)) s.minimapSize = defaultSettings.minimapSize
  if (!LAYOUT_PRESETS.includes(s.layoutPreset)) s.layoutPreset = defaultSettings.layoutPreset
  if (!TEXT_SIZES.includes(s.textSize)) s.textSize = defaultSettings.textSize
  if (!TOUCH_PANEL_LAYOUTS.includes(s.touchPanelLayout)) s.touchPanelLayout = defaultSettings.touchPanelLayout
  if (saved.touchPanelLayout === undefined && saved.splitTouchPanels === true) s.touchPanelLayout = 'split'
  if (saved.touchPanelLayout === 'half' && saved.touchPanelAreaWidth === undefined) {
    const width = saved.touchPanelWidth
    s.touchPanelAreaWidth = typeof width === 'number' && Number.isFinite(width) ? width : 50
  }
  const order = s.touchPanelOrder
  if (!Array.isArray(order) || order.length !== TOUCH_PANELS.length || !TOUCH_PANELS.every(panel => order.includes(panel)) ||
      TOUCH_PANELS.every((panel, i) => order[i] === panel)) s.touchPanelOrder = TOUCH_PANELS
  if (!VISIBILITY_MODES.includes(s.keyboardHints)) s.keyboardHints = defaultSettings.keyboardHints
  if (!VISIBILITY_MODES.includes(s.menuFooters)) s.menuFooters = defaultSettings.menuFooters
  if (!SHORTCUT_DRAWER_DIRECTIONS.includes(s.shortcutDrawerDirection)) s.shortcutDrawerDirection = defaultSettings.shortcutDrawerDirection
  if (!MINIMAP_ALIGNMENTS.includes(s.minimapAlignment)) s.minimapAlignment = defaultSettings.minimapAlignment
  // Preserve an explicit opt-in from the earlier three-way lighting control.
  if (saved.depthLighting === 'On') s.depthLighting = true
  // Older saves selected the outer frame and viewport rectangle together.
  if (typeof saved.minimapOutline === 'string') s.minimapOutline = saved.minimapOutline === 'Both' || saved.minimapOutline === 'Frame only'
  const drawerTransparency = saved.shortcutDrawerTransparency
  if (typeof drawerTransparency === 'number' && drawerTransparency >= 0 && drawerTransparency <= 80) {
    const opacity = (100 - drawerTransparency) / 100
    // Legacy transparency was applied to a 65% background.
    if (saved.shortcutDrawerBackgroundOpacity === undefined) s.shortcutDrawerBackgroundOpacity = 65 * opacity
    if (saved.shortcutDrawerContentOpacity === undefined) s.shortcutDrawerContentOpacity *= opacity
  }
  // Earlier versions stored a single movement share with an implicit complementary action share.
  const split = saved.touchMovementPercent
  if (saved.touchMovementWidth === undefined && saved.touchActionsWidth === undefined &&
      typeof split === 'number' && Number.isFinite(split) && split > 0) {
    s.touchMovementWidth = Math.max(30, Math.min(60, Math.round(split)))
    s.touchActionsWidth = 100 - s.touchMovementWidth
  }
  s.hints = hintsFrom(saved)
  for (const key of Object.keys(numericDomains) as NumericSetting[]) {
    const { min, max, integer, auto } = numericDomains[key]
    const value = s[key]
    s[key] = auto && value <= 0 ? 0 : Math.max(min, Math.min(max, integer ? Math.round(value) : value))
  }
  // A smaller text scale also narrowed the touch sheet before it had its own width.
  if (saved.touchCharacterPanelWidth === undefined && s.characterPanelScale < 1) {
    s.touchCharacterPanelWidth = Math.round(s.characterPanelScale * 100)
  }
  if (!['ease-out', 'smooth', 'linear'].includes(s.depthMovementEasing)) s.depthMovementEasing = defaultSettings.depthMovementEasing
  if (!['default', 'alternate'].includes(s.minibarStyle)) s.minibarStyle = defaultSettings.minibarStyle
  if (!['bottom', 'top'].includes(s.minibarPosition)) s.minibarPosition = defaultSettings.minibarPosition
  return s
}

export function hideKeyboardHints(settings: Settings, touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches): boolean {
  return settings.keyboardHints === 'Hide' || (settings.keyboardHints === 'Auto' && touch)
}

export function hideMenuFooters(settings: Settings, touchLayout: boolean): boolean {
  return settings.menuFooters === 'Hide' || (settings.menuFooters === 'Auto' && touchLayout)
}

/** Shared by the front menu, the settings controls and the game screen. */
export function applyTextPreferences(settings: Settings) {
  const style = document.documentElement.style
  style.setProperty('--ui-scale', String(settings.uiScale))
  style.setProperty('--ui-text-scale', String(TEXT_SIZE_SCALE[settings.textSize]))
}

/** Load supported preferences only; reading never changes stored data. */
export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return normalizeSettings(raw ? JSON.parse(raw) : null)
  } catch {
    return { ...defaultSettings }
  }
}

/** Persist normalized non-default preferences without touching accounts or saves. */
export function saveSettings(settings: Settings) {
  const s = normalizeSettings(settings)
  const out: Partial<Settings> = {}
  for (const key of Object.keys(defaultSettings) as (keyof Settings)[]) {
    if (s[key] !== defaultSettings[key]) (out as Record<string, unknown>)[key] = s[key]
  }
  // Save a full width explicitly when an older save would have inferred a smaller one.
  if (s.characterPanelScale < 1) out.touchCharacterPanelWidth = s.touchCharacterPanelWidth
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(out))
  } catch {
    // Storage can be disabled or full; preferences remain best-effort.
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('orbrun-settings'))
}
