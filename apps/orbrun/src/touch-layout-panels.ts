import { initialState, reduce, type GameState } from '@orbrun/webtiles'
import { h } from './dom'
import { paneRows } from './grid/messages'
import { viewportMetrics } from './grid/host'
import { MOBILE_GAP, mobileControlSpace, portraitMessageCapacity, portraitMessageRows, portraitStatsHeight, touchRowHeight, type TouchPanelPreview } from './grid/mobile'
import { paintRow } from './grid/paint'
import { statsRows } from './grid/stats'
import { touchPanelColumns } from './grid/touch-panels'
import { CHARACTER_PANEL_SCALE, MESSAGE_LOG_SCALE, TOUCH_PANEL_LAYOUTS, TOUCH_PANEL_WIDTH, type Settings, type TouchPanel, type TouchPanelLayout } from './settings'
import { MESSAGE_LINES, MESSAGE_LINES_AUTO, messageLinesOf } from './settings-rows'
import type { spellLayoutPanel } from './spell-layout'
import { layoutSlider } from './touch-layout-sizing'
import { touchPanelReorder } from './touch-panel-reorder'

const choices: Record<TouchPanelLayout, { label: string; caption: string }> = {
  stacked: { label: 'Stacked (full width)', caption: 'Full width' },
  split: { label: 'Split', caption: 'Split' },
  half: { label: 'Custom width', caption: 'Custom width' },
}

function sampleCharacter() {
  const state = initialState()
  reduce(state, {
    msg: 'player', name: 'Iona', title: 'the Magician', species: 'Human', hp: 24, hp_max: 29,
    real_hp_max: 29, poison_survival: 24, mp: 5, mp_max: 8, ac: 3, ev: 12, sh: 0,
    str: 9, int: 18, dex: 13, str_max: 9, int_max: 18, dex_max: 13,
    xl: 4, progress: 35, place: 'Dungeon', depth: 3, turn: 412,
  })
  reduce(state, { msg: 'msgs', messages: [
    'You open the gate.', 'Footsteps echo ahead.', 'Water drips nearby.', 'A rat scurries past.',
    'You ready your staff.', 'You spot a stone stair.', 'The corridor bends.', 'A rat squeaks.',
    'You step around a crate.', 'You hear a latch click.', 'A shadow moves ahead.', 'The passage narrows.',
    'You pick up a potion.', 'A door creaks nearby.', 'You hear a shuffle.', 'The room falls quiet.',
    'You find a way down.', 'You climb downwards.', 'The goblin shouts!', '<lightred>A bat comes into view.</lightred>',
  ].map(text => ({ text })) })
  return state
}

