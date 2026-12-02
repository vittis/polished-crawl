import { initialState, reduce, type GameState } from '@orbrun/webtiles'
import { h } from './dom'
import { paneRows } from './grid/messages'
import { viewportMetrics } from './grid/host'
import { MOBILE_GAP, mobileControlSpace, portraitMessageCapacity, portraitMessageRows, portraitStatsHeight, touchRowHeight, type TouchPanelPreview } from './grid/mobile'
import { paintRow } from './grid/paint'
import { statsRows } from './grid/stats'
import { touchPanelColumns } from './grid/touch-panels'
import { CHARACTER_PANEL_SCALE, MESSAGE_LOG_SCALE, TOUCH_CHARACTER_PANEL_ROWS, TOUCH_PANEL_COLUMN_WIDTH, TOUCH_PANEL_LAYOUTS, TOUCH_PANEL_WIDTH, type Settings, type TouchPanel, type TouchPanelLayout } from './settings'
import { MESSAGE_LINES, MESSAGE_LINES_AUTO, messageLinesOf } from './settings-rows'
import type { spellLayoutPanel } from './spell-layout'
import { layoutSlider } from './touch-layout-sizing'
import { touchPanelReorder } from './touch-panel-reorder'

const choices: Record<TouchPanelLayout, string> = { stacked: 'Stacked', split: 'Split' }
const sampleStatuses = [
  { light: 'Fly', col: 11, desc: 'Sample status. You are flying.' },
  { light: 'Regen', col: 10, desc: 'Sample status. You are regenerating.' },
]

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
  const draft = {
    touchPanelAreaWidth: initial.touchPanelAreaWidth, characterPanelScale: initial.characterPanelScale,
    touchCharacterPanelWidth: initial.touchCharacterPanelWidth, touchCharacterPanelRows: initial.touchCharacterPanelRows,
    messageLogScale: initial.messageLogScale, messageLines: initial.messageLines, touchMessageLogWidth: initial.touchMessageLogWidth,
  }
  const statPreview = h('div', { class: 'stats scrollable-character-panel', role: 'group', 'aria-label': 'Character panel preview', tabindex: 0 })
  const logPreview = h('div', { class: 'messages', role: 'group', 'aria-label': 'Message log preview' })
  const spellPreview = h('div', { class: 'panels-mock-spells' })
  const previewSpellBar = spells.hasSpells ? null : h('input', { type: 'checkbox', onchange: () => {
    cancelDrag()
    refresh()
  } })
  const previewSpellBarOption = previewSpellBar && h('label', { class: 'panels-preview-toggle' }, previewSpellBar, 'Preview spell bar')
  const compact = h('input', { type: 'checkbox', checked: initial.compactCharacterPanel, onchange: refresh })
  const measure = h('span', { class: 'panels-mock-measure', 'aria-hidden': 'true' })
  const previewLabel = h('h3', { id: 'touch-panels-preview-caption', class: 'panels-section-title' }, 'Portrait preview')
  const previewSample = h('span', { class: 'panels-preview-sample', hidden: true }, 'Sample character')
  const caption = h('figcaption', null,
    h('div', { class: 'panels-preview-heading' }, previewLabel, previewSample),
    h('p', { class: 'panels-preview-hint' }, 'Drag a handle onto another panel to swap positions, or select two handles.'))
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
  const mock = h('div', { class: 'panels-mock', 'data-layout': layout }, measure,
    h('div', { class: 'panels-mock-panels' }, stacks.left, stacks.right), controls)
  const cancelDrag = touchPanelReorder(mock, (from, to) => {
    const i = order.indexOf(from)
    const j = order.indexOf(to)
    order[i] = to
    order[j] = from
    refresh()
  })
  const width = layoutSlider('Panel area width', TOUCH_PANEL_WIDTH, draft.touchPanelAreaWidth, '%', value => {
    draft.touchPanelAreaWidth = value
    refresh()
  })
  const picker = h('fieldset', { class: 'panels-picker' }, h('legend', { class: 'panels-section-title' }, 'Panel layout'),
    h('div', { class: 'panels-choices' }, TOUCH_PANEL_LAYOUTS.map(value => h('label', { 'data-layout': value },
      h('input', { type: 'radio', name: 'touch-panel-layout', value, checked: value === layout, onchange: () => {
        cancelDrag()
        layout = value
        refresh()
      } }),
      h('span', { class: 'panels-icon', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('span', { class: 'panels-choice-caption' }, choices[value])))))
  const [characterTextSize, messageTextSize] = ([
    ['characterPanelScale', CHARACTER_PANEL_SCALE], ['messageLogScale', MESSAGE_LOG_SCALE],
  ] as const).map(([key, range]) => layoutSlider('Text size', { min: range.min * 100, max: range.max * 100, step: 1 },
    Math.round(draft[key] * 100), '%', value => {
      draft[key] = value / 100
      refresh()
    }).element)
  const columnWidth = (key: 'touchCharacterPanelWidth' | 'touchMessageLogWidth') =>
    layoutSlider('Width', TOUCH_PANEL_COLUMN_WIDTH, draft[key], '%', value => {
      draft[key] = value
      refresh()
    })
  const characterWidth = columnWidth('touchCharacterPanelWidth')
  const messageWidth = columnWidth('touchMessageLogWidth')
  const formatRows = (rows: number) => `${rows} ${rows === 1 ? 'row' : 'rows'}`
  const characterHeight = layoutSlider('Height', TOUCH_CHARACTER_PANEL_ROWS, draft.touchCharacterPanelRows,
    rows => rows === 0 ? 'Auto' : formatRows(rows), value => {
      draft.touchCharacterPanelRows = value
      refresh()
    })
  const characterHelp = h('p', { class: 'panels-help', id: 'panels-character-size-help' }, 'Width is a share of its column. Height is in text rows.')
  const characterFit = h('p', { class: 'panels-help', id: 'panels-character-fit', role: 'status', hidden: true })
  characterWidth.input.setAttribute('aria-describedby', characterHelp.id)
  characterHeight.input.setAttribute('aria-describedby', `${characterHelp.id} ${characterFit.id}`)
  messageWidth.input.setAttribute('aria-description', 'Percentage of the message log’s column')
  const fit = h('p', { class: 'panels-help', id: 'panels-message-fit', role: 'status', hidden: true })
  const messageLines = h('select', { 'aria-describedby': fit.id, onchange: () => {
    draft.messageLines = Number(messageLines.value)
    refresh()
  } }, MESSAGE_LINES.map(value => h('option', { value: String(value) }, value === MESSAGE_LINES_AUTO ? 'Auto' : String(value))))
  messageLines.value = String(draft.messageLines)
  const panel = h('section', { class: 'layout-panels-options', id: 'touch-layout-panels' }, picker,
    h('figure', { class: 'panels-preview', 'aria-labelledby': previewLabel.id }, caption, mock, previewSpellBarOption),
    h('section', { class: 'panels-scales', 'aria-labelledby': 'panels-settings-title' },
      h('h3', { id: 'panels-settings-title', class: 'panels-section-title' }, 'Panel settings'), width.element,
      h('fieldset', { class: 'panels-control-group' }, h('legend', null, 'Character panel'), characterHelp,
        characterTextSize, characterWidth.element, characterHeight.element, characterFit,
        h('label', { class: 'panels-preview-toggle compact-character-toggle' }, compact, 'Compact character panel')),
      h('fieldset', { class: 'panels-control-group' }, h('legend', null, 'Message log'), messageTextSize, messageWidth.element,
        h('label', { class: 'panels-message-lines' }, 'Message lines', messageLines), fit)))

  function refresh() {
    if (panel.hidden) return
    const current = panelState?.()
    const useSample = !current?.player.received
    const state = useSample ? (sample ??= sampleCharacter()) : current
    const hasStatusLights = state.player.status.some(status => status.light)
    const player = hasStatusLights ? state.player : { ...state.player, status: [...state.player.status, ...sampleStatuses] }
    const showSpellBar = spells.hasAttachedSpells || !!previewSpellBar?.checked
    const spellHeight = showSpellBar ? spells.previewHeight + MOBILE_GAP : 0
    const display = panelLayout?.({ ...draft, touchPanelLayout: layout, touchPanelOrder: order, compactCharacterPanel: compact.checked }, spellHeight)
    previewSample.hidden = !useSample
    mock.dataset.layout = layout
    mock.style.setProperty('--panel-width', draft.touchPanelAreaWidth + '%')
    blocks.character.style.setProperty('--panel-content-width', String(draft.touchCharacterPanelWidth / 100))
    blocks.messages.style.setProperty('--panel-content-width', String(draft.touchMessageLogWidth / 100))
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
    const messageRow = display?.messageRow ?? baseRow * messageLogScale
    const aboveControls = space.availableHeight - 3 * touchRowHeight(space, initial.touchControlHeight) - 2 * MOBILE_GAP
    const msgRows = messageLinesOf({ layoutPreset: initial.layoutPreset, messageLines: draft.messageLines }, state.messages.paneHeight, true)
    const autoLines = portraitMessageRows(space.availableHeight)
    const statsColumn = columns.left.includes('character') ? columns.left : columns.right
    const reservedLogRows = Math.min(msgRows, draft.messageLines ? 1 : autoLines)
    const reservedForStats = (statsColumn.includes('spells') ? spellHeight : 0)
      + (statsColumn.includes('messages') ? reservedLogRows * messageRow + MOBILE_GAP : 0)
    const requestedStatsSize = draft.touchCharacterPanelRows ? { rows: draft.touchCharacterPanelRows, aboveControls, reserved: reservedForStats } : undefined
    const statsHeight = display?.statsHeight ?? portraitStatsHeight(space.availableHeight, statsRow, compact.checked, requestedStatsSize)
    const visibleStatsRows = Math.max(0, Math.round((statsHeight - MOBILE_GAP) / (display?.statsRow ?? statsRow)))
    statPreview.style.fontSize = characterPanelScale + 'em'
    statPreview.style.setProperty('--preview-row', statsRow + 'px')
    statPreview.style.height = (statsHeight ? visibleStatsRows * statsRow + MOBILE_GAP : 0) + 'px'
    const statsWidth = Math.floor(statPreview.clientWidth / (advance * characterPanelScale))
    const stats = statsRows(player, state.options, {}, statsWidth, 0, false, true, compact.checked)
    statPreview.replaceChildren(...stats.rows.map(row => paintRow(row)))
    characterFit.hidden = draft.touchCharacterPanelRows <= visibleStatsRows
    const characterFitText = characterFit.hidden ? '' : `Fits ${formatRows(visibleStatsRows)} on this screen.`
    if (characterFit.textContent !== characterFitText) characterFit.textContent = characterFitText
    const previewScale = display ? Math.min(1, Math.max(10 / display.text.fs, logPreview.getBoundingClientRect().width / Math.max(1, display.messageWidth))) : 1
    logPreview.style.fontSize = display ? display.messageFont * previewScale + 'px' : messageLogScale + 'em'
    logPreview.style.setProperty('--preview-row', messageRow * previewScale + 'px')
    const logColumn = columns.left.includes('messages') ? columns.left : columns.right
    const reserved = (logColumn.includes('character') ? statsHeight : 0) + (logColumn.includes('spells') ? spellHeight : 0)
    const capacity = draft.messageLines ? portraitMessageCapacity(space.availableHeight, aboveControls, reserved, messageRow) : autoLines
    const logLines = display?.lines ?? Math.max(1, Math.min(msgRows, capacity))
    fit.hidden = draft.messageLines <= logLines
    const fitText = fit.hidden ? '' : `Fits ${logLines} ${logLines === 1 ? 'line' : 'lines'} at this scale.`
    if (fit.textContent !== fitText) fit.textContent = fitText
    const messageCols = display?.messageCols ?? Math.floor(logPreview.clientWidth / (advance * messageLogScale))
    const historyLines = logLines - Number(state.messages.more)
    const log = paneRows(state.messages, historyLines, messageCols)
    const lines = display?.portrait === false ? log.lines.filter(row => row.length) : log.lines
    logPreview.replaceChildren(...lines.map(row => paintRow(row)), ...(log.more.length ? [paintRow(log.more, 'line more')] : []))
    const spellScroll = spellPreview.querySelector('.spell-track')?.scrollLeft ?? 0
    const bar = showSpellBar ? spells.dockedPreview() : null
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
