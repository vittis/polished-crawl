import type { TouchCell } from './bindings'
import { h } from './dom'
import {
  defaultSettings, SHORTCUT_BACKGROUND_OPACITY, SHORTCUT_CONTENT_OPACITY, SHORTCUT_DRAWER_DIRECTIONS,
  SHORTCUT_DRAWER_VISIBLE_COUNTS, SHORTCUT_SIZE_PERCENT, SHORTCUT_SPACING, type Settings, type ShortcutDrawerDirection,
} from './settings'
import { TileReorder } from './tile-reorder'
import { editDrawerShortcut } from './touch-action-picker'
import { SLOT_CELLS } from './touch-arrangement'
import { layoutSlider } from './touch-layout-sizing'
import { shortcutDrawerAddButton, styleShortcutDrawer } from './touch-shortcut-drawer'
import { SHORTCUTS, showsQuiveredArt } from './touch-shortcuts'

export function touchDrawerEditor(
  host: HTMLElement, initial: Settings, shortcuts: readonly string[],
  renderTile: (button: HTMLElement, id: string, cell: TouchCell, hold?: string | null) => void,
) {
  const draft = { ...initial }
  const actions = [...shortcuts]
  const tiles: HTMLButtonElement[] = []
  let picked: HTMLButtonElement | undefined
  let inspected: HTMLButtonElement | undefined
  let picker: ReturnType<typeof editDrawerShortcut> | undefined

  const help = h('p', { id: 'drawer-order-help', class: 'spell-order-help' },
    'Drag to reorder or select two to swap. On touch, hold before dragging.')
  const status = h('div', { class: 'spell-position', 'aria-live': 'polite' })
  const list = h('div', { class: 'shortcut-drawer-list', role: 'group', 'aria-label': 'Shortcut order', 'aria-describedby': help.id })
  const preview = h('div', { class: 'shortcut-drawer drawer-preview' }, list)
  const add = shortcutDrawerAddButton()
  const previewAdd = h('button', {
    type: 'button', class: 'drawer-editor-add', 'aria-haspopup': 'dialog', onclick: addShortcut,
  }, 'Add shortcut')
  add.addEventListener('click', addShortcut)

  const previewSection = h('section', { class: 'drawer-editor-preview' },
    h('h3', null, 'Drawer preview'), help, preview, status, previewAdd)

  const direction = h('select', null, ...SHORTCUT_DRAWER_DIRECTIONS.map(value => h('option', { value }, value)))
  const visibleCount = h('select', null, ...SHORTCUT_DRAWER_VISIBLE_COUNTS.map(value => h('option', { value }, String(value))))
  const showAdd = h('input', { type: 'checkbox' })
  direction.addEventListener('change', () => {
    draft.shortcutDrawerDirection = direction.value as ShortcutDrawerDirection
    refreshPreview()
  })
  visibleCount.addEventListener('change', () => {
    draft.shortcutDrawerVisibleCount = Number(visibleCount.value)
    refreshPreview()
  })
  showAdd.addEventListener('change', () => {
    draft.shortcutDrawerShowAdd = showAdd.checked
    refreshPreview()
  })
  const sliders = ([
    ['shortcutDrawerSize', 'Drawer button size', SHORTCUT_SIZE_PERCENT, '%'],
    ['shortcutDrawerSpacing', 'Drawer button spacing', SHORTCUT_SPACING, ' px'],
    ['shortcutDrawerBackgroundOpacity', 'Button background opacity', SHORTCUT_BACKGROUND_OPACITY, '%'],
    ['shortcutDrawerContentOpacity', 'Icon and text opacity', SHORTCUT_CONTENT_OPACITY, '%'],
  ] as const).map(([key, label, range, unit]) => ({
    key, slider: layoutSlider(label, range, initial[key], unit, value => {
      draft[key] = value
      refreshPreview()
    }),
  }))
  const keys = [
    'shortcutDrawerDirection', 'shortcutDrawerVisibleCount', 'shortcutDrawerShowAdd', ...sliders.map(({ key }) => key),
  ] as const
  const valuesFrom = (settings: Settings) => Object.fromEntries(keys.map(key => [key, settings[key]]))
  const controls = h('div', { class: 'drawer-editor-controls' },
    h('label', null, 'Shortcut drawer direction', direction),
    h('label', null, 'Visible shortcut buttons', visibleCount),
    h('label', { class: 'drawer-show-add' }, showAdd, 'Show Add button in game'),
    sliders.map(({ slider }) => slider.element),
    h('button', { type: 'button', class: 'layout-reset', onclick: () => {
      Object.assign(draft, valuesFrom(defaultSettings))
      syncControls()
    } }, 'Reset to defaults'))
  const panel = h('div', { class: 'layout-drawer-options', id: 'touch-layout-drawer', hidden: true }, previewSection, controls)

  const reorder = new TileReorder(list, 'data-shortcut-index', (_order, moved) => {
    inspected = tiles[Number(moved)]
    picked = undefined
    updateSelection()
  }, panel)

  function order() {
    return Array.from(list.querySelectorAll<HTMLButtonElement>('[data-shortcut-index]'))
  }

  function updateSelection() {
    const ordered = order()
    for (const tile of tiles) tile.setAttribute('aria-pressed', String(tile === picked))
    const label = inspected?.getAttribute('aria-label')
    const detail = picked ? 'Choose a shortcut to swap with' : (inspected ? `${ordered.indexOf(inspected) + 1} of ${tiles.length}` : '')
    help.hidden = tiles.length < 2
    status.replaceChildren(label ? h('strong', null, label) : 'No shortcuts yet', detail ? h('span', null, detail) : '')
  }

  function paintTile(tile: HTMLButtonElement, id: string) {
    renderTile(tile, id, SLOT_CELLS[0], null)
    tile.classList.add('drawer-shortcut')
    tile.setAttribute('aria-label', SHORTCUTS.get(id)!.label)
    tile.title = SHORTCUTS.get(id)!.label
  }

  function appendTile(id: string, index: number) {
    const tile = h('button', {
      type: 'button', 'data-shortcut-index': index, onclick: () => {
        if (picked && picked !== tile) reorder.swap(picked, tile)
        else {
          inspected = tile
          picked = picked === tile || tiles.length < 2 ? undefined : tile
          updateSelection()
        }
      },
    })
    paintTile(tile, id)
    tiles.push(tile)
    list.insertBefore(tile, add)
    return tile
  }

  function addShortcut() {
    reorder.cancel()
    const sample = h('span')
    picker = editDrawerShortcut(host, null, null, id => {
      renderTile(sample, id, SLOT_CELLS[0], null)
      return sample.querySelector('canvas')
    }, id => {
      if (id === null) return
      const tile = appendTile(id, actions.push(id) - 1)
      inspected = tile
      picked = undefined
      updateSelection()
      refreshPreview()
      picker?.dialog.addEventListener('close', () => tile.focus(), { once: true })
    })
    picker.dialog.addEventListener('close', () => { picker = undefined }, { once: true })
  }

  function refreshPreview() {
    reorder.cancel()
    const { direction, span } = styleShortcutDrawer(preview, draft)
    if (reorder.direction !== direction) {
      reorder.direction = direction
      list.scrollTo(0, 0)
    }
    preview.dataset.side = direction.toLowerCase()
    preview.style.setProperty('--drawer-list-span', span + 'px')
    preview.hidden = !tiles.length && !draft.shortcutDrawerShowAdd
    add.hidden = !draft.shortcutDrawerShowAdd
    previewAdd.hidden = draft.shortcutDrawerShowAdd
  }

  function syncControls() {
    direction.value = draft.shortcutDrawerDirection
    visibleCount.value = String(draft.shortcutDrawerVisibleCount)
    showAdd.checked = draft.shortcutDrawerShowAdd
    for (const { key, slider } of sliders) slider.set(draft[key])
    refreshPreview()
  }

  list.append(add)
  actions.forEach(appendTile)
  inspected = tiles[0]
  updateSelection()
  syncControls()

  return {
    panel,
    cancelDrag: () => reorder.cancel(),
    closePicker() { if (picker?.dialog.open) picker.dialog.close() },
    apply(settings: Settings) {
      const changed = keys.filter(key => draft[key] !== initial[key])
      Object.assign(settings, Object.fromEntries(changed.map(key => [key, draft[key]])))
      return changed.length > 0
    },
    editedOrder() {
      const ids = order().map(tile => actions[Number(tile.dataset.shortcutIndex)])
      return ids.length === shortcuts.length && ids.every((id, index) => id === shortcuts[index]) ? undefined : ids
    },
    refreshQuiveredArt() {
      if (!panel.hidden) actions.forEach((id, index) => { if (showsQuiveredArt(id)) paintTile(tiles[index], id) })
      picker?.refreshQuiveredArt()
    },
  }
}
