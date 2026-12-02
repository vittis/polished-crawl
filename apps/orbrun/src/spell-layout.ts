import type { Gamedata } from '@orbrun/gamedata'
import { h } from './dom'
import { editGlyph } from './glyphs'
import { commandTileId, tileCanvas } from './overlays'
import { SHORTCUT_DRAWER_DIRECTIONS, SHORTCUT_DRAWER_VISIBLE_COUNTS, SHORTCUT_SIZE_PERCENT, SHORTCUT_SPACING, defaultSettings, type ShortcutDrawerDirection } from './settings'
import type { Spell } from './spell-bar'
import { SpellReorder } from './spell-reorder'
import { ShortcutDrawerPosition, type DrawerBounds } from './touch-shortcut-drawer'
import { touchShortcutIcon } from './touch-shortcut-icon'
import { layoutSlider } from './touch-layout-sizing'

const STORAGE_KEY = 'orbrun.spell-layout.v1'
const DRAWER_POSITION_KEY = 'orbrun.spell-drawer-position.v1'
const MOBILE_TILE_SIZE = 30
const DESKTOP_TILE_SIZE = 32
type Range = typeof SHORTCUT_SIZE_PERCENT

type Preferences = {
  rows: 1 | 2; order: string[]; showKeys: boolean
  detached: boolean; drawerOpen: boolean; hideToggle: boolean; direction: ShortcutDrawerDirection; visibleCount: number
  tileScale: number; tileSpacing: number; holdToEdit: boolean
}
export type SpellBarView = { spells: Spell[]; lit: string | null; short: string[]; commands: boolean }

function readRange(value: unknown, fallback: number, { min, max, step }: Range) {
  return typeof value === 'number' && value >= min && value <= max && (value - min) % step === 0 ? value : fallback
}

function load(): Preferences {
  const defaults: Preferences = {
    rows: 1, order: [], showKeys: false, detached: false, drawerOpen: true, hideToggle: false,
    direction: 'Right', visibleCount: defaultSettings.shortcutDrawerVisibleCount,
    tileScale: 100, tileSpacing: 2, holdToEdit: false,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (saved) return {
      rows: saved.rows === 2 ? 2 : 1,
      order: Array.isArray(saved.order) ? [...new Set<string>(saved.order.filter((name: unknown) => typeof name === 'string'))] : [],
      showKeys: saved.showKeys === true,
      detached: saved.detached === true,
      drawerOpen: saved.drawerOpen !== false,
      hideToggle: saved.hideToggle === true,
      direction: SHORTCUT_DRAWER_DIRECTIONS.includes(saved.direction) ? saved.direction : defaults.direction,
      visibleCount: SHORTCUT_DRAWER_VISIBLE_COUNTS.includes(saved.visibleCount) ? saved.visibleCount : defaults.visibleCount,
      tileScale: readRange(saved.tileScale, defaults.tileScale, SHORTCUT_SIZE_PERCENT),
      tileSpacing: readRange(saved.tileSpacing, defaults.tileSpacing, SHORTCUT_SPACING),
      holdToEdit: saved.holdToEdit === true,
    }
  } catch { /* The default layout works without storage. */ }
  return defaults
}

function savePreferences(prefs: Preferences, change: Partial<Preferences>) {
  if (change.detached && !prefs.detached) prefs.drawerOpen = true
  Object.assign(prefs, change)
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)) } catch { /* Keep the session's layout. */ }
}

function orderedSpells(spells: readonly Spell[], order: readonly string[]) {
  const ranks = new Map(order.map((name, i) => [name, i]))
  return [...spells].sort((a, b) => (ranks.get(a.name) ?? ranks.size) - (ranks.get(b.name) ?? ranks.size))
}

function mergeSpellOrder(saved: readonly string[], names: readonly string[]) {
  // Keep slots for spells that belong to another character or are temporarily gone.
  const present = new Set(names)
  let next = 0
  const order = saved.map(name => present.has(name) ? names[next++] : name)
  order.push(...names.slice(next))
  return order
}

