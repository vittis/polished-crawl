import { initialState, reduce, type GameState } from '@orbrun/webtiles'
import { h } from './dom'
import { paneRows } from './grid/messages'
import { paintRow } from './grid/paint'
import { statsRows } from './grid/stats'
import { TOUCH_PANEL_LAYOUTS, type Settings, type TouchPanelLayout } from './settings'
import type { spellLayoutPanel } from './spell-layout'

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

export function touchLayoutPanels(initial: Settings, spells: ReturnType<typeof spellLayoutPanel>, panelState?: () => GameState | undefined) {
  let layout = initial.touchPanelLayout
  let sample: GameState | undefined
  let previewSpells: boolean | undefined
  const statPreview = h('div', { class: 'stats', role: 'group', 'aria-label': 'Character panel preview' })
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
  const panel = h('section', { class: 'layout-panels-options', id: 'touch-layout-panels' },
    h('figure', { class: 'panels-preview', 'aria-labelledby': previewLabel.id }, previewLabel, mock,
      h('label', { class: 'panels-preview-toggle' }, showSpellBar, 'Show attached spell bar')), picker)
  statPreview.style.fontSize = initial.characterPanelScale + 'em'

  function refresh() {
    if (panel.hidden) return
    mock.dataset.layout = layout
    const advance = measure.getBoundingClientRect().width
    if (!advance) return
    const current = panelState?.()
    const useSample = !current?.player.received
    const state = useSample ? (sample ??= sampleCharacter()) : current
    previewLabel.textContent = useSample ? 'Portrait preview · Sample character' : 'Portrait preview'
    const statsWidth = Math.floor(statPreview.clientWidth / (advance * Math.max(1, initial.characterPanelScale)))
    const stats = statsRows(state.player, state.options, {}, statsWidth, 0, false, true)
    statPreview.replaceChildren(...stats.rows.slice(0, 7).map(row => paintRow(row)))
    const log = paneRows(state.messages, 3 - Number(state.messages.more), Math.floor(logPreview.clientWidth / advance))
    logPreview.replaceChildren(...log.lines.map(row => paintRow(row)), ...(log.more.length ? [paintRow(log.more)] : []))
    showSpellBar.checked = previewSpells ?? spells.hasAttachedSpells
    const bar = showSpellBar.checked ? spells.dockedPreview() : null
    spellPreview.replaceChildren(...(bar ? [bar] : []))
    spellPreview.hidden = !bar
  }

  let observedWidth = 0
  const resize = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === observedWidth) return
    observedWidth = entry.contentRect.width
    refresh()
  })
  resize.observe(mock)
  return {
    panel, refresh, disconnect: () => resize.disconnect(),
    apply(settings: Settings) {
      if (layout === initial.touchPanelLayout) return false
      settings.touchPanelLayout = layout
      return true
    },
  }
}
