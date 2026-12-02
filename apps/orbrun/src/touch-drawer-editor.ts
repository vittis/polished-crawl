import type { TouchCell } from './bindings'
import { h } from './dom'
import {
  defaultSettings, SHORTCUT_BACKGROUND_OPACITY, SHORTCUT_CONTENT_OPACITY, SHORTCUT_DRAWER_DIRECTIONS,
  SHORTCUT_DRAWER_VISIBLE_COUNTS, SHORTCUT_SIZE_PERCENT, SHORTCUT_SPACING, type Settings, type ShortcutDrawerDirection,
} from './settings'
import { TileReorder } from './tile-reorder'
import { SLOT_CELLS } from './touch-arrangement'
import { layoutSlider } from './touch-layout-sizing'
import { ShortcutDrawerPosition, styleShortcutDrawer } from './touch-shortcut-drawer'
import { SHORTCUTS, showsQuiveredArt } from './touch-shortcuts'

export function touchDrawerEditor(
  initial: Settings, shortcuts: readonly string[],
  renderTile: (button: HTMLElement, id: string, cell: TouchCell, hold?: string | null) => void,
) {
  const draft = { ...initial }
  let picked: HTMLButtonElement | undefined

  const help = h('p', { id: 'drawer-order-help', class: 'spell-order-help' },
    shortcuts.length
      ? 'Drag to move the toggle or reorder tiles. Hold a tile before dragging on touch, or select two to swap.'
      : 'No shortcuts assigned. Drag the toggle to try its placement.')
  const list = h('div', { class: 'shortcut-drawer-list', role: 'group', 'aria-label': 'Shortcut order', 'aria-describedby': help.id })
  const rail = h('div', { id: 'drawer-preview-rail', class: 'shortcut-drawer-panel' }, list)
  const toggle = h('button', {
    type: 'button', class: 'shortcut-drawer-toggle', 'aria-label': 'Preview shortcuts',
    title: 'Preview shortcuts', 'aria-description': 'Open or close the preview. Drag to move the toggle within the preview.',
    'aria-expanded': 'true', 'aria-controls': rail.id,
  })
  const preview = h('div', { class: 'shortcut-drawer drawer-preview', 'data-side': draft.shortcutDrawerDirection.toLowerCase() }, toggle, rail)
  const position = new ShortcutDrawerPosition(preview, toggle, () => {
    reorder.cancel()
    const open = rail.inert
    if (!open && rail.contains(document.activeElement)) toggle.focus({ preventScroll: true })
    rail.inert = !open
    toggle.setAttribute('aria-expanded', String(open))
    picked = undefined
    updateSelection()
  }, null)
  let geometry = styleShortcutDrawer(preview, draft)
  const previewResize = new ResizeObserver(placePreview)
  previewResize.observe(preview)

  const previewSection = h('section', { class: 'drawer-editor-preview' },
    h('h3', null, 'Preview'), help, preview)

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
  showAdd.addEventListener('change', () => { draft.shortcutDrawerShowAdd = showAdd.checked })
  const sliders = ([
    ['shortcutDrawerSize', 'Button size', SHORTCUT_SIZE_PERCENT, '%'],
    ['shortcutDrawerSpacing', 'Spacing', SHORTCUT_SPACING, ' px'],
    ['shortcutDrawerBackgroundOpacity', 'Background opacity', SHORTCUT_BACKGROUND_OPACITY, '%'],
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
    h('label', null, 'Direction', direction),
    h('label', null, 'Visible buttons', visibleCount),
    h('label', { class: 'drawer-show-add' }, showAdd, 'Show Add in game'),
    sliders.map(({ slider }) => slider.element),
    h('button', { type: 'button', class: 'layout-reset', onclick: () => {
      Object.assign(draft, valuesFrom(defaultSettings))
      syncControls()
    } }, 'Reset to defaults'))
  const panel = h('div', { class: 'layout-drawer-options', id: 'touch-layout-drawer', hidden: true }, previewSection, controls)

  const reorder = new TileReorder(list, 'data-shortcut-index', () => {
    picked = undefined
    updateSelection()
  }, panel)

  function order() {
    return Array.from(list.querySelectorAll<HTMLButtonElement>('[data-shortcut-index]'))
  }

  function updateSelection() {
    for (const tile of tiles) tile.setAttribute('aria-pressed', String(tile === picked))
  }

  function paintTile(tile: HTMLButtonElement, id: string) {
    renderTile(tile, id, SLOT_CELLS[0], null)
    tile.classList.add('drawer-shortcut')
    tile.setAttribute('aria-label', SHORTCUTS.get(id)!.label)
  }

  const tiles = shortcuts.map((id, index) => {
    const tile = h('button', {
      type: 'button', 'data-shortcut-index': index, disabled: shortcuts.length < 2, onclick: () => {
        if (picked && picked !== tile) reorder.swap(picked, tile)
        else {
          picked = picked === tile ? undefined : tile
          updateSelection()
        }
      },
    })
    paintTile(tile, id)
    return tile
  })

  function refreshPreview() {
    reorder.cancel()
    geometry = styleShortcutDrawer(preview, draft)
    const { direction } = geometry
    if (reorder.direction !== direction) {
      reorder.direction = direction
      list.scrollTo(0, 0)
    }
    placePreview()
  }

  function placePreview() {
    const { clientWidth: width, clientHeight: height } = preview
    if (!width || !height) return
    const frame = { left: 6, right: width - 6, top: 6, bottom: height - 6 }
    const horizontalOffset = Math.min(geometry.span, width) / 2
    const anchorX = width / 2 + (geometry.direction === 'Left' ? horizontalOffset : geometry.direction === 'Right' ? -horizontalOffset : 0)
    position.place({ anchorX, top: frame.top, bottom: frame.bottom }, frame, false, geometry)
  }

  function syncControls() {
    direction.value = draft.shortcutDrawerDirection
    visibleCount.value = String(draft.shortcutDrawerVisibleCount)
    showAdd.checked = draft.shortcutDrawerShowAdd
    for (const { key, slider } of sliders) slider.set(draft[key])
    refreshPreview()
  }

  list.append(...tiles)
  updateSelection()
  syncControls()

  return {
    panel,
    cancelDrag() {
      reorder.cancel()
      position.cancel()
    },
    disconnect: () => previewResize.disconnect(),
    apply(settings: Settings) {
      const changed = keys.filter(key => draft[key] !== initial[key])
      Object.assign(settings, Object.fromEntries(changed.map(key => [key, draft[key]])))
      return changed.length > 0
    },
    editedOrder() {
      const ids = order().map(tile => shortcuts[Number(tile.dataset.shortcutIndex)])
      return ids.every((id, index) => id === shortcuts[index]) ? undefined : ids
    },
    refreshQuiveredArt() {
      if (!panel.hidden) shortcuts.forEach((id, index) => { if (showsQuiveredArt(id)) paintTile(tiles[index], id) })
    },
  }
}