function spellButton(spell: Spell, gd: Gamedata | null, size: number, action: () => void) {
  const name = spell.fail ? `${spell.name}, ${spell.fail} fail` : spell.name
  const button = h('button', {
    type: 'button', class: 'tb spell-tile', 'data-spell': spell.name, title: name, 'aria-label': name, onclick: action,
  }, tileCanvas(gd, spell.tile, 1, size), h('kbd', { class: 'spell-key', 'aria-hidden': 'true' }, spell.letter))
  button.addEventListener('pointerdown', () => button.classList.add('down'))
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => button.classList.remove('down'))
  return button
}

function spellCommandArt(gd: Gamedata | null, size: number) {
  const id = commandTileId(gd, 'CMD_CAST_SPELL')
  return id === undefined ? touchShortcutIcon('CMD_CAST_SPELL') : tileCanvas(gd, [{ t: id }], 1, size)
}

function spellSize(prefs: Preferences, mobile: boolean) {
  return Math.round((mobile ? MOBILE_TILE_SIZE : DESKTOP_TILE_SIZE) * prefs.tileScale / 100)
}

function spellGridHeight(prefs: Preferences, slot: number) {
  return prefs.rows * slot + (prefs.rows - 1) * prefs.tileSpacing
}

function setSpellGrid(element: HTMLElement, prefs: Preferences, slot: number) {
  const height = spellGridHeight(prefs, slot) + 'px'
  element.style.setProperty('--spell-height', `min(${height}, var(--spell-height-limit, ${height}))`)
  element.style.setProperty('--spell-slot', `max(1px, calc((var(--spell-height) - ${(prefs.rows - 1) * prefs.tileSpacing}px) / ${prefs.rows}))`)
  element.style.setProperty('--spell-gap', prefs.tileSpacing + 'px')
  element.style.setProperty('--spell-rows', String(prefs.rows))
}

function resizeSpellArt(button: HTMLButtonElement, spell: Spell, gd: Gamedata | null, size: number) {
  button.firstElementChild?.replaceWith(tileCanvas(gd, spell.tile, 1, size))
}

export class SpellLayout {
  private prefs = load()
  private track = h('div', { class: 'spell-track' })
  private editArt = h('span', { class: 'spell-settings-art', 'aria-hidden': 'true' })
  private editBadge = editGlyph()
  private launcher = h('button', {
    type: 'button', class: 'spell-settings', title: 'Spell layout settings', 'aria-label': 'Spell layout settings', 'aria-haspopup': 'dialog',
    onclick: () => this.edit(),
  }, h('span', { class: 'spell-settings-edit', 'aria-hidden': 'true' }, this.editArt, this.editBadge))
  readonly root = h('div', { class: 'touchbar spellbar', hidden: true, role: 'group', 'aria-label': 'Spell shortcuts' }, this.track, this.launcher)
  private drawerArt = h('span', { class: 'spell-drawer-art', 'aria-hidden': 'true' })
  private drawerToggle = h('button', {
    type: 'button', class: 'shortcut-drawer-toggle spell-drawer-toggle', title: 'Spell drawer', 'aria-label': 'Spell drawer',
    'aria-description': 'Drag to move the spell drawer.', 'aria-expanded': 'false', 'aria-controls': 'spell-drawer-panel',
  }, this.drawerArt)
  private drawerPanel = h('div', {
    id: 'spell-drawer-panel', class: 'shortcut-drawer-panel spell-drawer-panel', role: 'group', 'aria-label': 'Spell shortcuts', inert: true,
  })
  readonly drawer = h('div', { class: 'shortcut-drawer spell-drawer', hidden: true }, this.drawerToggle, this.drawerPanel)
  private drawerPosition = new ShortcutDrawerPosition(this.drawer, this.drawerToggle,
    () => this.setDrawerOpen(this.drawerPanel.inert), DRAWER_POSITION_KEY, {
      enabled: () => this.prefs.holdToEdit && !!this.view?.commands,
      activate: () => this.edit(),
    })
  private drawerSpace?: { bounds: DrawerBounds; landscape: boolean; canvas: DrawerBounds }
  private reorder = new SpellReorder(this.track, names => this.save({ order: mergeSpellOrder(this.prefs.order, names) }))
  private buttons = new Map<string, HTMLButtonElement>()
  private view: SpellBarView | null = null
  private gd: Gamedata | null = null
  private key = ''
  private mobile = false
  private dockedHeightLimit?: number
  private editor?: ReturnType<typeof editSpellLayout> & { fromSettings: boolean }

