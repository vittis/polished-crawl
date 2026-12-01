import { ARRANGEMENTS, SLOT_CELLS, type Arrangement } from './touch-arrangement'
import { cm, Keys, type ClientMessage } from '@orbrun/webtiles'
import { CATALOGUE, commandMessage, keyName } from './command-catalogue'
import { ACTION_TABS, type ActionTabId } from './action-tabs'
import type { TouchCell, TouchLabel } from './bindings'

const DEFAULT_SHORTCUTS = ['CMD_DISPLAY_SKILLS', 'CMD_DISPLAY_MAP', 'gear', 'escape', 'CMD_EXPLORE', 'CMD_AUTOFIGHT']
const STORAGE_KEY = 'orbrun.touch-layout.v1'

export interface Shortcut {
  id: string
  label: string
  group: string
  key?: string
  aliases?: string
  source?: TouchCell
  tab?: ActionTabId
  message?: ClientMessage
  mode?: 'command' | 'levelmap' | 'targeting' | 'menu'
}

const shortcuts: Shortcut[] = [
  { id: 'gear', label: 'Gear', group: 'Quick actions', source: 'gear' },
  { id: 'escape', label: 'Esc', group: 'Quick actions', source: 'esc' },
  { id: 'find', label: 'Find…', group: 'Quick actions', aliases: 'find... items search' },
  { id: 'level-items', label: 'Items on this level', group: 'Quick actions' },
  { id: 'interact', label: 'Interact', group: 'Quick actions', source: 'select' },
  { id: 'descend', label: 'Descend', group: 'Quick actions' },
  { id: 'force-attack', label: 'Force attack', group: 'Quick actions', aliases: 'melee swing without moving' },
  ...ACTION_TABS.map(t => ({ id: t.id, label: t.label, group: 'Quick actions', tab: t.id })),
]
const overrides: Record<string, Partial<Shortcut>> = {
  CMD_DISPLAY_SKILLS: { source: 'corner' },
  CMD_DISPLAY_MAP: { label: 'Map', source: 'map' },
  CMD_EXPLORE: { label: 'Explore', source: 'explore' },
  CMD_AUTOFIGHT: { label: 'Fight', source: 'fight' },
  CMD_AUTOFIRE: { label: 'Autofire', group: 'Quick actions', key: 'Shift+Tab', message: cm.key(Keys.CK_SHIFT_TAB) },
  CMD_FIRE: { label: 'Fire', source: 'quiver' },
  CMD_FIRE_ITEM_NO_QUIVER: { label: 'Throw item', aliases: 'fire throw missile without changing quiver' },
  CMD_LOOK_AROUND: { label: 'Examine', source: 'examine' },
  CMD_FULL_VIEW: { label: 'In view', source: 'spare' },
  CMD_MAP_FIND_DOWNSTAIR: { label: 'Find down' },
  CMD_MAP_FIND_UPSTAIR: { label: 'Find up' },
  CMD_SEARCH_STASHES: { label: 'Search items…' },
  CMD_REST: { label: 'Rest', message: cm.key(Keys.CK_SHIFT_CLEAR) },
  CMD_PRIMARY_ATTACK: { label: 'Reach' },
}
for (const c of CATALOGUE) {
  const message = commandMessage(c)
  if (!message) continue
  const group = c.mode === 'command' ? c.category[0].toUpperCase() + c.category.slice(1)
    : { levelmap: 'Level map', targeting: 'Aiming', menu: 'Inventory menu' }[c.mode]
  shortcuts.push({ id: c.id, label: c.label, aliases: c.label, group, mode: c.mode, key: keyName(c), message, ...overrides[c.id] })
}

export const SHORTCUTS = new Map(shortcuts.map(s => [s.id, s]))

/** The targeter uses its own key table and only these contextual touch actions. */
export function shortcutAvailableWhileTargeting(shortcut: Shortcut, examining?: boolean): boolean {
  return shortcut.mode === 'targeting' || shortcut.id === 'escape' || shortcut.id === 'CMD_LOOK_AROUND'
    || (shortcut.id === 'CMD_FIRE' && !examining)
}

// Keep the original key so the two portrait shortcut assignments carry over.
const DRAWER_SHORTCUTS_KEY = 'orbrun.portrait-shortcuts.v1'
export const STARTER_DRAWER_SLOTS = 3

