import type { GameState } from '@orbrun/webtiles'
import type { TouchControlSpace, TouchPanelPreview } from './grid/mobile'
import type { TouchCell } from './bindings'
import { touchLayoutSizing } from './touch-layout-sizing'
import { touchLayoutPanels } from './touch-layout-panels'
import { showTouchActionDialog, touchActionPicker } from './touch-action-picker'
import { h } from './dom'
import { controlText } from './i18n/controls'
import { shellText as tr } from './i18n/shell'
import { getSettings, saveSettings } from './settings'
import { touchDrawerEditor } from './touch-drawer-editor'
import { spellLayoutPanel } from './spell-layout'
import { ARRANGEMENTS, SLOT_CELLS, TILE_POSITIONS, type Arrangement } from './touch-arrangement'
import { BUILTIN_PRESETS, defaultShortcutHold, deleteTouchPreset, loadDrawerShortcuts, SHORTCUTS, sameTouchLayout, shortcutHold, showsQuiveredArt, loadTouchPresets, saveTouchPreset, type TouchLayout } from './touch-shortcuts'

const TIP_DISMISSED_KEY = 'orbrun.touch-layout-tip-dismissed'
const LAST_TAB_KEY = 'orbrun.touch-layout-tab'
const TOUCH_LAYOUT_TABS = ['Tiles', 'Size', 'Drawer', 'Spells', 'Panels'] as const
let tipDismissedForPage = false
let lastTab: TouchLayoutTab = 'Tiles'

function tipDismissed() {
  try { return tipDismissedForPage || localStorage.getItem(TIP_DISMISSED_KEY) === '1' }
  catch { return tipDismissedForPage }
}

export type TouchLayoutTab = typeof TOUCH_LAYOUT_TABS[number]

function restoreTab() {
  try {
    const stored = localStorage.getItem(LAST_TAB_KEY)
    return TOUCH_LAYOUT_TABS.find(tab => tab === stored) ?? lastTab
  } catch { return lastTab }
}