  constructor(private hooks: { tap: (spell: Spell) => void; edit: () => void; changed: () => void }) {}

  get editing() { return !!this.editor?.dialog.open }
  get pressing() { return this.reorder.pending || this.drawerPosition.pressing }

  dockedHeight(mobile: boolean) { return this.prefs.detached ? 0 : this.height(mobile) }

  limitDockedHeight(limit?: number) {
    this.dockedHeightLimit = limit
    this.root.style.setProperty('--spell-height-limit', limit === undefined ? '' : Math.max(1, limit) + 'px')
  }

  placeDrawer(bounds: DrawerBounds, landscape: boolean, canvas: DrawerBounds) {
    this.drawerSpace = { bounds, landscape, canvas }
    this.updateDrawerPosition()
  }

  cancelDrag() {
    this.reorder.cancel()
    this.drawerPosition.cancel()
  }

  closeDrawer() {
    if (this.drawerToggle.hidden || this.drawerPanel.inert) return false
    this.setDrawerOpen(false)
    return true
  }

  closeEditor() {
    this.editor?.close()
  }

  render(view: SpellBarView | null, gd: Gamedata | null, mobile: boolean) {
    this.view = view
    this.gd = gd
    this.mobile = mobile
    this.reorder.enabled = !!view?.commands
    if (!this.reorder.enabled) this.reorder.cancel()
    this.launcher.disabled = !view?.commands
    this.updateVisibility()
    if (!view) { this.closeBarEditor(); return }
    const key = JSON.stringify(view.spells) + '@' + window.devicePixelRatio + '#' + gd?.version + ':' + mobile
    if (this.key !== key) {
      this.key = key
      this.reorder.cancel()
      this.closeBarEditor()
      this.editArt.replaceChildren(spellCommandArt(gd, 20))
      this.drawerArt.replaceChildren(spellCommandArt(gd, 26))
      const { scrollLeft, scrollTop } = this.track
      const tileSize = spellSize(this.prefs, mobile)
      this.buttons = new Map(view.spells.map(spell => [spell.name, spellButton(spell, gd, tileSize, () => this.hooks.tap(spell))]))
      const children = orderedSpells(view.spells, this.prefs.order).map(spell => this.buttons.get(spell.name)!)
      if (this.launcher.parentElement === this.track) children.push(this.launcher)
      this.track.replaceChildren(...children)
      this.track.scrollTo(scrollLeft, scrollTop)
      this.root.classList.toggle('mobile-spells', mobile)
      this.applyPreferences()
    }
    for (const spell of view.spells) {
      const button = this.buttons.get(spell.name)!
      const active = spell.letter === view.lit
      button.classList.toggle('lit', active)
      button.classList.toggle('short', view.short.includes(spell.letter))
      if (active) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    }
  }

  private height(mobile: boolean) {
    return spellGridHeight(this.prefs, spellSize(this.prefs, mobile))
  }

  private updateDrawerPosition() {
    if (!this.drawerSpace || !this.prefs.detached) return
    const { bounds, landscape, canvas } = this.drawerSpace
    const { direction, visibleCount, tileSpacing } = this.prefs
    const slot = spellSize(this.prefs, this.mobile)
    this.drawerPosition.place({
      anchorX: direction === 'Left' ? canvas.right - 60 : canvas.left + (canvas.right - canvas.left) * 0.65,
      top: Math.min(canvas.top + 72, canvas.bottom), bottom: canvas.bottom,
    }, bounds, landscape, { direction, span: visibleCount * (slot + tileSpacing) - tileSpacing, thickness: this.height(this.mobile) })
    this.updateVisibility()
  }

  private updateVisibility() {
    this.root.hidden = !this.view || this.prefs.detached
    this.drawer.hidden = !this.view || !this.prefs.detached || !this.drawerPosition.placed
    if (this.drawer.hidden) this.drawerPosition.cancel()
  }