export function loadDrawerShortcuts(): (string | null)[] {
  let slots: unknown[] = []
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DRAWER_SHORTCUTS_KEY) ?? 'null')
    if (Array.isArray(saved)) slots = saved
  } catch { /* Use the empty starter slots if storage is unavailable. */ }
  const isShortcut = (id: unknown): id is string => typeof id === 'string' && SHORTCUTS.has(id)
  const starter = Array.from({ length: STARTER_DRAWER_SLOTS }, (_, index) => {
    const id = slots[index]
    return isShortcut(id) ? id : null
  })
  return [...starter, ...slots.slice(STARTER_DRAWER_SLOTS).filter(isShortcut)]
}

export function saveDrawerShortcuts(shortcuts: (string | null)[]) {
  try { localStorage.setItem(DRAWER_SHORTCUTS_KEY, JSON.stringify(shortcuts)) } catch { /* Keep the in-game assignments. */ }
}

export interface TouchLayout {
  arrangement: Arrangement
  slots: string[]
  /** Missing entries use the shortcut's default. Null explicitly disables holding. */
  holds?: Partial<Record<number, string | null>>
}
export interface TouchPreset extends TouchLayout { name: string }

const EXPLORE_HOLD = 'CMD_DISPLAY_MAP'

export function defaultShortcutHold(id: string): string | null {
  if (id === 'CMD_EXPLORE') return EXPLORE_HOLD
  if (id === 'CMD_FIRE') return 'CMD_PRIMARY_ATTACK'
  return null
}

export function shortcutHold(layout: TouchLayout, index: number): string | null {
  const custom = layout.holds?.[index]
  return custom === undefined ? defaultShortcutHold(layout.slots[index]) : custom
}

// Legacy layouts stored only the six visible slots. Give each newly exposed tile a distinct action.
function pairedLayout(slots: readonly string[]): TouchLayout {
  const extras = [
    'abilities', 'CMD_QUAFF', 'spells', 'quiver', 'CMD_LOOK_AROUND', 'CMD_AUTOFIRE',
    'CMD_AUTOFIGHT', 'CMD_FIRE', 'CMD_FIRE_ITEM_NO_QUIVER', 'CMD_WEAPON_SWAP', 'evocables',
    'CMD_EXPLORE', 'CMD_DISPLAY_MAP', 'find', 'CMD_MAP_FIND_DOWNSTAIR', 'CMD_MAP_FIND_UPSTAIR', 'CMD_INTERLEVEL_TRAVEL', 'CMD_REST',
    'gear', 'CMD_PICKUP', 'CMD_READ', 'CMD_DISPLAY_SKILLS', 'interact', 'escape',
  ]
  return { arrangement: 'pair', slots: [...new Set([...slots, ...extras])].slice(0, SLOT_CELLS.length) }
}
export const BUILTIN_PRESETS: readonly TouchPreset[] = [
  {
    name: 'Melee',
    ...pairedLayout(['CMD_DISPLAY_SKILLS', 'gear', 'abilities', 'CMD_EVOKE', 'CMD_EXPLORE', 'CMD_AUTOFIGHT']),
  },
  {
    name: 'Caster',
    ...pairedLayout(['CMD_DISPLAY_SKILLS', 'gear', 'spells', 'quiver', 'CMD_EXPLORE', 'CMD_AUTOFIRE']),
    holds: { 2: 'CMD_MEMORISE_SPELL' },
  },
  {
    name: 'Ranged',
    ...pairedLayout(['CMD_DISPLAY_SKILLS', 'gear', 'quiver', 'CMD_FIRE', 'CMD_EXPLORE', 'CMD_AUTOFIRE']),
    holds: { 3: 'CMD_FIRE_ITEM_NO_QUIVER' },
  },
]

export function defaultTouchLayout(): TouchLayout {
  return pairedLayout(DEFAULT_SHORTCUTS)
}

function readLayout(slots: unknown, arrangement: unknown, holds?: unknown): TouchLayout | null {
  if (!Array.isArray(slots) || new Set(slots).size !== slots.length ||
      !slots.every(id => typeof id === 'string' && SHORTCUTS.has(id))) return null
  if (arrangement === undefined && slots.length === DEFAULT_SHORTCUTS.length) return pairedLayout(slots)
  if (slots.length !== SLOT_CELLS.length || typeof arrangement !== 'string' || !Object.hasOwn(ARRANGEMENTS, arrangement)) return null
  const layout: TouchLayout = { arrangement: arrangement as Arrangement, slots }
  if (holds && typeof holds === 'object') {
    const overrides: NonNullable<TouchLayout['holds']> = {}
    for (const index of slots.keys()) {
      const id = (holds as Record<number, unknown>)[index]
      if (id === null || (typeof id === 'string' && SHORTCUTS.has(id))) overrides[index] = id
    }
    if (Object.keys(overrides).length) layout.holds = overrides
  }
  return layout
}
const PRESET_PREFIX = 'orbrun.touch-preset.v1.'
const presetKey = (name: string) => PRESET_PREFIX + name.toLowerCase()

