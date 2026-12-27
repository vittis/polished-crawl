import type { Gamedata } from '@orbrun/gamedata'
import { h } from './dom'
import { editGlyph } from './glyphs'
import { commandTileId, tileCanvas } from './overlays'
import { FIRE_ELEMENTALIST_PREVIEW } from './preview-spells'
import { SHORTCUT_DRAWER_DIRECTIONS, SHORTCUT_DRAWER_VISIBLE_COUNTS, SHORTCUT_SIZE_PERCENT, SHORTCUT_SPACING, defaultSettings, type ShortcutDrawerDirection } from './settings'
import type { Spell } from './spell-bar'
import { TileReorder } from './tile-reorder'
import { ShortcutDrawerPosition, type DrawerBounds } from './touch-shortcut-drawer'
import { touchShortcutIcon } from './touch-shortcut-icon'
import { layoutSlider } from './touch-layout-sizing'
import { actionName, getLang, isZh, LANG_CHANGED_EVENT } from './i18n'
import { shellText as tr } from './i18n/shell'

const STORAGE_KEY = 'orbrun.spell-layout.v1'
const DRAWER_POSITION_KEY = 'orbrun.spell-drawer-position.v1'
const MOBILE_TILE_SIZE = 30
const DESKTOP_TILE_SIZE = 32
type Range = typeof SHORTCUT_SIZE_PERCENT

type Preferences = {
  rows: 1 | 2; order: string[]; showKeys: boolean
  detached: boolean; drawerOpen: boolean; hideToggle: boolean; direction: ShortcutDrawerDirection; visibleCount: number
  tileScale: number; tileSpacing: number
  holdToEdit: boolean // Saved key for hiding the detached drawer's edit button.
}
type LayoutOptions = Omit<Preferences, 'drawerOpen' | 'order'>
const DEFAULT_SPELL_LAYOUT: LayoutOptions = {
  rows: 1, showKeys: false, detached: false, hideToggle: false,
  direction: 'Right', visibleCount: defaultSettings.shortcutDrawerVisibleCount,
  tileScale: 100, tileSpacing: 2, holdToEdit: false,
}
const spellLayoutKeys = Object.keys(DEFAULT_SPELL_LAYOUT) as (keyof LayoutOptions)[]
export type SpellBarView = { spells: Spell[]; lit: string | null; short: string[]; commands: boolean }

function readRange(value: unknown, fallback: number, { min, max, step }: Range) {
  return typeof value === 'number' && value >= min && value <= max && (value - min) % step === 0 ? value : fallback
}

function load(): Preferences {
  const defaults: Preferences = { ...DEFAULT_SPELL_LAYOUT, order: [], drawerOpen: true }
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
  const label = actionName(spell.name)
  const name = !spell.fail ? label : isZh() ? `${label}，失败率 ${spell.fail}` : `${label}, ${spell.fail} fail`
  const button = h('button', {
    type: 'button', class: 'tb spell-tile', 'data-spell': spell.name, title: name, 'aria-label': name, onclick: action,
  }, spellFace(spell, gd, size))
  button.addEventListener('pointerdown', () => button.classList.add('down'))
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => button.classList.remove('down'))
  return button
}