  private setDrawerOpen(open: boolean) {
    savePreferences(this.prefs, { drawerOpen: open })
    this.updateDrawerOpen()
  }

  private updateDrawerOpen() {
    const open = this.prefs.detached && (this.prefs.hideToggle || this.prefs.drawerOpen)
    if (this.drawerPanel.inert === !open) return
    if (!open) {
      this.reorder.cancel()
      if (this.drawerPanel.contains(document.activeElement)) this.drawerToggle.focus({ preventScroll: true })
    }
    this.drawerPanel.inert = !open
    this.drawerToggle.setAttribute('aria-expanded', String(open))
  }

  private applyPreferences() {
    const { detached, direction, showKeys, holdToEdit } = this.prefs
    const surface = detached ? this.drawer : this.root
    setSpellGrid(surface, this.prefs, spellSize(this.prefs, this.mobile))
    surface.classList.toggle('spell-keys', showKeys)
    this.launcher.hidden = detached && holdToEdit
    this.drawerPosition.setToggleHidden(detached && this.prefs.hideToggle)
    this.drawerToggle.setAttribute('aria-description', holdToEdit
      ? 'Hold or press Shift+Enter to edit the spell layout. Drag to move the spell drawer.'
      : 'Drag to move the spell drawer.')
    if (holdToEdit) this.drawerToggle.setAttribute('aria-keyshortcuts', 'Shift+Enter')
    else this.drawerToggle.removeAttribute('aria-keyshortcuts')
    if (detached && this.track.parentElement !== this.drawerPanel) {
      this.track.append(this.launcher)
      this.drawerPanel.append(this.track)
    } else if (!detached && this.track.parentElement !== this.root) {
      this.root.append(this.track, this.launcher)
    }
    this.updateDrawerOpen()
    const trackDirection = detached ? direction : 'Right'
    if (this.reorder.direction !== trackDirection) {
      this.reorder.direction = trackDirection
      this.track.scrollTo(0, 0)
    }
    this.track.classList.toggle('spell-sortable', this.reorder.enabled)
    this.updateDrawerPosition()
    this.updateVisibility()
  }

  private save(change: Partial<Preferences>) {
    savePreferences(this.prefs, change)
    if (change.tileScale !== undefined && this.view) {
      this.reorder.cancel()
      const size = spellSize(this.prefs, this.mobile)
      for (const spell of this.view.spells) resizeSpellArt(this.buttons.get(spell.name)!, spell, this.gd, size)
    }
    this.applyPreferences()
    if (change.order) {
      if (this.view) {
        const ordered = orderedSpells(this.view.spells, this.prefs.order).map(spell => this.buttons.get(spell.name)!)
        if (ordered.some((button, i) => button !== this.track.children[i])) this.reorder.setOrder(ordered)
      } else this.key = ''
    }
    this.hooks.changed()
  }

  private closeBarEditor() {
    if (!this.editor?.fromSettings) this.closeEditor()
  }

  private edit() {
    if (this.view?.commands) this.openEditor(this.view.spells, this.gd, false)
  }

  openSettingsEditor(spells: readonly Spell[], gd: Gamedata | null) {
    return this.openEditor(spells, gd, true)
  }

  editorPanel(spells: readonly Spell[] = this.view?.spells ?? [], gd = this.gd) {
    return spellLayoutPanel(this.editorOptions(spells, gd))
  }

  private editorOptions(spells: readonly Spell[], gd: Gamedata | null): SpellEditorOptions {
    return { spells, gd, mobile: this.mobile, dockedHeightLimit: this.dockedHeightLimit, prefs: this.prefs, save: change => this.save(change) }
  }

  private openEditor(spells: readonly Spell[], gd: Gamedata | null, fromSettings: boolean) {
    const host = this.root.parentElement?.parentElement
    if (!host || this.editing) return
    this.cancelDrag()
    this.hooks.edit()
    const wasDetached = this.prefs.detached
    const editor = editSpellLayout(host, this.editorOptions(spells, gd))
    this.editor = { ...editor, fromSettings }
    editor.dialog.addEventListener('close', () => {
      if (this.editor?.dialog === editor.dialog) this.editor = undefined
      if (!fromSettings && this.view?.commands && (wasDetached !== this.prefs.detached || this.launcher.hidden || this.drawerToggle.hidden)) {
        const focus = !this.prefs.detached ? this.launcher
          : !this.drawerToggle.hidden ? this.drawerToggle
          : this.launcher.hidden ? this.track : this.launcher
        focus.focus({ preventScroll: true })
      }
    }, { once: true })
    return editor.dialog
  }
}

