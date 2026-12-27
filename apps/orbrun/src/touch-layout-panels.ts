import { initialState, reduce, type GameState } from '@orbrun/webtiles'
import { h } from './dom'
import { paneRows } from './grid/messages'
import { viewportMetrics } from './grid/host'
import { MOBILE_GAP, mobileDungeonLayout, mobilePortraitCols, touchPanelOptions, type TouchPanelPreview, type TouchPanelSettings } from './grid/mobile'
import { paintRow } from './grid/paint'
import { statsRows } from './grid/stats'
import { CHARACTER_PANEL_SCALE, MESSAGE_LOG_SCALE, TEXT_SIZE_SCALE, TOUCH_CHARACTER_PANEL_ROWS, TOUCH_PANEL_COLUMN_WIDTH, TOUCH_PANEL_WIDTH, defaultSettings, type Settings, type TouchPanel, type TouchPanelLayout } from './settings'
import { MESSAGE_LINES, MESSAGE_LINES_AUTO, messageLinesOf } from './settings-rows'
import type { spellLayoutPanel } from './spell-layout'
import { layoutSlider } from './touch-layout-sizing'
import { touchPanelReorder } from './touch-panel-reorder'
import { shellText as tr } from './i18n/shell'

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

export function touchLayoutPanels(initial: Settings, spells: ReturnType<typeof spellLayoutPanel>,
  panelState?: () => GameState | undefined, panelLayout?: TouchPanelPreview, panelPortrait?: HTMLCanvasElement) {
  let layout = initial.touchPanelLayout
  let columnLayout: 'split-left' | 'split' = layout === 'split-left' ? layout : 'split'
  let rowLayout: 'rows-top' | 'rows-bottom' = layout === 'rows-top' ? layout : 'rows-bottom'
  const order = [...initial.touchPanelOrder]
  let sample: GameState | undefined
  const draft = {
    touchPanelAreaWidth: initial.touchPanelAreaWidth, characterPanelScale: initial.characterPanelScale,
    touchCharacterPanelWidth: initial.touchCharacterPanelWidth, touchCharacterPanelRows: initial.touchCharacterPanelRows,
    messageLogScale: initial.messageLogScale, messageLines: initial.messageLines, touchMessageLogWidth: initial.touchMessageLogWidth,
  }
  const draftKeys = Object.keys(draft) as (keyof typeof draft)[]
  const statPreview = h('div', { class: 'stats scrollable-character-panel', role: 'group', 'aria-label': tr('Character panel preview'), tabindex: 0 })
  const logPreview = h('div', { class: 'messages', role: 'group', 'aria-label': tr('Message log preview') })
  const spellPreview = h('div', { class: 'panels-mock-spells' })
  let showSpellBarOverride: boolean | undefined
  const previewSpellBar = h('input', { type: 'checkbox', onchange: () => {
    showSpellBarOverride = previewSpellBar.checked
    cancelDrag()
    refresh()
  } })
  const previewSpellBarOption = h('label', { class: 'panels-preview-toggle' }, previewSpellBar, tr('Preview spell bar'))
  const compact = h('input', { type: 'checkbox', checked: initial.compactCharacterPanel, onchange: refresh })
  const measure = h('span', { class: 'panels-mock-measure', 'aria-hidden': 'true' })
  const previewLabel = h('h3', { id: 'touch-panels-preview-caption', class: 'panels-section-title' }, tr('Portrait preview'))
  const previewSample = h('span', { class: 'panels-preview-sample', hidden: true }, tr('Sample character'))
  const hint = h('p', { id: 'panels-preview-hint', class: 'panels-preview-hint' },
    tr('Hold and drag a panel onto another to swap their positions. With a keyboard, press Enter on each panel.'))
  const caption = h('figcaption', null,
    h('div', { class: 'panels-preview-heading' }, previewLabel, previewSample),
    hint)
  const blocks = { messages: logPreview, spells: spellPreview, character: statPreview }
  for (const id of Object.keys(blocks) as TouchPanel[]) {
    blocks[id].dataset.panel = id
    blocks[id].tabIndex = 0
    blocks[id].setAttribute('aria-describedby', hint.id)
  }
  spellPreview.setAttribute('aria-label', tr('Spell bar preview'))
  spellPreview.setAttribute('role', 'group')
  const hud = h('div', { class: 'panels-preview-hud' }, statPreview, logPreview, spellPreview)
  const mock = h('div', { class: 'panels-mock' }, measure, hud)
  const reorderStatus = h('span', { class: 'panel-reorder-status', role: 'status' })
  const cancelDrag = touchPanelReorder(hud, reorderStatus, (from, to) => {
    const i = order.indexOf(from)
    const j = order.indexOf(to)
    order[i] = to
    order[j] = from
    refresh()
  })
  const width = layoutSlider(tr('Panel area width'), TOUCH_PANEL_WIDTH, draft.touchPanelAreaWidth, '%', value => {
    draft.touchPanelAreaWidth = value
    refresh()
  })
  function chooseLayout(value: TouchPanelLayout) {
    cancelDrag()
    layout = value
    syncLayoutControls()
    refresh()
  }
  const layouts = [
    { label: tr('Stacked'), value: () => 'stacked' as const },
    { label: tr('Columns'), value: () => columnLayout },
    { label: tr('Rows'), value: () => rowLayout },
  ].map(({ label, value }) => {
    const radio = h('input', { type: 'radio', name: 'touch-panel-layout', onchange: () => chooseLayout(value()) })
    const element = h('label', { 'data-layout': value() }, radio,
      h('span', { class: 'panels-icon', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('span', { class: 'panels-choice-caption' }, label))
    return { element, radio, value }
  })
  function positionChoice<Layout extends TouchPanelLayout>(name: string, label: string, options: readonly [string, Layout][], onchange: (value: Layout) => void) {
    const group = h('div', { class: 'panels-position', role: 'group', 'aria-label': label, hidden: true }, h('span', null, label))
    const choices = h('div', { class: 'panels-choices panels-position-choices' })
    for (const [caption, value] of options) {
      const display = caption === 'Top' ? tr('Top row') : caption === 'Bottom' ? tr('Bottom row') : tr(caption)
      choices.append(h('label', null,
        h('input', { type: 'radio', name, value, onchange: () => { onchange(value); chooseLayout(value) } }), display))
    }
    group.append(choices)
    return group
  }
  const columnPosition = positionChoice('touch-panel-columns', tr('Two-panel column'),
    [['Left', 'split-left'], ['Right', 'split']], value => columnLayout = value)
  const rowPosition = positionChoice('touch-panel-rows', tr('Full-width row'),
    [['Top', 'rows-top'], ['Bottom', 'rows-bottom']], value => rowLayout = value)
  const picker = h('div', { class: 'panels-picker' },
    h('fieldset', { class: 'panels-layout-choices' }, h('legend', { class: 'panels-section-title' }, tr('Panel layout')),
      h('div', { class: 'panels-choices' }, layouts.map(choice => choice.element))),
    columnPosition, rowPosition)
  function syncLayoutControls() {
    for (const { element, radio, value } of layouts) {
      element.dataset.layout = value()
      radio.checked = layout === value()
    }
    columnPosition.hidden = layout !== columnLayout
    rowPosition.hidden = layout !== rowLayout
    for (const input of picker.querySelectorAll<HTMLInputElement>('.panels-position input')) input.checked = input.value === layout
  }
  syncLayoutControls()
  const [characterTextSize, messageTextSize] = ([
    ['characterPanelScale', CHARACTER_PANEL_SCALE], ['messageLogScale', MESSAGE_LOG_SCALE],
  ] as const).map(([key, range]) => layoutSlider(tr('Text size'), { min: range.min * 100, max: range.max * 100, step: 1 },
    Math.round(draft[key] * 100), '%', value => {
      draft[key] = value / 100
      refresh()
    }))
  const columnWidth = (key: 'touchCharacterPanelWidth' | 'touchMessageLogWidth') =>
    layoutSlider(tr('Panel width'), TOUCH_PANEL_COLUMN_WIDTH, draft[key], '%', value => {
      draft[key] = value
      refresh()
    })
  const characterWidth = columnWidth('touchCharacterPanelWidth')
  const messageWidth = columnWidth('touchMessageLogWidth')
  const characterHeight = layoutSlider(tr('Panel height'), TOUCH_CHARACTER_PANEL_ROWS, draft.touchCharacterPanelRows,
    rows => rows === 0 ? tr('Auto') : `${rows} ${tr(rows === 1 ? 'row' : 'rows')}`, value => {
      draft.touchCharacterPanelRows = value
      refresh()
    })
  const characterHelp = h('p', { class: 'panels-help', id: 'panels-character-size-help' }, tr('Width is a share of its column. Height is in text rows.'))
  const characterFit = h('p', { class: 'panels-help', id: 'panels-character-fit', role: 'status', hidden: true })
  characterWidth.input.setAttribute('aria-describedby', characterHelp.id)
  characterHeight.input.setAttribute('aria-describedby', `${characterHelp.id} ${characterFit.id}`)
  messageWidth.input.setAttribute('aria-description', tr('Percentage of the message log’s column'))
  const fit = h('p', { class: 'panels-help', id: 'panels-message-fit', role: 'status', hidden: true })
  const messageLines = h('select', { 'aria-describedby': fit.id, onchange: () => {
    draft.messageLines = Number(messageLines.value)
    refresh()
  } }, MESSAGE_LINES.map(value => h('option', { value: String(value) }, value === MESSAGE_LINES_AUTO ? tr('Auto') : String(value))))
  messageLines.value = String(draft.messageLines)
  const reset = h('button', { type: 'button', class: 'layout-reset', disabled: true, onclick: () => {
    cancelDrag()
    layout = defaultSettings.touchPanelLayout
    columnLayout = 'split'
    rowLayout = 'rows-bottom'
    order.splice(0, order.length, ...defaultSettings.touchPanelOrder)
    for (const key of draftKeys) draft[key] = defaultSettings[key]
    showSpellBarOverride = undefined
    compact.checked = defaultSettings.compactCharacterPanel
    messageLines.value = String(draft.messageLines)
    width.set(draft.touchPanelAreaWidth)
    characterTextSize.set(Math.round(draft.characterPanelScale * 100))
    messageTextSize.set(Math.round(draft.messageLogScale * 100))
    characterWidth.set(draft.touchCharacterPanelWidth)
    characterHeight.set(draft.touchCharacterPanelRows)
    messageWidth.set(draft.touchMessageLogWidth)
    syncLayoutControls()
    refresh()
  } }, tr('Reset to defaults'))
  const panel = h('section', { class: 'layout-panels-options', id: 'touch-layout-panels' }, picker,
    h('figure', { class: 'panels-preview', 'aria-labelledby': previewLabel.id }, caption, mock, reorderStatus, previewSpellBarOption),
    h('section', { class: 'panels-scales', 'aria-labelledby': 'panels-settings-title' },
      h('h3', { id: 'panels-settings-title', class: 'panels-section-title' }, tr('Panel settings')), width.element,
      h('fieldset', { class: 'panels-control-group' }, h('legend', null, tr('Character panel')), characterHelp,
        characterTextSize.element, characterWidth.element, characterHeight.element, characterFit,
        h('label', { class: 'panels-preview-toggle compact-character-toggle' }, compact, tr('Compact character panel'))),
      h('fieldset', { class: 'panels-control-group' }, h('legend', null, tr('Message log')), messageTextSize.element, messageWidth.element,
        h('label', { class: 'panels-message-lines' }, tr('Message lines'), messageLines), fit),
      reset))

  function referenceLayout(settings: TouchPanelSettings, spellHeight: number, paneHeight: number) {
    const width = Math.min(window.innerWidth, 420)
    const height = Math.max(window.innerHeight, Math.round(width * 1.5))
    const cw = measure.getBoundingClientRect().width || 6.6
    return mobileDungeonLayout({
      width, height, smallViewportHeight: height, insets: viewportMetrics().insets,
      grid: { cw, ch: 13, ox: 0, oy: 0 }, textMetrics: () => ({ fs: 11, cw, ch: 13 }),
    }, 'Phone portrait', {
      ...touchPanelOptions(settings), stats: true, monsters: false, minimap: false, touch: true,
      messageScale: settings.messageLogScale * TEXT_SIZE_SCALE[initial.textSize],
      msgRows: messageLinesOf({ ...settings, layoutPreset: initial.layoutPreset }, paneHeight, true), autoMessageLines: !settings.messageLines,
      floatingInteract: false, hideEditTouchLayout: initial.hideEditTouchLayout, spellHeight,
      fullscreen: false, panelCell: 0, panelButtons: 0, panelVertical: false,
      swapControls: initial.swapTouchControls, controlScale: initial.touchControlHeight,
      movementWidth: initial.touchMovementWidth, actionsWidth: initial.touchActionsWidth,
    })
  }

  const portrait = h('canvas', { class: 'portrait', 'aria-hidden': 'true' })
  function refresh() {
    if (panel.hidden) return
    const current = panelState?.()
    const useSample = !current?.player.received
    const state = useSample ? (sample ??= sampleCharacter()) : current
    const hasStatusLights = state.player.status.some(status => status.light)
    const player = hasStatusLights ? state.player : { ...state.player, status: [...state.player.status, ...sampleStatuses] }
    const showSpellBar = showSpellBarOverride ?? spells.hasAttachedSpells
    previewSpellBar.checked = showSpellBar
    reset.disabled = layout === defaultSettings.touchPanelLayout
      && order.every((id, i) => id === defaultSettings.touchPanelOrder[i])
      && draftKeys.every(key => draft[key] === defaultSettings[key])
      && compact.checked === defaultSettings.compactCharacterPanel
      && showSpellBar === spells.hasAttachedSpells
    const spellHeight = showSpellBar ? spells.previewHeight + MOBILE_GAP : 0
    const settings = { ...draft, touchPanelLayout: layout, touchPanelOrder: order, compactCharacterPanel: compact.checked }
    const display = (!useSample ? panelLayout?.(settings, spellHeight) : undefined) ?? referenceLayout(settings, spellHeight, state.messages.paneHeight)
    previewSample.hidden = !useSample
    const { panelBoxes, statsFont, statsRow, statsCols, messageFont, messageRow, messageCols, messageGutter, lines } = display
    const top = Math.min(panelBoxes.character.top, panelBoxes.messages.top, showSpellBar ? panelBoxes.spells.top : display.barTop)
    const height = display.barTop - top
    const scale = Math.min(1, mock.clientWidth / Math.max(1, display.right))
    mock.style.height = height * scale + 2 + 'px'
    Object.assign(hud.style, { width: display.right + 'px', height: height + 'px', transform: `scale(${scale})` })
    const place = (element: HTMLElement, box: { left: number; top: number; width: number; height: number }) => Object.assign(element.style, {
      left: box.left + 'px', top: box.top - top + 'px', width: box.width + 'px', height: box.height + 'px',
    })
    for (const id of Object.keys(blocks) as TouchPanel[]) place(blocks[id], panelBoxes[id])
    const showPortrait = initial.showCharacterPortrait && panelPortrait && panelPortrait.width > 0 && !useSample
    const portraitCols = showPortrait ? mobilePortraitCols(display.text, statsRow, draft.characterPanelScale) : 0
    if (showPortrait) {
      portrait.width = panelPortrait.width
      portrait.height = panelPortrait.height
      portrait.style.width = portrait.style.height = 2 * statsRow + 'px'
      portrait.getContext('2d')?.drawImage(panelPortrait, 0, 0)
    }
    statPreview.style.fontSize = statsFont + 'px'
    statPreview.style.setProperty('--ch', statsRow + 'px')
    const stats = statsRows(player, state.options, {}, statsCols, portraitCols, false, true, compact.checked)
    statPreview.replaceChildren(...(showPortrait ? [portrait] : []), ...stats.rows.map(row => paintRow(row)))
    const visibleStatsRows = Math.max(0, Math.round((panelBoxes.character.height - MOBILE_GAP) / statsRow))
    characterFit.hidden = draft.touchCharacterPanelRows <= visibleStatsRows
    const characterFitText = characterFit.hidden ? '' : tr(`Fits ${visibleStatsRows} ${visibleStatsRows === 1 ? 'row' : 'rows'} on this screen.`)
    if (characterFit.textContent !== characterFitText) characterFit.textContent = characterFitText
    logPreview.style.fontSize = messageFont + 'px'
    logPreview.style.setProperty('--ch', messageRow + 'px')
    logPreview.style.setProperty('--message-gutter', messageGutter + 'px')
    fit.hidden = draft.messageLines <= lines
    const fitText = fit.hidden ? '' : tr(`Fits ${lines} ${lines === 1 ? 'line' : 'lines'} at this scale.`)
    if (fit.textContent !== fitText) fit.textContent = fitText
    const historyLines = lines - Number(state.messages.more)
    const log = paneRows(state.messages, historyLines, messageCols)
    logPreview.replaceChildren(...log.lines.map(row => paintRow(row)), ...(log.more.length ? [paintRow(log.more, 'line more')] : []))
    const spellTrack = spellPreview.querySelector('.spell-track')
    const restoreSpellFocus = spellTrack === document.activeElement
    const spellScroll = spellTrack?.scrollLeft ?? 0
    const bar = showSpellBar ? spells.dockedPreview() : null
    spellPreview.replaceChildren(...(bar ? [bar] : []))
    blocks.spells.hidden = !bar
    const nextTrack = bar?.querySelector<HTMLElement>('.spell-track')
    nextTrack?.scrollTo(spellScroll, 0)
    if (restoreSpellFocus) nextTrack?.focus({ preventScroll: true })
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
      const changed = draftKeys.filter(key => draft[key] !== initial[key])
      for (const key of changed) settings[key] = draft[key]
      return layoutChanged || orderChanged || compactChanged || changed.length > 0
    },
  }
}
