import type { TouchCell } from './bindings'
import { h } from './dom'
import { MOBILE_GAP } from './grid/mobile'
import {
  defaultSettings, SHORTCUT_BACKGROUND_OPACITY, SHORTCUT_CONTENT_OPACITY, SHORTCUT_DRAWER_DIRECTIONS,
  SHORTCUT_DRAWER_VISIBLE_COUNTS, SHORTCUT_SIZE_PERCENT, SHORTCUT_SPACING, type Settings, type ShortcutDrawerDirection,
} from './settings'
import { TileReorder } from './tile-reorder'
import { editDrawerShortcut } from './touch-action-picker'
import { SLOT_CELLS } from './touch-arrangement'
import { layoutSlider } from './touch-layout-sizing'
import { shortcutDrawerAddButton, ShortcutDrawerPosition, showShortcutDrawerAdd, styleShortcutDrawer } from './touch-shortcut-drawer'
import { SHORTCUTS, showsQuiveredArt } from './touch-shortcuts'

const PREVIEW_INSET = 6
const VERTICAL_DRAG_ROOM = 40

export function touchDrawerEditor(
  host: HTMLElement, initial: Settings, shortcuts: readonly string[],
  renderTile: (button: HTMLElement, id: string, cell: TouchCell, hold?: string | null) => void,
) {
  const draft = { ...initial }
  let picked: HTMLButtonElement | undefined
  const tiles = new Map<string, { button: HTMLButtonElement; id: string }>()
  let nextTile = 0
  let picker: ReturnType<typeof editDrawerShortcut> | undefined

  const help = h('p', { id: 'drawer-order-help', class: 'spell-order-help' },
    'Drag tiles to reorder or drop them in the trash. On touch, hold before dragging. Select two tiles to swap.')
  const list = h('div', { class: 'shortcut-drawer-list', role: 'group', 'aria-label': 'Shortcut order', 'aria-describedby': help.id })
  const rail = h('div', { id: 'drawer-preview-rail', class: 'shortcut-drawer-panel' }, list)
  const toggle = h('button', {
    type: 'button', class: 'shortcut-drawer-toggle', 'aria-label': 'Preview shortcuts',
    title: 'Preview shortcuts', 'aria-description': 'Open or close the preview. Drag to move the toggle within the preview.',
    'aria-expanded': 'true', 'aria-controls': rail.id,
  })
  const add = shortcutDrawerAddButton()
  add.addEventListener('click', addShortcut)
  list.append(add)
  const trash = h('button', {
    type: 'button', class: 'drawer-preview-trash', disabled: true, 'aria-label': 'Remove shortcut',
    title: 'Drop a shortcut here, or select one and click to remove it',
    onclick: () => { if (picked) removeTile(picked) },
  }, h('span', { class: 'layout-trash-icon', 'aria-hidden': 'true' }))
  const preview = h('div', { class: 'shortcut-drawer drawer-preview', 'data-side': draft.shortcutDrawerDirection.toLowerCase() },
    toggle, rail, trash)
  const position = new ShortcutDrawerPosition(preview, toggle, () => {
    setPreviewOpen(rail.inert)
  }, null)

  function setPreviewOpen(open: boolean) {
    reorder.cancel()
    if (!open && rail.contains(document.activeElement)) toggle.focus({ preventScroll: true })
    rail.inert = !open
    add.disabled = !open
    toggle.setAttribute('aria-expanded', String(open))
    picked = undefined
    updateSelection()
  }

  let geometry = styleShortcutDrawer(preview, draft)
  const previewResize = new ResizeObserver(placePreview)
  previewResize.observe(preview)

  const previewSection = h('section', { class: 'drawer-editor-preview' },
    h('h3', null, 'Preview'), help, preview,
    h('p', { class: 'drawer-editor-reminder' }, 'In game, hold a shortcut to change or unmap it.'))

  const direction = h('select', null, ...SHORTCUT_DRAWER_DIRECTIONS.map(value => h('option', { value }, value)))
  const visibleHelp = h('p', { id: 'drawer-visible-buttons-help', class: 'drawer-editor-reminder' },
    'Scroll the drawer to see more buttons.')
  const visibleCount = h('select', { 'aria-describedby': visibleHelp.id },
    ...SHORTCUT_DRAWER_VISIBLE_COUNTS.map(value => h('option', { value }, String(value))))
  const showAdd = h('input', { type: 'checkbox' })
  const hideToggleHelp = h('p', { id: 'drawer-hide-toggle-help', class: 'drawer-editor-reminder' },
    'The drawer stays open and can’t be dragged. Reopen Edit touch layout and turn this option off to show the toggle again.')
  const hideToggle = h('input', { type: 'checkbox', 'aria-describedby': hideToggleHelp.id })
  hideToggle.addEventListener('change', () => {
    draft.shortcutDrawerHideToggle = hideToggle.checked
    refreshPreview()
  })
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
    updateAddVisibility()
  })
  const sliders = ([
    ['shortcutDrawerToggleSize', 'Toggle size', SHORTCUT_SIZE_PERCENT, '%'],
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
    'shortcutDrawerDirection', 'shortcutDrawerVisibleCount', 'shortcutDrawerShowAdd', 'shortcutDrawerHideToggle',
    ...sliders.map(({ key }) => key),
  ] as const
  const valuesFrom = (settings: Settings) => Object.fromEntries(keys.map(key => [key, settings[key]]))
  const controls = h('div', { class: 'drawer-editor-controls' },
    h('label', null, 'Direction', direction),
    h('label', null, 'Visible buttons', visibleCount),
    visibleHelp,
    h('label', { class: 'drawer-show-add' }, showAdd, 'Always show Add'),
    h('label', { class: 'drawer-show-add' }, hideToggle, 'Hide open/close toggle'),
    hideToggleHelp,
    sliders.map(({ slider }) => slider.element),
    h('button', { type: 'button', class: 'layout-reset', onclick: () => {
      Object.assign(draft, valuesFrom(defaultSettings))
      syncControls()
    } }, 'Reset to defaults'))
  const panel = h('div', { class: 'layout-drawer-options', id: 'touch-layout-drawer', hidden: true }, previewSection, controls)

  const reorder = new TileReorder(list, 'data-shortcut-index', () => {
    picked = undefined
    updateSelection()
  }, panel, { target: trash, remove: key => removeTile(tiles.get(key)!.button) })

  function order() {
    return Array.from(list.querySelectorAll<HTMLButtonElement>('[data-shortcut-index]'))
  }

  function updateSelection() {
    for (const { button } of tiles.values()) button.setAttribute('aria-pressed', String(button === picked))
    trash.disabled = !picked || rail.inert
  }

  function updateAddVisibility() {
    add.hidden = !showShortcutDrawerAdd(draft, tiles.size)
  }

  function paintTile(tile: HTMLButtonElement, id: string) {
    renderTile(tile, id, SLOT_CELLS[0], null)
    tile.classList.add('drawer-shortcut')
    tile.setAttribute('aria-label', SHORTCUTS.get(id)!.label)
  }

  function appendTile(id: string) {
    const key = String(nextTile++)
    const tile = h('button', {
      type: 'button', 'data-shortcut-index': key, onclick: () => {
        if (picked && picked !== tile) reorder.swap(picked, tile)
        else {
          picked = picked === tile ? undefined : tile
          updateSelection()
        }
      },
    })
    paintTile(tile, id)
    tiles.set(key, { button: tile, id })
    list.insertBefore(tile, add)
    return tile
  }

  function removeTile(tile: HTMLButtonElement) {
    const restoreFocus = document.activeElement === tile || document.activeElement === trash
    tiles.delete(tile.dataset.shortcutIndex!)
    tile.remove()
    updateAddVisibility()
    picked = undefined
    updateSelection()
    if (restoreFocus) (order()[0] ?? (toggle.hidden ? add : toggle)).focus({ preventScroll: true })
  }

  function addShortcut() {
    reorder.cancel()
    const sample = h('span')
    const opened = editDrawerShortcut(host, null, null, id => {
      renderTile(sample, id, SLOT_CELLS[0], null)
      return sample.querySelector('canvas')
    }, id => {
      if (id === null) return
      const tile = appendTile(id)
      updateAddVisibility()
      picked = undefined
      updateSelection()
      opened.dialog.addEventListener('close', () => tile.focus(), { once: true })
    })
    picker = opened
    opened.dialog.addEventListener('close', () => { if (picker === opened) picker = undefined }, { once: true })
  }

  function refreshPreview() {
    reorder.cancel()
    updateAddVisibility()
    position.setToggleHidden(draft.shortcutDrawerHideToggle)
    if (toggle.hidden && rail.inert) setPreviewOpen(true)
    geometry = styleShortcutDrawer(preview, draft)
    const { direction } = geometry
    const vertical = direction === 'Up' || direction === 'Down'
    const minHeight = vertical ? geometry.span + PREVIEW_INSET * 2 + MOBILE_GAP + VERTICAL_DRAG_ROOM : 0
    preview.style.setProperty('--drawer-preview-rail-height', minHeight + 'px')
    if (reorder.direction !== direction) {
      reorder.direction = direction
      list.scrollTo(0, 0)
    }
    placePreview()
  }

  function placePreview() {
    const { clientWidth: width, clientHeight: height } = preview
    if (!width || !height) return
    const frame = {
      left: PREVIEW_INSET, right: width - trash.offsetWidth - PREVIEW_INSET * 2,
      top: PREVIEW_INSET, bottom: height - PREVIEW_INSET,
    }
    const horizontalOffset = Math.min(geometry.span, frame.right - frame.left) / 2
    const centerX = (frame.right + frame.left) / 2
    const anchorX = centerX + (geometry.direction === 'Left' ? horizontalOffset : geometry.direction === 'Right' ? -horizontalOffset : 0)
    position.place({ anchorX, top: frame.top, bottom: frame.bottom }, frame, false, { ...geometry, fitVerticalRail: true })
  }

  function syncControls() {
    direction.value = draft.shortcutDrawerDirection
    visibleCount.value = String(draft.shortcutDrawerVisibleCount)
    showAdd.checked = draft.shortcutDrawerShowAdd
    hideToggle.checked = draft.shortcutDrawerHideToggle
    for (const { key, slider } of sliders) slider.set(draft[key])
    refreshPreview()
  }

  shortcuts.forEach(appendTile)
  updateSelection()
  syncControls()

  return {
    panel,
    cancelDrag() {
      reorder.cancel()
      position.cancel()
    },
    disconnect: () => previewResize.disconnect(),
    closePicker() { if (picker?.dialog.open) picker.dialog.close() },
    apply(settings: Settings) {
      const changed = keys.filter(key => draft[key] !== initial[key])
      Object.assign(settings, Object.fromEntries(changed.map(key => [key, draft[key]])))
      return changed.length > 0
    },
    editedOrder() {
      const ids = order().map(tile => tiles.get(tile.dataset.shortcutIndex!)!.id)
      return ids.length === shortcuts.length && ids.every((id, index) => id === shortcuts[index]) ? undefined : ids
    },
    refreshQuiveredArt() {
      if (!panel.hidden) {
        for (const { button, id } of tiles.values()) if (showsQuiveredArt(id)) paintTile(button, id)
      }
      picker?.refreshQuiveredArt()
    },
  }
}