/** Keep edits in the dialog until it closes. */
export function editTouchLayout(
  host: HTMLElement, current: TouchLayout, renderTile: (button: HTMLElement, id: string, cell: TouchCell, hold?: string | null) => void,
  controlSpace: () => TouchControlSpace | undefined, save: (layout: TouchLayout, settingsChanged: boolean, drawerOrder?: string[]) => void,
  { initialTab = restoreTab(), spells = spellLayoutPanel(), drawerShortcuts = loadDrawerShortcuts(), panelState, panelLayout, panelPortrait }: {
    initialTab?: TouchLayoutTab; spells?: ReturnType<typeof spellLayoutPanel>; panelState?: () => GameState | undefined
    panelLayout?: TouchPanelPreview; panelPortrait?: HTMLCanvasElement; drawerShortcuts?: readonly string[]
  } = {},
) {
  let activeTab = initialTab
  const draft = [...current.slots]
  let holds = { ...current.holds }
  let arrangement = current.arrangement
  const snapshot = (): TouchLayout => ({ slots: [...draft], arrangement, ...(Object.keys(holds).length && { holds: { ...holds } }) })
  let selected = 0
  let editingHold = false
  const selectedHold = () => shortcutHold({ slots: draft, arrangement, holds }, selected)
  const dialog = h('dialog', { class: 'touch-layout-editor', 'aria-label': tr('Edit touch layout') })
  const preview = h('div', { class: 'layout-preview', role: 'group', 'aria-label': tr('Button positions') })
  const quiverSample = h('span')
  const picker = touchActionPicker(() => {
    const pinned = TILE_POSITIONS[arrangement].map(p => draft[p.index])
    const hold = selectedHold()
    if (editingHold && hold && !pinned.includes(hold)) pinned.push(hold)
    return { selected: editingHold ? hold : draft[selected], pinned, pinnedGroup: 'On your layout',
      swap: !editingHold, clearLabel: editingHold ? 'No hold action' : undefined }
  }, id => {
    renderTile(quiverSample, id, SLOT_CELLS[selected], null)
    return quiverSample.querySelector('canvas')
  }, id => {
    const from = id === null ? -1 : draft.indexOf(id)
    if (editingHold) setHold(selected, id === defaultShortcutHold(draft[selected]) ? undefined : id)
    else if (from >= 0) swapSlots(from, selected)
    else if (id) draft[selected] = id
    refresh()
    const target = editingHold ? holdToggle.button : slotButtons[selected]
    target.focus({ preventScroll: true })
  })
  function actionToggle(hold: boolean) {
    const value = h('span', { class: 'assignment-value' })
    const icon = h('span', { class: 'assignment-icon' })
    const label = tr(hold ? 'Hold action' : 'Tap action')
    const button = h('button', { type: 'button', 'aria-label': label, onclick: () => {
      if (editingHold === hold) return
      editingHold = hold
      picker.clearSearch()
      refresh()
    } }, icon, label, value)
    return { button, value, icon }
  }
  const tapToggle = actionToggle(false)
  const holdToggle = actionToggle(true)
  const assignments = h('div', { class: 'layout-assignments', role: 'group', 'aria-label': tr('Selected tile actions') }, tapToggle.button, holdToggle.button)
  const status = h('p', { class: 'preset-status', role: 'status' })
  let savedPresets = loadTouchPresets()
  const choices = () => [
    ...BUILTIN_PRESETS.map(preset => ({ value: preset.name, preset })),
    ...savedPresets.map(preset => ({ value: 'personal:' + preset.name, preset })),
  ]
  const presetSelect = h('select', { 'aria-label': tr('Layout preset') })
  const nameInput = h('input', { type: 'text', placeholder: tr('Preset name'), 'aria-label': tr('Preset name'), autocomplete: 'off', maxlength: 48 })
  const presetError = h('p', { class: 'preset-error', role: 'alert', hidden: true })
  const nameForm = h('form', { class: 'preset-row', hidden: true }, nameInput,
    h('button', { type: 'submit' }, tr('Save preset')),
    h('button', { type: 'button', 'aria-label': tr('Cancel naming preset'), onclick: () => finishNaming() }, '×'))
  const saveAs = h('button', { type: 'button', onclick: () => {
    showNaming(true)
    nameInput.value = ''
    nameInput.focus()
  } }, tr('Save as preset…'))
  const remove = h('button', { type: 'button', class: 'preset-delete', title: tr('Delete saved preset'), 'aria-label': tr('Delete saved preset'), onclick: () => {
    const name = savedPresets.find(p => 'personal:' + p.name === presetSelect.value)?.name
    if (!name) return
    if (!window.confirm(tr(`Delete the saved preset “${name}”?`))) return
    try {
      deleteTouchPreset(name)
      savedPresets = loadTouchPresets()
      populatePresets()
      refresh()
      status.textContent = tr(`Deleted preset “${name}”.`)
      presetSelect.focus()
    } catch (error) {
      presetError.textContent = tr((error as Error).message)
      presetError.hidden = false
    }
  } }, h('span', { 'aria-hidden': 'true', class: 'layout-trash-icon' }))
  const presetRow = h('div', { class: 'preset-row' }, h('label', null, tr('Preset'), presetSelect), saveAs, remove)

  function showNaming(naming: boolean) {
    nameForm.hidden = !naming
    presetRow.hidden = naming
  }
  function finishNaming() {
    showNaming(false)
    presetError.hidden = true
    const nextFocus = saveAs.hidden ? presetSelect : saveAs
    nextFocus.focus({ preventScroll: true })
  }
  function populatePresets() {
    const group = (label: string, items: typeof savedPresets, prefix = '') => h('optgroup', { label: tr(label) },
      items.map(p => h('option', { value: prefix + p.name }, prefix ? p.name : tr(p.name))))
    presetSelect.replaceChildren(h('option', { value: '', disabled: true }, tr('Custom layout')),
      group('Built-in', [...BUILTIN_PRESETS]))
    if (savedPresets.length) presetSelect.append(group('My presets', savedPresets, 'personal:'))
  }
  function applyLayout(layout: TouchLayout) {
    draft.splice(0, draft.length, ...layout.slots)
    holds = { ...layout.holds }
    arrangement = layout.arrangement
    showPositions()
    picker.clearSearch()
    refresh()
  }
  presetSelect.addEventListener('change', () => {
    const choice = choices().find(p => p.value === presetSelect.value)
    if (choice) applyLayout(choice.preset)
  })
  nameForm.addEventListener('submit', ev => {
    ev.preventDefault()
    try {
      const saved = saveTouchPreset(nameInput.value, snapshot())
      savedPresets = loadTouchPresets()
      populatePresets()
      presetSelect.value = 'personal:' + saved.name
      refresh()
      status.textContent = tr(`Saved preset “${saved.name}”.`)
    } catch (error) {
      presetError.textContent = tr((error as Error).message)
      presetError.hidden = false
      nameInput.focus()
    }
  })
  dialog.addEventListener('cancel', ev => {
    ev.preventDefault()
    if (nameForm.hidden) close()
    else finishNaming()
  })
  populatePresets()
  const slotButtons = SLOT_CELLS.map((_, i) => h('button', { type: 'button', class: 'tb', onclick: () => {
    selected = i
    picker.clearSearch()
    refresh()
  }}))
  const patterns = h('div', { class: 'tile-patterns', role: 'group', 'aria-label': tr('Tile arrangement') })
  for (const shape of Object.keys(ARRANGEMENTS) as Arrangement[]) {
    const diagram = h('span', { class: 'pattern-diagram', 'aria-hidden': 'true' })
    for (const p of TILE_POSITIONS[shape]) diagram.append(h('i', { style: { gridArea: area(p) } }))
    patterns.append(h('button', { type: 'button', 'data-shape': shape, 'aria-label': tr(ARRANGEMENTS[shape]), title: tr(ARRANGEMENTS[shape]), onclick: () => {
      arrangement = shape
      showPositions()
      refresh()
    } }, diagram))
  }
  function area(p: { row: number; col: number; size: number }) {
    return p.row + ' / ' + p.col + ' / span ' + p.size + ' / span ' + p.size
  }
  function showPositions() {
    const positions = TILE_POSITIONS[arrangement]
    if (!positions.some(p => p.index === selected)) selected = selected <= 8 ? 4 : 5
    preview.replaceChildren(...positions.map(p => {
      const button = slotButtons[p.index]
      button.style.gridArea = area(p)
      return button
    }))
    for (const button of patterns.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.shape === arrangement))
  }
  showPositions()

  // Tapping works one-handed. Dragging swaps slots directly without visiting the list.
  let drag: { from: number; pointer: number; x: number; y: number; moved: boolean } | null = null
  function dropIndex(ev: PointerEvent) {
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('button')
    return slotButtons.findIndex(b => b === hit)
  }
  let suppressClick = false
  function swapSlots(from: number, to: number) {
    const tap = draft[from]
    const hold = holds[from]
    draft[from] = draft[to]
    draft[to] = tap
    setHold(from, holds[to])
    setHold(to, hold)
  }
  function setHold(index: number, id: string | null | undefined) {
    if (id === undefined) delete holds[index]
    else holds[index] = id
  }
  preview.addEventListener('pointerdown', ev => {
    const from = slotButtons.indexOf((ev.target as Element).closest('button')!)
    if (from < 0 || drag || ev.button !== 0) return
    suppressClick = false
    drag = { from, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false }
    slotButtons[from].setPointerCapture(ev.pointerId)
  })
  preview.addEventListener('pointermove', ev => {
    if (!drag || drag.pointer !== ev.pointerId) return
    if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 6) drag.moved = true
    if (!drag.moved) return
    const to = dropIndex(ev)
    const from = drag.from
    slotButtons.forEach((button, i) => button.classList.toggle('drop-target', i === to && i !== from))
  })
  preview.addEventListener('click', ev => {
    if (suppressClick && ev.detail) ev.stopImmediatePropagation()
    suppressClick = false
  }, true)
  function endDrag(ev: PointerEvent) {
    if (!drag || drag.pointer !== ev.pointerId) return
    const { from, moved } = drag
    drag = null
    suppressClick = moved
    slotButtons.forEach(button => button.classList.remove('drop-target'))
    if (!moved || ev.type !== 'pointerup') return
    const to = dropIndex(ev)
    if (to < 0 || to === from) return
    swapSlots(from, to)
    selected = to
    picker.clearSearch()
    refresh()
    slotButtons[to].focus({ preventScroll: true })
  }
  preview.addEventListener('pointerup', endDrag)
  preview.addEventListener('pointercancel', endDrag)
  preview.addEventListener('lostpointercapture', endDrag)

  function paintSlots(include: (id: string) => boolean = () => true) {
    TILE_POSITIONS[arrangement].forEach(({ index: i, label, size }) => {
      if (!include(draft[i])) return
      const button = slotButtons[i]
      const s = SHORTCUTS.get(draft[i])!
      renderTile(button, s.id, SLOT_CELLS[i], holds[i])
      button.classList.toggle('primary-slot', size > 1)
      button.setAttribute('aria-pressed', String(i === selected))
      button.setAttribute('aria-label', tr(label) + ', ' + controlText(s.label))
    })
  }
  function refresh() {
    const layout = snapshot()
    const matches = choices().filter(({ preset }) => sameTouchLayout(preset, layout))
    saveAs.hidden = matches.length > 0
    if (saveAs.hidden && !nameForm.hidden) finishNaming()
    if (!matches.some(p => p.value === presetSelect.value)) presetSelect.value = matches[0]?.value ?? ''
    remove.hidden = !presetSelect.value.startsWith('personal:')
    const hold = selectedHold()
    tapToggle.icon.replaceChildren(picker.actionIcon(draft[selected]))
    holdToggle.icon.replaceChildren(picker.actionIcon(hold ?? 'no-hold'))
    tapToggle.value.textContent = controlText(SHORTCUTS.get(draft[selected])!.label)
    holdToggle.value.textContent = hold ? controlText(SHORTCUTS.get(hold)!.label) : tr('None')
    for (const { button, value } of [tapToggle, holdToggle]) button.setAttribute('aria-description', value.textContent)
    tapToggle.button.setAttribute('aria-pressed', String(!editingHold))
    holdToggle.button.setAttribute('aria-pressed', String(editingHold))
    paintSlots()
    status.textContent = ''
    picker.refresh()
  }

  const sizing = touchLayoutSizing(() => arrangement, controlSpace)
  const initial = getSettings()
  const panels = touchLayoutPanels(initial, spells, panelState, panelLayout, panelPortrait)
  const drawer = touchDrawerEditor(host, initial, drawerShortcuts, renderTile)
  dialog.addEventListener('close', drawer.disconnect, { once: true })
  sizing.panel.append(h('button', { type: 'button', class: 'layout-reset', onclick: sizing.reset }, tr('Reset to defaults')))
  const tip = h('p', { class: 'layout-help', hidden: tipDismissed() },
    tr('Tap to assign. Drag to swap.') + ' ',
    h('button', { type: 'button', onclick: () => {
      try { localStorage.setItem(TIP_DISMISSED_KEY, '1') }
      catch { tipDismissedForPage = true }
      tip.hidden = true
      slotButtons[selected].focus({ preventScroll: true })
    } }, tr('Dismiss tip')))
  const workspace = h('div', { class: 'layout-workspace', id: 'touch-layout-tiles' },
    h('div', { class: 'layout-slots' }, presetRow, nameForm, presetError, patterns, tip, preview, status),
    h('div', { class: 'layout-picker' }, assignments, picker.row, picker.list))
  function close() {
    if (!dialog.open) return
    spells.cancelDrag()
    panels.cancelDrag()
    drawer.cancelDrag()
    drawer.closePicker()
    lastTab = activeTab
    try { localStorage.setItem(LAST_TAB_KEY, lastTab) } catch { /* Keep the tab for this page. */ }
    dialog.close()
    const settings = getSettings()
    const sizingChanged = sizing.apply(settings)
    const drawerChanged = drawer.apply(settings)
    const panelsChanged = panels.apply(settings)
    const settingsChanged = sizingChanged || drawerChanged || panelsChanged
    if (settingsChanged) saveSettings(settings)
    const layout = snapshot()
    const drawerOrder = drawer.editedOrder()
    if (settingsChanged || drawerOrder || !sameTouchLayout(layout, current)) save(layout, settingsChanged, drawerOrder)
  }
  function layoutTab(label: TouchLayoutTab, panel: HTMLElement) {
    const id = panel.id + '-tab'
    panel.hidden = label !== initialTab
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', id)
    const tab = h('button', {
      id, type: 'button', role: 'tab', 'aria-controls': panel.id,
      'aria-selected': String(!panel.hidden), tabindex: panel.hidden ? -1 : 0,
      onclick: () => {
        if (panel.hidden) {
          if (!nameForm.hidden) finishNaming()
          spells.cancelDrag()
          panels.cancelDrag()
          drawer.cancelDrag()
          activeTab = label
          for (const item of tabs) {
            const active = item.tab === tab
            item.panel.hidden = !active
            item.tab.tabIndex = active ? 0 : -1
            item.tab.setAttribute('aria-selected', String(active))
          }
          if (panel === sizing.panel) sizing.refresh()
          if (panel === panels.panel) panels.refresh()
          if (panel === drawer.panel) drawer.refreshQuiveredArt()
        }
        tab.focus({ preventScroll: true })
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      },
    }, tr(label))
    return { label, tab, panel }
  }
  const tiles = layoutTab('Tiles', workspace)
  const size = layoutTab('Size', sizing.panel)
  spells.panel.id = 'touch-layout-spells'
  const tabs = [tiles, size, layoutTab('Drawer', drawer.panel), layoutTab('Spells', spells.panel), layoutTab('Panels', panels.panel)]
  const tabList = h('div', { id: 'touch-layout-tabs', class: 'layout-tabs', role: 'tablist', 'aria-label': tr('Touch layout editor') }, ...tabs.map(({ tab }) => tab))
  const scrollButton = (direction: -1 | 1, label: string, glyph: string) => h('button', {
    class: 'layout-tab-scroll', type: 'button', 'aria-label': label, 'aria-controls': tabList.id,
    onclick: () => tabList.scrollBy({ left: direction * tabList.clientWidth }),
  }, glyph)
  const previousTabs = scrollButton(-1, 'Scroll tabs left', '‹')
  const nextTabs = scrollButton(1, 'Scroll tabs right', '›')
  const tabStrip = h('div', { class: 'layout-tab-strip' }, previousTabs, tabList, nextTabs)
  function updateTabEdges() {
    previousTabs.setAttribute('aria-disabled', String(tabList.scrollLeft <= 1))
    nextTabs.setAttribute('aria-disabled', String(tabList.scrollWidth - tabList.clientWidth - tabList.scrollLeft <= 1))
  }
  function refreshTabStrip() {
    // Measure against the whole strip so the arrows themselves cannot create overflow.
    tabStrip.classList.toggle('overflowing', tabList.scrollWidth > tabStrip.clientWidth)
    updateTabEdges()
  }
  tabList.addEventListener('scroll', updateTabEdges)
  tabList.addEventListener('keydown', ev => {
    const current = tabs.findIndex(({ tab }) => tab === ev.target)
    if (current < 0) return
    let next: number
    switch (ev.key) {
      case 'ArrowLeft': next = (current + tabs.length - 1) % tabs.length; break
      case 'ArrowRight': next = (current + 1) % tabs.length; break
      case 'Home': next = 0; break
      case 'End': next = tabs.length - 1; break
      default: return
    }
    ev.preventDefault()
    tabs[next].tab.click()
  })
  dialog.append(
    h('header', null, tabStrip, h('button', { type: 'button', class: 'layout-close', 'aria-label': tr('Close layout editor'), onclick: close }, '×')),
    ...tabs.map(({ panel }) => panel),
  )
  refresh()
  const initialFocus = initialTab === 'Tiles' ? slotButtons[0] : tabs.find(({ label }) => label === initialTab)!.tab
  showTouchActionDialog(host, dialog, initialFocus)
  refreshTabStrip()
  const tabResize = new ResizeObserver(refreshTabStrip)
  tabResize.observe(tabStrip)
  dialog.addEventListener('close', () => {
    tabResize.disconnect()
    panels.disconnect()
  }, { once: true })
  if (initialTab === 'Size') sizing.refresh()
  if (initialTab === 'Drawer') drawer.refreshQuiveredArt()
  if (initialTab === 'Panels') panels.refresh()
  if (initialTab !== 'Tiles') initialFocus.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  return {
    dialog,
    close,
    refreshGeometry() {
      if (!sizing.panel.hidden) sizing.refresh()
      panels.refresh()
    },
    refreshPanels: panels.refresh,
    refreshQuiveredArt() {
      paintSlots(showsQuiveredArt)
      picker.refreshQuiveredArt()
      drawer.refreshQuiveredArt()
      const tap = draft[selected]
      const hold = selectedHold()
      if (showsQuiveredArt(tap)) tapToggle.icon.replaceChildren(picker.actionIcon(tap))
      if (hold && showsQuiveredArt(hold)) holdToggle.icon.replaceChildren(picker.actionIcon(hold))
    },
  }
}