export function loadTouchPresets(): TouchPreset[] {
  const presets: TouchPreset[] = []
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PRESET_PREFIX)) continue
      try {
        const entry = JSON.parse(localStorage.getItem(key) ?? 'null')
        if (typeof entry?.name !== 'string' || key !== presetKey(entry.name)) continue
        const layout = readLayout(entry.slots, entry.arrangement, entry.holds)
        if (layout) presets.push({ name: entry.name, ...layout })
      } catch { /* A damaged preset does not affect the others. */ }
    }
  } catch { /* Built-in presets are always available. */ }
  return presets.sort((a, b) => a.name.localeCompare(b.name))
}

export function sameTouchLayout(a: TouchLayout, b: TouchLayout) {
  return a.arrangement === b.arrangement && a.slots.every((id, i) => id === b.slots[i] && shortcutHold(a, i) === shortcutHold(b, i))
}

export function saveTouchPreset(name: string, layout: TouchLayout): TouchPreset {
  name = name.trim()
  if (!name) throw new Error('Enter a preset name.')
  const key = presetKey(name)
  let exists: boolean
  try {
    exists = localStorage.getItem(key) !== null
  } catch { throw new Error('Presets could not be saved on this device.') }
  if (exists || BUILTIN_PRESETS.some(p => presetKey(p.name) === key) || name.toLowerCase() === 'custom layout')
    throw new Error('That name is already in use.')
  if ([...BUILTIN_PRESETS, ...loadTouchPresets()].some(p => sameTouchLayout(layout, p)))
    throw new Error('This layout already exists as a preset.')
  const preset = { ...layout, name, slots: [...layout.slots], ...(layout.holds && { holds: { ...layout.holds } }) }
  try { localStorage.setItem(key, JSON.stringify(preset)) }
  catch { throw new Error('Presets could not be saved on this device.') }
  return preset
}

export function deleteTouchPreset(name: string) {
  // Only personal presets have storage entries. Built-ins are defined above.
  try { localStorage.removeItem(presetKey(name)) }
  catch { throw new Error('This preset could not be deleted on this device.') }
}

export function loadShortcuts(): TouchLayout {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    const layout = Array.isArray(value) ? readLayout(value, undefined) : readLayout(value?.slots, value?.arrangement, value?.holds)
    if (layout) return layout
  } catch { /* Use defaults when storage is unavailable. */ }
  return defaultTouchLayout()
}

export function saveShortcuts(layout: TouchLayout) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)) } catch { /* The current game keeps its layout. */ }
}

export function showsQuiveredArt(id: string | null): boolean {
  return id === 'CMD_FIRE' || id === 'CMD_AUTOFIRE'
}

export function shortcutLabel(id: string, cell: TouchCell, labels?: ReadonlyMap<TouchCell, TouchLabel>, hold?: string | null): TouchLabel {
  const s = SHORTCUTS.get(id)!
  const live = s.source && labels?.get(s.source)
  const contextual = id === 'interact' || id === 'CMD_AUTOFIGHT' && live?.action.kind === 'ui' && live.action.op === 'forceAttack'
  const face: TouchLabel = live ? { ...live, cell, label: contextual ? live.label : s.label } : {
    cell, button: `shortcut:${id}`, label: s.label,
    contextual: false, idle: !!labels && !!s.source, action: { kind: 'keys', label: s.label, seq: [] },
  }
  face.shortcutIcon = id
  if (id === 'CMD_AUTOFIRE') {
    const shot = labels?.get('quiver')
    if (shot?.readied) {
      const { icon, art, item, count } = shot
      Object.assign(face, { icon, art, item, count, readied: true })
    }
  }
  if (hold === undefined && id === 'CMD_EXPLORE') hold = EXPLORE_HOLD
  if (hold === undefined) return face
  return {
    ...face, button: `shortcut:${id}`, idle: !hold && face.idle,
    hold: hold ? SHORTCUTS.get(hold)?.label : undefined, holdShortcut: hold ?? undefined,
  }
}