type SpellEditorOptions = {
  prefs?: Preferences
  spells?: readonly Spell[]
  gd?: Gamedata | null
  mobile?: boolean
  dockedHeightLimit?: number
  save?: (change: Partial<Preferences>) => void
}

export function spellLayoutPanel({
  prefs = load(), spells = [], gd = null, mobile = false, dockedHeightLimit, save = change => savePreferences(prefs, change),
}: SpellEditorOptions = {}) {
  const body = h('div', { class: 'spell-layout-body' })
  const preview = h('div', {
    class: 'spell-track spell-order-grid spell-sortable', role: 'group', 'aria-label': 'Spell order', 'aria-describedby': 'spell-order-help',
  })
  let inspected = orderedSpells(spells, prefs.order)[0]?.name
  let picked: string | null = null
  const status = h('div', { class: 'spell-position', 'aria-live': 'polite' })
  const reset = h('button', { type: 'button', class: 'spell-reset', onclick: () => {
    save({ order: [] })
    picked = null
    preview.append(...orderedSpells(spells, prefs.order).map(spell => tiles.get(spell.name)!))
    updateSelection()
  } }, 'Reset order')
  const tiles = new Map(orderedSpells(spells, prefs.order).map(spell => [spell.name, spellButton(spell, gd, spellSize(prefs, mobile), () => {
    if (picked && picked !== spell.name) reorder.swap(tiles.get(picked)!, tiles.get(spell.name)!)
    else {
      inspected = spell.name
      picked = picked === spell.name ? null : spell.name
      updateSelection()
    }
  })]))
  preview.append(...tiles.values())

  const names = () => Array.from(preview.children, child => (child as HTMLElement).dataset.spell!)
  const updateSelection = () => {
    const index = inspected ? names().indexOf(inspected) : -1
    for (const [name, button] of tiles) button.setAttribute('aria-pressed', String(name === picked))
    status.replaceChildren(h('strong', null, inspected), h('span', null, picked ? 'Choose a spell to swap with' : `${index + 1} of ${tiles.size}`))
    reset.disabled = prefs.order.length === 0
  }
  const reorder = new SpellReorder(preview, (order, moved) => {
    inspected = moved
    picked = null
    save({ order: mergeSpellOrder(prefs.order, order) })
    updateSelection()
  }, body)

  const refreshPreview = () => {
    body.classList.toggle('spell-keys', prefs.showKeys)
    drawerOptions.disabled = !prefs.detached
    hideToggle.hidden = hideToggleHelp.hidden = !prefs.detached
    holdToEdit.hidden = holdToEditHelp.hidden = prefs.hideToggle
    preview.style.setProperty('--spell-height-limit', prefs.detached || dockedHeightLimit === undefined ? '' : Math.max(1, dockedHeightLimit) + 'px')
    setSpellGrid(preview, prefs, spellSize(prefs, mobile))
    visibleLabel.textContent = prefs.direction === 'Up' || prefs.direction === 'Down' ? 'Visible spells per column' : 'Visible spells per row'
    updateSelection()
  }
  const dimension = (field: 'tileScale' | 'tileSpacing', label: string, range: Range, unit: string) => {
    return layoutSlider(label, range, prefs[field], unit, value => {
      reorder.cancel()
      save({ [field]: value })
      if (field === 'tileScale') {
        const size = spellSize(prefs, mobile)
        for (const spell of spells) resizeSpellArt(tiles.get(spell.name)!, spell, gd, size)
      }
      refreshPreview()
    }).element
  }
  const rowChoice = (rows: 1 | 2) => {
    const input = h('input', { type: 'radio', name: 'spell-rows', value: rows })
    input.checked = prefs.rows === rows
    input.addEventListener('change', () => { reorder.cancel(); save({ rows }); refreshPreview() })
    return h('label', null, input, rows === 1 ? 'One row' : 'Two rows')
  }
  const toggle = (field: 'showKeys' | 'detached' | 'holdToEdit' | 'hideToggle', label: string, describedBy?: string) => {
    const input = h('input', { type: 'checkbox', 'aria-describedby': describedBy })
    input.checked = prefs[field]
    input.addEventListener('change', () => { save({ [field]: input.checked }); refreshPreview() })
    return h('label', null, input, label)
  }
  const direction = h('select', null, ...SHORTCUT_DRAWER_DIRECTIONS.map(value => h('option', { value }, value)))
  direction.value = prefs.direction
  direction.addEventListener('change', () => { save({ direction: direction.value as ShortcutDrawerDirection }); refreshPreview() })
  const visibleCount = h('select', null, ...SHORTCUT_DRAWER_VISIBLE_COUNTS.map(value => h('option', { value }, value)))
  visibleCount.value = String(prefs.visibleCount)
  visibleCount.addEventListener('change', () => save({ visibleCount: Number(visibleCount.value) }))
  const hideToggle = toggle('hideToggle', 'Hide open/close toggle', 'spell-hide-toggle-help')
  const hideToggleHelp = h('p', { id: 'spell-hide-toggle-help', class: 'spell-hold-help' },
    'The spell bar stays open and can’t be dragged. Reopen Edit touch layout and turn this option off to show the toggle again.')
  const holdToEdit = toggle('holdToEdit', 'Hold drawer toggle to edit', 'spell-hold-help')
  const holdToEditHelp = h('p', { id: 'spell-hold-help', class: 'spell-hold-help' },
    'Hides the edit icon at the end of the drawer.')
  const visibleLabel = h('span')
  const drawerOptions = h('fieldset', { class: 'spell-drawer-options' },
    h('label', null, 'Spell drawer direction', direction), h('label', null, visibleLabel, visibleCount),
    hideToggle, hideToggleHelp, holdToEdit, holdToEditHelp)
  body.append(
    h('fieldset', { class: 'spell-row-choices' }, h('legend', null, 'Shortcut rows'), rowChoice(1), rowChoice(2)),
    h('div', { class: 'spell-placement' }, toggle('detached', 'Detach spell bar'), drawerOptions),
    h('section', { 'aria-label': 'Arrange spells' },
      h('div', { class: 'spell-order-heading' }, h('h3', null, 'Spell order'), tiles.size ? reset : null),
      tiles.size ? [
        h('p', { id: 'spell-order-help', class: 'spell-order-help' },
          mobile ? 'Hold and drag to reorder, or select two spells to swap them.' : 'Drag to reorder, or select two spells to swap them.'),
        preview, status,
      ] : h('p', { class: 'spell-order-help' }, 'Your character’s spells appear here once the spell bar has loaded.')),
    h('div', { class: 'spell-layout-options' },
      h('div', { class: 'spell-dimensions' },
        dimension('tileScale', 'Spell tile size', SHORTCUT_SIZE_PERCENT, '%'), dimension('tileSpacing', 'Spell tile spacing', SHORTCUT_SPACING, ' px')),
      toggle('showKeys', 'Show cast keys')),
  )
  refreshPreview()
  return { panel: body, cancelDrag: () => reorder.cancel() }
}

export function editSpellLayout(host: HTMLElement, options?: SpellEditorOptions) {
  const { panel, cancelDrag } = spellLayoutPanel(options)
  const dialog = h('dialog', { class: 'touch-layout-editor spell-layout-editor', 'aria-labelledby': 'spell-layout-title' })
  dialog.append(
    h('header', null, h('h2', { id: 'spell-layout-title' }, 'Spell layout'),
      h('button', { type: 'button', class: 'layout-close', 'aria-label': 'Close spell layout', onclick: close }, '×')),
    panel,
  )
  function close() {
    cancelDrag()
    dialog.close()
  }
  dialog.addEventListener('close', () => {
    cancelDrag()
    dialog.remove()
  }, { once: true })
  host.append(dialog)
  dialog.showModal()
  return { dialog, close }
}