export function touchLayoutPanels(initial: Settings, spells: ReturnType<typeof spellLayoutPanel>, panelState?: () => GameState | undefined, panelLayout?: TouchPanelPreview) {
  let layout = initial.touchPanelLayout
  const order = [...initial.touchPanelOrder]
  let sample: GameState | undefined
  let previewSpells: boolean | undefined
  const draft = {
    touchPanelWidth: initial.touchPanelWidth, characterPanelScale: initial.characterPanelScale,
    messageLogScale: initial.messageLogScale, messageLines: initial.messageLines,
  }
  const statPreview = h('div', { class: 'stats scrollable-character-panel', role: 'group', 'aria-label': 'Character panel preview', tabindex: 0 })
  const logPreview = h('div', { class: 'messages', role: 'group', 'aria-label': 'Message log preview' })
  const spellPreview = h('div', { class: 'panels-mock-spells' })
  const showSpellBar = h('input', { type: 'checkbox', onchange: () => {
    cancelDrag()
    previewSpells = showSpellBar.checked
    refresh()
  } })
  const compact = h('input', { type: 'checkbox', checked: initial.compactCharacterPanel, onchange: refresh })
  const measure = h('span', { class: 'panels-mock-measure', 'aria-hidden': 'true' })
  const previewLabel = h('span', { id: 'touch-panels-preview-caption' }, 'Portrait preview')
  const caption = h('figcaption', null, previewLabel,
    h('span', { class: 'panels-preview-hint' }, 'Drag a handle onto another panel to swap positions, or select two handles.'))
  const controls = h('div', { class: 'panels-mock-controls', 'aria-hidden': 'true' },
    h('span', { class: 'panels-mock-pad' }, ...['↖', '↑', '↗', '←', '·', '→', '↙', '↓', '↘'].map(text => h('i', null, text))),
    h('span', { class: 'panels-mock-actions' }, ...Array.from({ length: 6 }, () => h('i'))))
  const block = (id: TouchPanel, name: string, preview: HTMLElement) => h('div', { class: 'panels-mock-block', 'data-panel': id },
    h('button', { type: 'button', class: 'panel-drag-handle', 'aria-label': 'Move ' + name, 'aria-pressed': 'false' }, '⠿'), preview)
  const blocks = {
    messages: block('messages', 'message log', logPreview),
    spells: block('spells', 'spell bar', spellPreview),
    character: block('character', 'character panel', statPreview),
  }
  const stacks = { left: h('div', { class: 'panels-mock-stack' }), right: h('div', { class: 'panels-mock-stack' }) }
  const mock = h('div', { class: 'panels-mock', 'data-layout': layout }, measure, stacks.left, stacks.right, controls)
  const cancelDrag = touchPanelReorder(mock, (from, to) => {
    const i = order.indexOf(from)
    const j = order.indexOf(to)
    order[i] = to
    order[j] = from
    refresh()
  })
  const width = layoutSlider('Panel width', TOUCH_PANEL_WIDTH, draft.touchPanelWidth, '%', value => {
    draft.touchPanelWidth = value
    refresh()
  })
  const picker = h('fieldset', { class: 'panels-picker' }, h('legend', null, 'Panel layout'),
    h('div', { class: 'panels-choices' }, TOUCH_PANEL_LAYOUTS.map(value => {
      const { label, caption } = choices[value]
      return h('label', { 'data-layout': value },
        h('input', { type: 'radio', name: 'touch-panel-layout', value, checked: value === layout, 'aria-label': label, onchange: () => {
          cancelDrag()
          layout = value
          refresh()
        } }),
        h('span', { class: 'panels-icon', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        h('span', { class: 'panels-choice-caption' }, caption))
    })), width.element)
  const scaleControls = ([
    ['characterPanelScale', 'Character panel scale', CHARACTER_PANEL_SCALE],
    ['messageLogScale', 'Message log scale', MESSAGE_LOG_SCALE],
  ] as const).map(([key, label, range]) => layoutSlider(label, { min: range.min * 100, max: range.max * 100, step: 1 },
    Math.round(draft[key] * 100), '%', value => {
      draft[key] = value / 100
      refresh()
    }).element)
  const fit = h('p', { class: 'panels-message-fit', id: 'panels-message-fit', role: 'status', hidden: true })
  const messageLines = h('select', { 'aria-describedby': fit.id, onchange: () => {
    draft.messageLines = Number(messageLines.value)
    refresh()
  } }, MESSAGE_LINES.map(value => h('option', { value: String(value) }, value === MESSAGE_LINES_AUTO ? 'Auto' : String(value))))
  messageLines.value = String(draft.messageLines)
  const panel = h('section', { class: 'layout-panels-options', id: 'touch-layout-panels' }, picker,
    h('figure', { class: 'panels-preview', 'aria-labelledby': previewLabel.id }, caption, mock,
      h('label', { class: 'panels-preview-toggle' }, showSpellBar, 'Show attached spell bar')),
    h('div', { class: 'panels-scales' },
      h('label', { class: 'panels-preview-toggle compact-character-toggle' }, compact, 'Compact character panel'), scaleControls,
      h('label', { class: 'panels-message-lines' }, 'Message lines', messageLines), fit))

  function refresh() {
    if (panel.hidden) return
    width.input.disabled = layout !== 'half'
    const current = panelState?.()
    const useSample = !current?.player.received
    const state = useSample ? (sample ??= sampleCharacter()) : current
    showSpellBar.checked = previewSpells ?? spells.hasAttachedSpells
    const spellHeight = showSpellBar.checked ? spells.previewHeight + MOBILE_GAP : 0
    const display = panelLayout?.({ ...draft, touchPanelLayout: layout, touchPanelOrder: order, compactCharacterPanel: compact.checked }, spellHeight)
    previewLabel.textContent = useSample ? 'Portrait preview · Sample character' : 'Portrait preview'
    mock.dataset.layout = layout
    mock.style.setProperty('--panel-width', draft.touchPanelWidth + '%')
    const columns = touchPanelColumns(layout, order)
    const focused = document.activeElement
    for (const side of ['left', 'right'] as const) {
      const stack = stacks[side]
      const children = columns[side].map(id => blocks[id])
      if (children.length !== stack.childElementCount || children.some((item, i) => item !== stack.children[i])) {
        for (const item of children) stack.append(item)
      }
    }
    if (focused instanceof HTMLButtonElement && mock.contains(focused) && focused !== document.activeElement) focused.focus({ preventScroll: true })
    const advance = measure.getBoundingClientRect().width
    if (!advance) return
    const { characterPanelScale, messageLogScale } = draft
    const space = display?.controlSpace ?? mobileControlSpace('Phone portrait', window.innerWidth, window.innerHeight, viewportMetrics().insets).controlSpace
    const baseRow = parseFloat(getComputedStyle(mock).lineHeight)
    const statsRow = baseRow * characterPanelScale
    statPreview.style.fontSize = characterPanelScale + 'em'
    statPreview.style.setProperty('--preview-row', statsRow + 'px')
    const statsHeight = portraitStatsHeight(space.availableHeight, statsRow, compact.checked)
    statPreview.style.height = statsHeight + 'px'
    const statsWidth = Math.floor(statPreview.clientWidth / (advance * (compact.checked ? characterPanelScale : Math.max(1, characterPanelScale))))
    const stats = statsRows(state.player, state.options, {}, statsWidth, 0, false, true, compact.checked)
    statPreview.replaceChildren(...stats.rows.map(row => paintRow(row)))
    const previewScale = display ? Math.min(1, Math.max(10 / display.text.fs, logPreview.clientWidth / Math.max(1, display.messageWidth))) : 1
    const messageRow = display?.messageRow ?? baseRow * messageLogScale
    logPreview.style.fontSize = display ? display.messageFont * previewScale + 'px' : messageLogScale + 'em'
    logPreview.style.setProperty('--preview-row', messageRow * previewScale + 'px')
    const logColumn = columns.left.includes('messages') ? columns.left : columns.right
    const reserved = (logColumn.includes('character') ? statsHeight : 0) + (logColumn.includes('spells') ? spellHeight : 0)
    const aboveControls = space.availableHeight - 3 * touchRowHeight(space, initial.touchControlHeight) - 2 * MOBILE_GAP
    const capacity = draft.messageLines ? portraitMessageCapacity(space.availableHeight, aboveControls, reserved, messageRow) : portraitMessageRows(space.availableHeight)
    const logLines = display?.lines ?? Math.max(1, Math.min(draft.messageLines || messageLinesOf(initial, state.messages.paneHeight, true), capacity))
    fit.hidden = draft.messageLines <= logLines
    const fitText = fit.hidden ? '' : `Fits ${logLines} ${logLines === 1 ? 'line' : 'lines'} at this scale.`
    if (fit.textContent !== fitText) fit.textContent = fitText
    const messageCols = display?.messageCols ?? Math.floor(logPreview.clientWidth / (advance * messageLogScale))
    const historyLines = logLines - Number(state.messages.more)
    const log = paneRows(state.messages, historyLines, messageCols)
    const lines = display?.portrait === false ? log.lines.filter(row => row.length) : log.lines
    logPreview.replaceChildren(...lines.map(row => paintRow(row)), ...(log.more.length ? [paintRow(log.more, 'line more')] : []))
    const spellScroll = spellPreview.querySelector('.spell-track')?.scrollLeft ?? 0
    const bar = showSpellBar.checked ? spells.dockedPreview() : null
    spellPreview.replaceChildren(...(bar ? [bar] : []))
    blocks.spells.hidden = !bar
    bar?.querySelector('.spell-track')?.scrollTo(spellScroll, 0)
  }

  let observedWidth = 0
  let observedHeight = 0
  const resize = new ResizeObserver(() => {
    if (mock.clientWidth === observedWidth && panel.clientHeight === observedHeight) return
    observedWidth = mock.clientWidth
    observedHeight = panel.clientHeight
    refresh()
  })
  resize.observe(mock)
  resize.observe(panel)
  return {
    panel, refresh, cancelDrag, disconnect: () => resize.disconnect(),
    apply(settings: Settings) {
      const layoutChanged = layout !== initial.touchPanelLayout
      if (layoutChanged) settings.touchPanelLayout = layout
      const orderChanged = order.some((id, i) => id !== initial.touchPanelOrder[i])
      if (orderChanged) settings.touchPanelOrder = [...order]
      const compactChanged = compact.checked !== initial.compactCharacterPanel
      if (compactChanged) settings.compactCharacterPanel = compact.checked
      const changed = (Object.keys(draft) as (keyof typeof draft)[]).filter(key => draft[key] !== initial[key])
      for (const key of changed) settings[key] = draft[key]
      return layoutChanged || orderChanged || compactChanged || changed.length > 0
    },
  }
}
