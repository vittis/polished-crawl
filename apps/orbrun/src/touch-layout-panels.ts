import { initialState, reduce, type GameState } from '@orbrun/webtiles'
import { h } from './dom'
import { paneRows } from './grid/messages'
import { portraitMessageRows, portraitStatsHeight, type TouchControlSpace } from './grid/mobile'
import { paintRow } from './grid/paint'
import { statsRows } from './grid/stats'
import { CHARACTER_PANEL_SCALE, MESSAGE_LOG_SCALE, TOUCH_PANEL_LAYOUTS, type Settings, type TouchPanelLayout } from './settings'
import { messageLinesOf } from './settings-rows'
import type { spellLayoutPanel } from './spell-layout'
import { layoutSlider } from './touch-layout-sizing'

const choices: Record<TouchPanelLayout, { label: string; caption: string }> = {
  stacked: { label: 'Stacked (full width)', caption: 'Full width' },
  split: { label: 'Side by side (50/50)', caption: '50/50 split' },
  half: { label: 'Stacked (half width)', caption: 'Half width' },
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
    { text: 'You climb downwards.' },
    { text: 'The goblin shouts!', turn: 412 },
    { text: '<lightred>A bat comes into view.</lightred>', turn: 412 },
  ] })
  return state
}

export function touchLayoutPanels(initial: Settings, spells: ReturnType<typeof spellLayoutPanel>, controlSpace: () => TouchControlSpace | undefined, panelState?: () => GameState | undefined) {
  let layout = initial.touchPanelLayout
  let sample: GameState | undefined
  let previewSpells: boolean | undefined
  const scales = { characterPanelScale: initial.characterPanelScale, messageLogScale: initial.messageLogScale }
  const statPreview = h('div', { class: 'stats scrollable-character-panel', role: 'group', 'aria-label': 'Character panel preview', tabindex: 0 })
  const logPreview = h('div', { class: 'messages', role: 'group', 'aria-label': 'Message log preview' })
  const spellPreview = h('div', { class: 'panels-mock-spells' })
  const showSpellBar = h('input', { type: 'checkbox', onchange: () => {
    previewSpells = showSpellBar.checked
    refresh()
  } })
  const measure = h('span', { class: 'panels-mock-measure', 'aria-hidden': 'true' })
  const previewLabel = h('figcaption', { id: 'touch-panels-preview-caption' }, 'Portrait preview')
  const controls = h('div', { class: 'panels-mock-controls', 'aria-hidden': 'true' },
    h('span', { class: 'panels-mock-pad' }, ...['↖', '↑', '↗', '←', '·', '→', '↙', '↓', '↘'].map(text => h('i', null, text))),
    h('span', { class: 'panels-mock-actions' }, ...Array.from({ length: 6 }, () => h('i'))))
  const mock = h('div', { class: 'panels-mock', 'data-layout': layout }, measure,
    h('div', { class: 'panels-mock-side' }, logPreview, spellPreview), statPreview, controls)
  const picker = h('fieldset', { class: 'panels-picker' }, h('legend', null, 'Panel layout'),
    h('div', { class: 'panels-choices' }, TOUCH_PANEL_LAYOUTS.map(value => {
      const { label, caption } = choices[value]
      return h('label', { 'data-layout': value },
        h('input', { type: 'radio', name: 'touch-panel-layout', value, checked: value === layout, 'aria-label': label, onchange: () => {
          layout = value
          refresh()
        } }),
        h('span', { class: 'panels-icon', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        h('span', { class: 'panels-choice-caption' }, caption))
    })))
  const scaleControls = ([
    ['characterPanelScale', 'Character panel scale', CHARACTER_PANEL_SCALE],
    ['messageLogScale', 'Message log scale', MESSAGE_LOG_SCALE],
  ] as const).map(([key, label, range]) => layoutSlider(label, { min: range.min * 100, max: range.max * 100, step: 1 },
    Math.round(scales[key] * 100), '%', value => {
      scales[key] = value / 100
      refresh()
    }).element)
  const panel = h('section', { class: 'layout-panels-options', id: 'touch-layout-panels' }, picker,
    h('figure', { class: 'panels-preview', 'aria-labelledby': previewLabel.id }, previewLabel, mock,
      h('label', { class: 'panels-preview-toggle' }, showSpellBar, 'Show attached spell bar'),
      h('p', { class: 'panels-preview-hint' }, 'Scroll the character panel sideways or vertically, and the spell bar sideways to see more.')),
    h('div', { class: 'panels-scales' }, scaleControls))

  function refresh() {
    if (panel.hidden) return
    mock.dataset.layout = layout
    const advance = measure.getBoundingClientRect().width
    if (!advance) return
    const current = panelState?.()
    const useSample = !current?.player.received
    const state = useSample ? (sample ??= sampleCharacter()) : current
    previewLabel.textContent = useSample ? 'Portrait preview · Sample character' : 'Portrait preview'
    const { characterPanelScale, messageLogScale } = scales
    const availableHeight = controlSpace()?.availableHeight ?? window.innerHeight
    const baseRow = parseFloat(getComputedStyle(mock).lineHeight)
    const statsRow = baseRow * characterPanelScale
    statPreview.style.fontSize = characterPanelScale + 'em'
    statPreview.style.setProperty('--preview-row', statsRow + 'px')
    statPreview.style.height = portraitStatsHeight(availableHeight, statsRow) + 'px'
    const statsWidth = Math.floor(statPreview.clientWidth / (advance * Math.max(1, characterPanelScale)))
    const stats = statsRows(state.player, state.options, {}, statsWidth, 0, false, true)
    statPreview.replaceChildren(...stats.rows.map(row => paintRow(row)))
    logPreview.style.fontSize = messageLogScale + 'em'
    logPreview.style.setProperty('--preview-row', baseRow * messageLogScale + 'px')
    const logLines = Math.min(messageLinesOf(initial, state.messages.paneHeight), portraitMessageRows(availableHeight))
    const log = paneRows(state.messages, logLines - Number(state.messages.more), Math.floor(logPreview.clientWidth / (advance * messageLogScale)))
    logPreview.replaceChildren(...log.lines.map(row => paintRow(row)), ...(log.more.length ? [paintRow(log.more)] : []))
    showSpellBar.checked = previewSpells ?? spells.hasAttachedSpells
    const spellScroll = spellPreview.querySelector('.spell-track')?.scrollLeft ?? 0
    const bar = showSpellBar.checked ? spells.dockedPreview() : null
    spellPreview.replaceChildren(...(bar ? [bar] : []))
    spellPreview.hidden = !bar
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
    panel, refresh, disconnect: () => resize.disconnect(),
    apply(settings: Settings) {
      const layoutChanged = layout !== initial.touchPanelLayout
      if (layoutChanged) settings.touchPanelLayout = layout
      const changedScales = (Object.keys(scales) as (keyof typeof scales)[]).filter(key => scales[key] !== initial[key])
      for (const key of changedScales) settings[key] = scales[key]
      return layoutChanged || changedScales.length > 0
    },
  }
}