function spellFace(spell: Spell, gd: Gamedata | null, size: number) {
  return [tileCanvas(gd, spell.tile, 1, size), h('kbd', { class: 'spell-key', 'aria-hidden': 'true' }, spell.letter)]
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
    type: 'button', class: 'spell-settings', title: tr('Spell layout settings'), 'aria-label': tr('Spell layout settings'), 'aria-haspopup': 'dialog',
    onclick: () => this.edit(this.launcher),
  }, h('span', { class: 'spell-settings-edit', 'aria-hidden': 'true' }, this.editArt, this.editBadge))
  readonly root = h('div', { class: 'touchbar spellbar', hidden: true, role: 'group', 'aria-label': tr('Spell shortcuts') }, this.track, this.launcher)
  private drawerArt = h('span', { class: 'spell-drawer-art', 'aria-hidden': 'true' })
  private drawerToggle = h('button', {
    type: 'button', class: 'shortcut-drawer-toggle spell-drawer-toggle', title: tr('Spell drawer'), 'aria-label': tr('Spell drawer'),
    'aria-description': tr('Hold or press Shift+Enter to edit the spell layout. Drag to move the spell drawer.'),
    'aria-keyshortcuts': 'Shift+Enter', 'aria-expanded': 'false', 'aria-controls': 'spell-drawer-panel',
  }, this.drawerArt)
  private drawerPanel = h('div', {
    id: 'spell-drawer-panel', class: 'shortcut-drawer-panel spell-drawer-panel', role: 'group', 'aria-label': tr('Spell shortcuts'), inert: true,
  })
  readonly drawer = h('div', { class: 'shortcut-drawer spell-drawer', hidden: true }, this.drawerToggle, this.drawerPanel)
  private drawerPosition = new ShortcutDrawerPosition(this.drawer, this.drawerToggle,
    () => this.setDrawerOpen(this.drawerPanel.inert), DRAWER_POSITION_KEY, {
      enabled: () => !!this.view?.commands,
      activate: () => this.edit(this.drawerToggle),
    })
  private drawerSpace?: { bounds: DrawerBounds; landscape: boolean; canvas: DrawerBounds }
  private reorder = new TileReorder(this.track, 'data-spell', names => this.save({ order: mergeSpellOrder(this.prefs.order, names) }))
  private buttons = new Map<string, HTMLButtonElement>()
  private view: SpellBarView | null = null
  private gd: Gamedata | null = null
  private key = ''
  private mobile = false
  private dockedHeightLimit?: number
  constructor(private hooks: {
    tap: (spell: Spell) => void
    edit: (returnFocus: () => HTMLElement | undefined) => void
    changed: () => void
    bookChanged: () => void
  }) {
    window.addEventListener(LANG_CHANGED_EVENT, this.refreshLocale)
  }

  destroy() {
    window.removeEventListener(LANG_CHANGED_EVENT, this.refreshLocale)
    this.cancelDrag()
  }

  private refreshLocale = () => {
    const settingsLabel = tr('Spell layout settings')
    this.launcher.title = settingsLabel
    this.launcher.setAttribute('aria-label', settingsLabel)
    const shortcutsLabel = tr('Spell shortcuts')
    this.root.setAttribute('aria-label', shortcutsLabel)
    this.drawerPanel.setAttribute('aria-label', shortcutsLabel)
    const drawerLabel = tr('Spell drawer')
    this.drawerToggle.title = drawerLabel
    this.drawerToggle.setAttribute('aria-label', drawerLabel)
    this.drawerToggle.setAttribute('aria-description', tr('Hold or press Shift+Enter to edit the spell layout. Drag to move the spell drawer.'))
  }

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

  render(view: SpellBarView | null, gd: Gamedata | null, mobile: boolean) {
    const hadView = !!this.view
    this.view = view
    this.gd = gd
    this.mobile = mobile
    this.reorder.enabled = !!view?.commands
    if (!this.reorder.enabled) this.reorder.cancel()
    this.launcher.disabled = !view?.commands
    this.updateVisibility()
    if (!view) {
      if (hadView) this.hooks.bookChanged()
      return
    }
    const key = JSON.stringify(view.spells) + '@' + window.devicePixelRatio + '#' + gd?.version + ':' + mobile + ':' + getLang()
    if (this.key !== key) {
      this.key = key
      this.reorder.cancel()
      this.hooks.bookChanged()
      this.editArt.replaceChildren(spellCommandArt(gd, 20))
      this.drawerArt.replaceChildren(spellCommandArt(gd, 16))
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

  private edit(opener: HTMLButtonElement) {
    if (!this.view?.commands) return
    const wasDetached = this.prefs.detached
    this.hooks.edit(() => {
      if (!this.view?.commands) return
      if (!this.prefs.detached) return this.launcher
      if (this.drawerToggle.hidden) return this.launcher.hidden ? this.track : this.launcher
      return !wasDetached || this.launcher.hidden ? this.drawerToggle : opener
    })
  }

  editorPanel(spells: readonly Spell[] = this.view?.spells ?? [], gd = this.gd) {
    return spellLayoutPanel({
      spells, gd, mobile: this.mobile, dockedHeightLimit: this.dockedHeightLimit, prefs: this.prefs, save: change => this.save(change),
    })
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
    class: 'spell-track spell-order-grid spell-sortable', role: 'group', 'aria-label': tr('Spell order'), 'aria-describedby': 'spell-order-help',
  })
  let inspected = orderedSpells(spells, prefs.order)[0]?.name
  let picked: string | null = null
  const status = h('div', { class: 'spell-position', 'aria-live': 'polite' })
  const resetOrder = h('button', { type: 'button', class: 'spell-reset', onclick: () => {
    reorder.cancel()
    save({ order: [] })
    restorePreviewOrder()
    updateSelection()
  } }, tr('Reset order'))
  const tiles = new Map(orderedSpells(spells, prefs.order).map(spell => [spell.name, spellButton(spell, gd, spellSize(prefs, mobile), () => {
    if (picked && picked !== spell.name) reorder.swap(tiles.get(picked)!, tiles.get(spell.name)!)
    else {
      inspected = spell.name
      picked = picked === spell.name ? null : spell.name
      updateSelection()
    }
  })]))
  preview.append(...tiles.values())
  const restorePreviewOrder = () => {
    picked = null
    reorder.setOrder(orderedSpells(spells, prefs.order).map(spell => tiles.get(spell.name)!))
  }

  const names = () => Array.from(preview.children, child => (child as HTMLElement).dataset.spell!)
  const updateSelection = () => {
    const index = inspected ? names().indexOf(inspected) : -1
    for (const [name, button] of tiles) button.setAttribute('aria-pressed', String(name === picked))
    const position = isZh() ? `第 ${index + 1} 项，共 ${tiles.size} 项` : `${index + 1} of ${tiles.size}`
    status.replaceChildren(h('strong', null, inspected && actionName(inspected)), h('span', null, picked ? tr('Choose a spell to swap with') : position))
    resetOrder.disabled = prefs.order.length === 0
    resetDefaults.disabled = resetOrder.disabled && spellLayoutKeys.every(key => prefs[key] === DEFAULT_SPELL_LAYOUT[key])
  }
  const reorder = new TileReorder(preview, 'data-spell', (order, moved) => {
    inspected = moved
    picked = null
    save({ order: mergeSpellOrder(prefs.order, order) })
    updateSelection()
  }, body)

  const refreshPreview = () => {
    body.classList.toggle('spell-keys', prefs.showKeys)
    drawerOptions.disabled = !prefs.detached
    hideToggle.element.hidden = hideToggleHelp.hidden = !prefs.detached
    hideEditHelp.hidden = prefs.hideToggle
    if (prefs.hideToggle) hideEdit.input.removeAttribute('aria-describedby')
    else hideEdit.input.setAttribute('aria-describedby', hideEditHelp.id)
    preview.style.setProperty('--spell-height-limit', prefs.detached || dockedHeightLimit === undefined ? '' : Math.max(1, dockedHeightLimit) + 'px')
    setSpellGrid(preview, prefs, spellSize(prefs, mobile))
    visibleLabel.textContent = tr(prefs.direction === 'Up' || prefs.direction === 'Down' ? 'Visible spells per column' : 'Visible spells per row')
    updateSelection()
  }
  const resizePreviewTiles = () => {
    const size = spellSize(prefs, mobile)
    for (const spell of spells) resizeSpellArt(tiles.get(spell.name)!, spell, gd, size)
  }
  const dimension = (field: 'tileScale' | 'tileSpacing', label: string, range: Range, unit: string) => {
    return layoutSlider(tr(label), range, prefs[field], unit, value => {
      reorder.cancel()
      save({ [field]: value })
      if (field === 'tileScale') resizePreviewTiles()
      refreshPreview()
    })
  }
  const rowChoice = (rows: 1 | 2) => {
    const input = h('input', { type: 'radio', name: 'spell-rows', value: rows })
    input.checked = prefs.rows === rows
    input.addEventListener('change', () => { reorder.cancel(); save({ rows }); refreshPreview() })
    return { input, element: h('label', null, input, tr(rows === 1 ? 'One row' : 'Two rows')) }
  }
  const toggle = (field: 'showKeys' | 'detached' | 'holdToEdit' | 'hideToggle', label: string, describedBy?: string) => {
    const input = h('input', { type: 'checkbox', 'aria-describedby': describedBy })
    input.checked = prefs[field]
    input.addEventListener('change', () => { save({ [field]: input.checked }); refreshPreview() })
    return { input, element: h('label', null, input, tr(label)) }
  }
  const oneRow = rowChoice(1)
  const twoRows = rowChoice(2)
  const detach = toggle('detached', 'Detach spell bar')
  const hideEdit = toggle('holdToEdit', 'Hide edit button', 'spell-hold-help')
  const hideEditHelp = h('p', { id: 'spell-hold-help', class: 'spell-hold-help' },
    'You can still open the edit menu by pressing and holding the drawer toggle.')
  const hideToggle = toggle('hideToggle', 'Hide open/close toggle', 'spell-hide-toggle-help')
  const hideToggleHelp = h('p', { id: 'spell-hide-toggle-help', class: 'spell-hold-help' },
    'The spell bar stays open and can’t be dragged. Reopen Edit touch layout and turn this option off to show the toggle again.')
  const showKeys = toggle('showKeys', 'Show cast keys')
  const tileScale = dimension('tileScale', 'Spell tile size', SHORTCUT_SIZE_PERCENT, '%')
  const tileSpacing = dimension('tileSpacing', 'Spell tile spacing', SHORTCUT_SPACING, ' px')
  const direction = h('select', null, ...SHORTCUT_DRAWER_DIRECTIONS.map(value => h('option', { value }, tr(value))))
  direction.value = prefs.direction
  direction.addEventListener('change', () => { save({ direction: direction.value as ShortcutDrawerDirection }); refreshPreview() })
  const visibleCount = h('select', null, ...SHORTCUT_DRAWER_VISIBLE_COUNTS.map(value => h('option', { value }, value)))
  visibleCount.value = String(prefs.visibleCount)
  visibleCount.addEventListener('change', () => { save({ visibleCount: Number(visibleCount.value) }); refreshPreview() })
  const visibleLabel = h('span')
  const drawerOptions = h('fieldset', { class: 'spell-drawer-options' },
    h('label', null, 'Spell drawer direction', direction), h('label', null, visibleLabel, visibleCount),
    hideToggle.element, hideToggleHelp, hideEdit.element, hideEditHelp)
  const resetDefaults = h('button', { type: 'button', class: 'layout-reset', onclick: () => {
    reorder.cancel()
    save({ ...DEFAULT_SPELL_LAYOUT, order: [] })
    restorePreviewOrder()
    inspected = spells[0]?.name
    resizePreviewTiles()
    tileScale.set(prefs.tileScale)
    tileSpacing.set(prefs.tileSpacing)
    oneRow.input.checked = prefs.rows === 1
    twoRows.input.checked = prefs.rows === 2
    detach.input.checked = prefs.detached
    hideEdit.input.checked = prefs.holdToEdit
    hideToggle.input.checked = prefs.hideToggle
    showKeys.input.checked = prefs.showKeys
    direction.value = prefs.direction
    visibleCount.value = String(prefs.visibleCount)
    refreshPreview()
  } }, 'Reset to defaults')
  body.append(
    h('fieldset', { class: 'spell-row-choices' }, h('legend', null, 'Shortcut rows'), oneRow.element, twoRows.element),
    h('div', { class: 'spell-placement' }, detach.element, drawerOptions),
    h('section', { 'aria-label': 'Arrange spells' },
      h('div', { class: 'spell-order-heading' }, h('h3', null, 'Spell order'), tiles.size ? resetOrder : null),
      tiles.size ? [
        h('p', { id: 'spell-order-help', class: 'spell-order-help' },
          tr(mobile ? 'Hold and drag to reorder, or select two spells to swap them.' : 'Drag to reorder, or select two spells to swap them.')),
        preview, status,
      ] : h('p', { class: 'spell-order-help' }, tr('Your character’s spells appear here once the spell bar has loaded.'))),
    h('div', { class: 'spell-layout-options' },
      h('div', { class: 'spell-dimensions' }, tileScale.element, tileSpacing.element),
      showKeys.element),
    resetDefaults,
  )
  refreshPreview()
  return {
    panel: body, cancelDrag: () => reorder.cancel(),
    get hasAttachedSpells() { return !prefs.detached && spells.length > 0 },
    get previewHeight() { return spellGridHeight(prefs, spellSize(prefs, true)) },
    dockedPreview() {
      const size = spellSize(prefs, true)
      const track = h('div', { class: 'spell-track', tabindex: 0, 'aria-label': 'Scroll spell shortcuts' },
        !spells.length
          ? FIRE_ELEMENTALIST_PREVIEW.map(([name, tile], i) => h('span', { class: 'tb spell-tile', title: name },
            touchShortcutIcon(tile), h('kbd', { class: 'spell-key', 'aria-hidden': 'true' }, String.fromCharCode(97 + i))))
          : orderedSpells(spells, prefs.order).map(spell => h('span', { class: 'tb spell-tile', title: spell.name, 'data-spell': spell.name }, spellFace(spell, gd, size))))
      const settingsPreview = h('span', { class: 'spell-settings', 'aria-hidden': 'true' },
        h('span', { class: 'spell-settings-edit' }, h('span', { class: 'spell-settings-art' }, spellCommandArt(gd, 20)), editGlyph()))
      const bar = h('div', { class: 'touchbar spellbar mobile-spells', role: 'group', 'aria-label': 'Attached spell bar preview' }, track, settingsPreview)
      bar.classList.toggle('spell-keys', prefs.showKeys)
      setSpellGrid(bar, prefs, size)
      return bar
    },
  }
}
