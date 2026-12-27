import { isPhone, viewportMetrics } from './grid/host'
import { resolveLayout } from './grid/layout'
import { MOBILE_GAP, mobileControlSpace, touchBankWidths, touchCellSize, type TouchControlSpace } from './grid/mobile'
import { h } from './dom'
import { shellText as tr } from './i18n/shell'
import { updateSettingSlider } from './setting-slider'
import { defaultSettings, getSettings, type Settings } from './settings'
import { TOUCH_SIZE_ROWS } from './settings-rows'
import { TILE_POSITIONS, type Arrangement } from './touch-arrangement'

export function layoutSlider(label: string, range: { min: number; max: number; step: number }, value: number, unit: string | ((value: number) => string), onInput?: (value: number) => void) {
  const input = h('input', { class: 'setting-slider', type: 'range', ...range, value })
  const readout = h('span', { class: 'size-value', 'aria-hidden': 'true' })
  function refresh(text = typeof unit === 'function' ? unit(input.valueAsNumber) : input.value + unit) {
    readout.textContent = text
    updateSettingSlider(input, text)
  }
  input.addEventListener('input', () => {
    refresh()
    onInput?.(input.valueAsNumber)
  })
  refresh()
  return {
    element: h('label', { class: 'size-control' }, h('span', null, label), readout, input),
    input,
    set(value: number, text?: string) { input.valueAsNumber = value; refresh(text) },
  }
}

/** Sizing belongs to the device. Commit only edited fields when the layout dialog is saved. */
export function touchLayoutSizing(arrangement: () => Arrangement, controlSpace: () => TouchControlSpace | undefined) {
  const initial = getSettings()
  const draft = { touchMovementWidth: initial.touchMovementWidth, touchActionsWidth: initial.touchActionsWidth, touchControlHeight: initial.touchControlHeight }
  const movement = h('div', { class: 'size-bank movement-bank' }, ...Array.from({ length: 9 }, () => h('i')))
  const actions = h('div', { class: 'size-bank' })
  const movementLabel = h('span', {class: 'movement-caption'}, tr('Movement'))
  const actionsLabel = h('span', {class: 'actions-caption'}, tr('Actions'))
  const diagram = h('div', { class: 'size-diagram' }, movementLabel, actionsLabel, movement, actions)
  const panel = h('section', { class: 'layout-sizing', id: 'touch-layout-sizing', hidden: true }, diagram)
  const drawControls = TOUCH_SIZE_ROWS.map(row => {
    const slider = layoutSlider(tr(row.label), { min: 0, max: row.values.length - 1, step: 1 }, 0,
      index => tr(row.fmt(row.values[index])), index => {
        draft[row.key] = row.values[index]
        refresh()
      })
    panel.append(slider.element)
    return () => {
      const value = draft[row.key]
      const index = row.values.reduce((best, v, i) => Math.abs(v - value) < Math.abs(row.values[best] - value) ? i : best, 0)
      slider.set(index, tr(row.fmt(value)))
    }
  })
  const swap = h('input', { type: 'checkbox' })
  swap.checked = initial.swapTouchControls
  swap.addEventListener('change', refresh)
  panel.append(h('label', { class: 'size-swap' }, swap, tr('Swap D-pad and actions')))
  function viewportSpace() {
    const { insets } = viewportMetrics()
    const width = window.innerWidth, height = window.innerHeight
    const preset = getSettings().layoutPreset
    const layout = resolveLayout(preset === 'Desktop' ? 'Auto' : preset, true, isPhone(), width - insets.left - insets.right, height)
    return mobileControlSpace(layout === 'Desktop' ? 'Tablet landscape' : layout, width, height, insets).controlSpace
  }
  function refresh() {
    for (const draw of drawControls) draw()
    const space = controlSpace() ?? viewportSpace()
    const banks = touchBankWidths(space, draft.touchMovementWidth, draft.touchActionsWidth)
    const cell = touchCellSize(space, banks, draft.touchControlHeight)
    const movementWidth = 3 * cell + 2 * MOBILE_GAP
    const actionsWidth = 4 * cell + 3 * MOBILE_GAP
    const gap = Math.max(0, space.availableWidth - movementWidth - actionsWidth)
    const percentOfDeck = (pixels: number) => 100 * pixels / space.availableWidth
    const widths = swap.checked ? [actionsWidth, gap, movementWidth] : [movementWidth, gap, actionsWidth]
    diagram.classList.toggle('swapped', swap.checked)
    diagram.style.gridTemplateColumns = widths.map(width => percentOfDeck(width) + '%').join(' ')
    const movementPercent = Math.round(100 * banks.movement / (banks.movement + banks.actions))
    movementLabel.textContent = tr('Movement') + (space.portrait ? ` · ${movementPercent}%` : '')
    actionsLabel.textContent = tr('Actions') + (space.portrait ? ` · ${100 - movementPercent}%` : '')
    diagram.style.setProperty('--size-row', percentOfDeck(cell) + 'cqw')
    diagram.style.setProperty('--size-gap', percentOfDeck(MOBILE_GAP) + 'cqw')
    actions.replaceChildren(...TILE_POSITIONS[arrangement()].map(({row, col, size}) =>
      h('i', { style: { gridArea: row + ' / ' + col + ' / span ' + size + ' / span ' + size } })))
  }
  return {
    panel, refresh,
    reset() {
      swap.checked = defaultSettings.swapTouchControls
      for (const {key} of TOUCH_SIZE_ROWS) draft[key] = defaultSettings[key]
      refresh()
    },
    apply(current: Settings) {
      const changed = TOUCH_SIZE_ROWS.filter(({key}) => draft[key] !== initial[key])
      const swapChanged = swap.checked !== initial.swapTouchControls
      if (!changed.length && !swapChanged) return false
      if (swapChanged) current.swapTouchControls = swap.checked
      for (const {key} of changed) current[key] = draft[key]
      return true
    },
  }
}
