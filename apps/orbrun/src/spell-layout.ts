import type { Gamedata } from '@orbrun/gamedata'
import { h } from './dom'
import { spellbookLayoutGlyph } from './glyphs'
import { TOUCH_BUTTON_H } from './grid/console'
import { commandTileId, tileCanvas } from './overlays'
import { SHORTCUT_DRAWER_DIRECTIONS, SHORTCUT_DRAWER_VISIBLE_COUNTS, defaultSettings, type ShortcutDrawerDirection } from './settings'
import type { Spell } from './spell-bar'
import { SpellReorder } from './spell-reorder'
import { ShortcutDrawerPosition, type DrawerBounds } from './touch-shortcut-drawer'

const STORAGE_KEY = 'orbrun.spell-layout.v1'
const DRAWER_POSITION_KEY = 'orbrun.spell-drawer-position.v1'
const DESKTOP_SLOT = 32
const ROW_GAP = 2
const SETTINGS_SIZE = 24

type Preferences = {
  rows: 1 | 2; order: string[]; showKeys: boolean; locked: boolean
  detached: boolean; direction: ShortcutDrawerDirection; visibleCount: number
}
export type SpellBarView = { spells: Spell[]; lit: string | null; short: string[]; commands: boolean }

function load(): Preferences {
  const defaults: Preferences = {
    rows: 1, order: [], showKeys: false, locked: false, detached: false,
    direction: defaultSettings.shortcutDrawerDirection, visibleCount: defaultSettings.shortcutDrawerVisibleCount,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (saved) return {
      rows: saved.rows === 2 ? 2 : 1,
      order: Array.isArray(saved.order) ? [...new Set<string>(saved.order.filter((name: unknown) => typeof name === 'string'))] : [],
      showKeys: saved.showKeys === true,
      locked: saved.locked === true,
      detached: saved.detached === true,
      direction: SHORTCUT_DRAWER_DIRECTIONS.includes(saved.direction) ? saved.direction : defaults.direction,
      visibleCount: SHORTCUT_DRAWER_VISIBLE_COUNTS.includes(saved.visibleCount) ? saved.visibleCount : defaults.visibleCount,
    }
  } catch { /* The default layout works without storage. */ }
  return defaults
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

export class SpellLayout {
  private prefs = load()
  private track = h('div', { class: 'spell-track' })
  private launcher = h('button', {
    type: 'button', class: 'spell-settings', title: 'Spell layout settings', 'aria-label': 'Spell layout settings', 'aria-haspopup': 'dialog',
    onclick: () => this.edit(),
  }, spellbookLayoutGlyph())
  readonly root = h('div', { class: 'touchbar spellbar', hidden: true, role: 'group', 'aria-label': 'Spell shortcuts' }, this.track, this.launcher)
  private drawerToggle = h('button', {
    type: 'button', class: 'shortcut-drawer-toggle spell-drawer-toggle', title: 'Spell drawer', 'aria-label': 'Spell drawer',
    'aria-description': 'Drag to move the spell drawer.', 'aria-expanded': 'false', 'aria-controls': 'spell-drawer-panel',
  }, spellbookLayoutGlyph())
  private drawerPanel = h('div', {
    id: 'spell-drawer-panel', class: 'shortcut-drawer-panel spell-drawer-panel', role: 'group', 'aria-label': 'Spell shortcuts', inert: true,
  })
  readonly drawer = h('div', { class: 'shortcut-drawer spell-drawer', hidden: true }, this.drawerToggle, this.drawerPanel)
  private drawerPosition = new ShortcutDrawerPosition(this.drawer, this.drawerToggle,
    () => this.setDrawerOpen(this.drawerPanel.inert), DRAWER_POSITION_KEY)
  private drawerSpace?: { bounds: DrawerBounds; landscape: boolean; canvas: DrawerBounds }
  private reorder = new SpellReorder(this.track, names => this.saveOrder(names))
  private buttons = new Map<string, HTMLButtonElement>()
  private view: SpellBarView | null = null
  private gd: Gamedata | null = null
  private key = ''
  private mobile = false
  private editor?: { dialog: HTMLDialogElement; reorder: SpellReorder }

  constructor(private hooks: { tap: (spell: Spell) => void; book: () => void; edit: () => void; changed: () => void }) {}

  get editing() { return !!this.editor?.dialog.open }
  get pressing() { return this.reorder.pending || this.drawerPosition.pressing }

  dockedHeight(mobile: boolean) { return this.prefs.detached ? 0 : this.height(mobile) }

  placeDrawer(bounds: DrawerBounds, landscape: boolean, canvas: DrawerBounds) {
    this.drawerSpace = { bounds, landscape, canvas }
    this.updateDrawerPosition()
  }

  cancelDrag() {
    this.reorder.cancel()
    this.drawerPosition.cancel()
  }

  closeDrawer() {
    if (this.drawerPanel.inert) return false
    this.setDrawerOpen(false)
    return true
  }

  closeEditor() {
    this.editor?.reorder.cancel()
    this.editor?.dialog.close()
  }

  render(view: SpellBarView | null, gd: Gamedata | null, mobile: boolean) {
    this.view = view
    this.gd = gd
    this.mobile = mobile
    this.reorder.enabled = !!view?.commands && !this.prefs.locked
    if (!this.reorder.enabled) this.reorder.cancel()
    this.launcher.disabled = !view?.commands
    this.updateVisibility()
    if (!view) { this.closeEditor(); return }
    const key = JSON.stringify(view.spells) + '@' + window.devicePixelRatio + '#' + gd?.version + ':' + mobile
    if (this.key !== key) {
      this.key = key
      this.reorder.cancel()
      this.closeEditor()
      const { scrollLeft, scrollTop } = this.track
      this.buttons = new Map(view.spells.map(spell => [spell.name, spellButton(spell, gd, mobile ? 30 : DESKTOP_SLOT, () => this.hooks.tap(spell))]))
      this.track.replaceChildren(...this.orderedSpells().map(spell => this.buttons.get(spell.name)!))
      this.track.scrollTo(scrollLeft, scrollTop)
      const castIcon = gd ? commandTileId(gd, 'CMD_CAST_SPELL') : undefined
      this.drawerToggle.replaceChildren(castIcon === undefined ? spellbookLayoutGlyph() : tileCanvas(gd, [{ t: castIcon }], 1, 18))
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
    return this.prefs.rows * (mobile ? TOUCH_BUTTON_H : DESKTOP_SLOT) + (this.prefs.rows - 1) * ROW_GAP
  }

  private updateDrawerPosition() {
    if (!this.drawerSpace || !this.prefs.detached) return
    const { bounds, landscape, canvas } = this.drawerSpace
    const { direction, visibleCount } = this.prefs
    const slot = this.mobile ? TOUCH_BUTTON_H : DESKTOP_SLOT
    this.drawerPosition.place({
      anchorX: direction === 'Left' ? canvas.right - 60 : canvas.left + (canvas.right - canvas.left) * 0.65,
      top: Math.min(canvas.top + 72, canvas.bottom), bottom: canvas.bottom,
    }, bounds, landscape, { direction, span: visibleCount * (slot + ROW_GAP) + SETTINGS_SIZE, thickness: this.height(this.mobile) })
    this.updateVisibility()
  }

  private updateVisibility() {
    this.root.hidden = !this.view || this.prefs.detached
    this.drawer.hidden = !this.view || !this.prefs.detached || !this.drawerPosition.placed
    if (this.drawer.hidden) this.drawerPosition.cancel()
  }

  private setDrawerOpen(open: boolean) {
    if (!open) {
      this.reorder.cancel()
      if (this.drawerPanel.contains(document.activeElement)) this.drawerToggle.focus({ preventScroll: true })
    }
    this.drawerPanel.inert = !open
    this.drawerToggle.setAttribute('aria-expanded', String(open))
  }

  private orderedSpells() {
    const ranks = new Map(this.prefs.order.map((name, i) => [name, i]))
    return [...(this.view?.spells ?? [])].sort((a, b) => (ranks.get(a.name) ?? ranks.size) - (ranks.get(b.name) ?? ranks.size))
  }

  private applyPreferences() {
    const { detached, direction, rows, showKeys } = this.prefs
    const surface = detached ? this.drawer : this.root
    surface.style.setProperty('--spell-slot', (this.mobile ? TOUCH_BUTTON_H : DESKTOP_SLOT) + 'px')
    surface.style.setProperty('--spell-rows', String(rows))
    surface.style.setProperty('--spell-height', this.height(this.mobile) + 'px')
    surface.classList.toggle('spell-keys', showKeys)
    if (detached && this.track.parentElement !== this.drawerPanel) {
      this.drawerPanel.append(this.launcher, this.track)
    } else if (!detached && this.track.parentElement !== this.root) {
      this.closeDrawer()
      this.root.append(this.track, this.launcher)
    }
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
    Object.assign(this.prefs, change)
    this.reorder.enabled = !!this.view?.commands && !this.prefs.locked
    this.applyPreferences()
    if (change.order) {
      const ordered = this.orderedSpells().map(spell => this.buttons.get(spell.name)!)
      if (ordered.some((button, i) => button !== this.track.children[i])) this.track.append(...ordered)
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs)) } catch { /* Keep the session's layout. */ }
    this.hooks.changed()
  }

  private saveOrder(names: string[]) {
    // Keep slots for spells that belong to another character or are temporarily gone.
    const present = new Set(names)
    let next = 0
    const order = this.prefs.order.map(name => present.has(name) ? names[next++] : name)
    order.push(...names.slice(next))
    this.save({ order })
  }

  private edit() {
    const host = this.root.parentElement?.parentElement
    if (!host || !this.view?.commands || this.editing) return
    this.cancelDrag()
    this.hooks.edit()
    const preview = h('div', { class: 'spell-track spell-sortable', role: 'group', 'aria-label': 'Spell order' })
    let selected = this.orderedSpells()[0].name
    const status = h('div', { class: 'spell-position', 'aria-live': 'polite' })
    const earlier = h('button', { type: 'button', 'aria-label': 'Move spell earlier', title: 'Move spell earlier', onclick: () => step(-1) }, '←')
    const later = h('button', { type: 'button', 'aria-label': 'Move spell later', title: 'Move spell later', onclick: () => step(1) }, '→')
    const reset = h('button', { type: 'button', class: 'spell-reset', onclick: () => {
      this.save({ order: [] })
      preview.append(...this.orderedSpells().map(spell => tiles.get(spell.name)!))
      updateSelection()
    } }, 'Reset order')
    const tiles = new Map(this.orderedSpells().map(spell => [spell.name, spellButton(spell, this.gd, DESKTOP_SLOT, () => {
      selected = spell.name
      updateSelection()
    })]))
    preview.append(...tiles.values())

    const names = () => Array.from(preview.children, child => (child as HTMLElement).dataset.spell!)
    const updateSelection = () => {
      const index = names().indexOf(selected)
      for (const [name, button] of tiles) button.setAttribute('aria-pressed', String(name === selected))
      status.replaceChildren(h('strong', null, selected), h('span', null, `${index + 1} of ${tiles.size}`))
      earlier.disabled = index <= 0
      later.disabled = index === tiles.size - 1
      reset.disabled = this.prefs.order.length === 0
      const tile = tiles.get(selected)!
      const left = tile.offsetLeft
      const right = left + tile.offsetWidth - preview.clientWidth
      preview.scrollLeft = Math.max(right, Math.min(left, preview.scrollLeft))
    }
    const reorder = new SpellReorder(preview, (order, moved) => {
      selected = moved
      this.saveOrder(order)
      updateSelection()
    })
    const step = (direction: number) => {
      const index = names().indexOf(selected) + direction
      if (index < 0 || index >= tiles.size) return
      reorder.move(tiles.get(selected)!, index)
      this.saveOrder(names())
      updateSelection()
      if ((direction < 0 ? earlier : later).disabled) tiles.get(selected)?.focus({ preventScroll: true })
    }

    const dialog = h('dialog', { class: 'touch-layout-editor spell-layout-editor', 'aria-labelledby': 'spell-layout-title' })
    const refreshPreview = () => {
      dialog.style.setProperty('--spell-rows', String(this.prefs.rows))
      dialog.classList.toggle('spell-keys', this.prefs.showKeys)
      drawerOptions.hidden = !this.prefs.detached
      visibleLabel.textContent = this.prefs.direction === 'Up' || this.prefs.direction === 'Down' ? 'Visible spells per column' : 'Visible spells per row'
      updateSelection()
    }
    const rowChoice = (rows: 1 | 2) => {
      const input = h('input', { type: 'radio', name: 'spell-rows', value: rows })
      input.checked = this.prefs.rows === rows
      input.addEventListener('change', () => { this.save({ rows }); refreshPreview() })
      return h('label', null, input, rows === 1 ? 'One row' : 'Two rows')
    }
    const toggle = (field: 'showKeys' | 'locked' | 'detached', label: string) => {
      const input = h('input', { type: 'checkbox' })
      input.checked = this.prefs[field]
      input.addEventListener('change', () => { this.save({ [field]: input.checked }); refreshPreview() })
      return h('label', null, input, label)
    }
    const direction = h('select', null, ...SHORTCUT_DRAWER_DIRECTIONS.map(value => h('option', { value }, value)))
    direction.value = this.prefs.direction
    direction.addEventListener('change', () => { this.save({ direction: direction.value as ShortcutDrawerDirection }); refreshPreview() })
    const visibleCount = h('select', null, ...SHORTCUT_DRAWER_VISIBLE_COUNTS.map(value => h('option', { value }, value)))
    visibleCount.value = String(this.prefs.visibleCount)
    visibleCount.addEventListener('change', () => this.save({ visibleCount: Number(visibleCount.value) }))
    const visibleLabel = h('span')
    const drawerOptions = h('div', { class: 'spell-drawer-options' },
      h('label', null, 'Spell drawer direction', direction), h('label', null, visibleLabel, visibleCount))
    const detachedOnOpen = this.prefs.detached
    dialog.append(
      h('header', null, h('h2', { id: 'spell-layout-title' }, 'Spell layout'),
        h('button', { type: 'button', class: 'layout-close', 'aria-label': 'Close spell layout', onclick: () => this.closeEditor() }, '×')),
      h('div', { class: 'spell-layout-body' },
        h('fieldset', { class: 'spell-row-choices' }, h('legend', null, 'Shortcut rows'), rowChoice(1), rowChoice(2)),
        h('div', { class: 'spell-placement' }, toggle('detached', 'Detach spell bar'), drawerOptions),
        h('section', { 'aria-label': 'Arrange spells' },
          h('div', { class: 'spell-order-heading' }, h('h3', null, 'Spell order'), reset),
          preview,
          h('div', { class: 'spell-order-controls' }, status, earlier, later),
          h('p', { class: 'spell-order-help' }, 'Drag a spell, or select it and use the arrows. On touch screens, hold briefly before dragging.')),
        h('div', { class: 'spell-layout-options' }, toggle('showKeys', 'Show cast keys'), toggle('locked', 'Lock order on the spell bar'))),
      h('footer', null,
        h('button', { type: 'button', onclick: () => { this.closeEditor(); this.hooks.book() } }, 'Spellbook'),
        h('button', { type: 'button', class: 'spell-done', onclick: () => this.closeEditor() }, 'Done')),
    )
    this.editor = { dialog, reorder }
    dialog.addEventListener('close', () => {
      reorder.cancel()
      if (this.editor?.dialog === dialog) this.editor = undefined
      dialog.remove()
      if (this.view?.commands && detachedOnOpen !== this.prefs.detached) {
        (this.prefs.detached && this.drawerPanel.inert ? this.drawerToggle : this.launcher).focus({ preventScroll: true })
      }
    }, { once: true })
    host.append(dialog)
    dialog.showModal()
    refreshPreview()
  }
}
