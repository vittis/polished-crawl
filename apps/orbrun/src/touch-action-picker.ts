import { h } from './dom'
import { controlText } from './i18n/controls'
import { shellText as tr } from './i18n/shell'
import { touchShortcutIcon } from './touch-shortcut-icon'
import { SHORTCUTS, showsQuiveredArt } from './touch-shortcuts'

// Touch-specific shortcuts are always offered. Curate the server catalogue for the default view.
const commonCommands = new Set([
  'CMD_EXPLORE', 'CMD_INTERLEVEL_TRAVEL', 'CMD_DISPLAY_MAP', 'CMD_GO_UPSTAIRS', 'CMD_GO_DOWNSTAIRS',
  'CMD_DISPLAY_OVERMAP', 'CMD_MAP_FIND_UPSTAIR', 'CMD_MAP_FIND_DOWNSTAIR',
  'CMD_REST', 'CMD_WAIT', 'CMD_AUTOFIGHT', 'CMD_AUTOFIRE', 'CMD_PRIMARY_ATTACK', 'CMD_FIRE',
  'CMD_FIRE_ITEM_NO_QUIVER', 'CMD_CLOSE_DOOR', 'CMD_SHOUT', 'CMD_FULL_VIEW', 'CMD_LOOK_AROUND',
  'CMD_PREV_CMD_AGAIN', 'CMD_TOGGLE_AUTOPICKUP',
  'CMD_DROP', 'CMD_WEAPON_SWAP', 'CMD_EQUIP', 'CMD_UNEQUIP', 'CMD_QUAFF', 'CMD_READ', 'CMD_EVOKE',
  'CMD_LIST_GOLD', 'CMD_DISPLAY_KNOWN_OBJECTS',
  'CMD_CYCLE_QUIVER_FORWARD', 'CMD_CYCLE_QUIVER_BACKWARD', 'CMD_MEMORISE_SPELL',
  'CMD_DISPLAY_RELIGION', 'CMD_RESISTS_SCREEN', 'CMD_DISPLAY_SKILLS', 'CMD_DISPLAY_MUTATIONS', 'CMD_REPLAY_MESSAGES',
])

// Keep these IDs usable in saved layouts and presets. Contextual buttons and
// chat already cover the corresponding actions, and some keys are desktop-only.
const hiddenChoices = new Set([
  'interact', 'escape', 'CMD_PICKUP', 'CMD_TARGET_GET',
  'CMD_MAP_EXIT_MAP', 'CMD_TARGET_CANCEL', 'CMD_MENU_EXIT',
  'CMD_READ_MESSAGES', 'CMD_SHOW_TERRAIN', 'CMD_EDIT_PLAYER_TILE',
])

interface PickerState {
  selected: string | null
  pinned: readonly string[]
  pinnedGroup: string
  swap?: boolean
  clearLabel?: string
}

export function touchActionPicker(state: () => PickerState, quiveredArt: (id: string) => HTMLElement | null, choose: (id: string | null) => void) {
  const search = h('input', { type: 'search', placeholder: tr('Search actions'), 'aria-label': tr('Search actions'), autocomplete: 'off' })
  const showAll = h('input', { type: 'checkbox', onchange: refresh })
  const row = h('div', { class: 'layout-search' }, search, h('label', null, showAll, tr('Show all actions')))
  const list = h('div', { class: 'layout-options', 'aria-label': tr('Available actions'), role: 'group' })
  const quiverIcons = new Map<string, HTMLElement>()
  const actionIcon = (id: string) => (showsQuiveredArt(id) && quiveredArt(id)) || touchShortcutIcon(id)
  function optionIcon(id: string) {
    const icon = h('span', { class: 'option-icon' }, actionIcon(id))
    if (showsQuiveredArt(id)) quiverIcons.set(id, icon)
    return icon
  }
  function refresh() {
    const scrollTop = list.scrollTop
    quiverIcons.clear()
    const { selected, pinned, pinnedGroup, swap, clearLabel } = state()
    const groups = new Map<string, string[]>([[pinnedGroup, [...pinned]]])
    const query = search.value.trim().toLowerCase()
    for (const { id, group, mode } of SHORTCUTS.values()) {
      if ((!showAll.checked && mode && !commonCommands.has(id)) || pinned.includes(id)) continue
      if (!groups.has(group)) groups.set(group, [])
      groups.get(group)!.push(id)
    }
    const sections: HTMLElement[] = []
    for (const [group, ids] of groups) {
      const options = ids.flatMap(id => {
        if (hiddenChoices.has(id)) return []
        const s = SHORTCUTS.get(id)!
        const label = controlText(s.label)
        if (query && ![label, s.label, s.aliases, group, tr(group), s.key].some(v => v?.toLowerCase().includes(query))) return []
        const active = id === selected
        const assigned = swap && group === pinnedGroup
        const right = active ? tr('Selected') : assigned ? tr('Swap') : s.key || ''
        return h('button', { type: 'button', disabled: active, onclick: () => choose(id) },
          optionIcon(id), h('span', null, label), h(assigned || active ? 'small' : 'kbd', null, right))
      })
      if (options.length) sections.push(h('section', null, h('h3', null, tr(group)), options))
    }
    list.replaceChildren(...sections)
    if (!sections.length) list.append(h('p', null, tr('No matching actions.')))
    if (clearLabel) list.prepend(h('button', { type: 'button', class: 'clear-hold', disabled: selected === null, onclick: () => choose(null) },
      optionIcon('no-hold'), tr(clearLabel)))
    list.scrollTop = scrollTop
  }
  search.addEventListener('input', refresh)
  return {
    row, list, actionIcon, refresh,
    clearSearch() { search.value = '' },
    refreshQuiveredArt() {
      for (const [id, icon] of quiverIcons) icon.replaceChildren(actionIcon(id))
    },
  }
}

export function showTouchActionDialog(host: HTMLElement, dialog: HTMLDialogElement, focus: HTMLElement) {
  const viewport = window.visualViewport
  function fitKeyboard() {
    if (!viewport) return
    // Mobile browsers can overlay the keyboard without changing the layout viewport.
    const cover = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    dialog.style.setProperty('--keyboard-cover', cover + 'px')
    dialog.style.setProperty('--viewport-top', viewport.offsetTop + 'px')
    dialog.classList.toggle('typing', cover > 80)
  }
  viewport?.addEventListener('resize', fitKeyboard)
  viewport?.addEventListener('scroll', fitKeyboard)
  fitKeyboard()
  dialog.addEventListener('close', () => {
    viewport?.removeEventListener('resize', fitKeyboard)
    viewport?.removeEventListener('scroll', fitKeyboard)
    dialog.remove()
  }, { once: true })
  host.append(dialog)
  dialog.showModal()
  focus.focus({ preventScroll: true })
}

export function editDrawerShortcut(host: HTMLElement, slot: number | null, current: string | null, quiveredArt: (id: string) => HTMLElement | null, save: (id: string | null) => void) {
  const title = slot === null ? 'Add shortcut' : 'Shortcut ' + (slot + 1)
  const dialog = h('dialog', { class: 'touch-layout-editor drawer-shortcut-picker', 'aria-label': tr(slot === null ? title : 'Configure ' + title.toLowerCase()) })
  const close = h('button', { type: 'button', class: 'layout-close', 'aria-label': tr('Cancel changes'), onclick: () => dialog.close() }, '×')
  const picker = touchActionPicker(() => ({
    selected: current, pinned: current ? [current] : [], pinnedGroup: 'Current action',
    clearLabel: current ? 'Unmap shortcut' : undefined,
  }), quiveredArt, id => {
    save(id)
    dialog.close()
  })
  dialog.append(
    h('header', null, h('h2', null, tr(title)), close),
    h('div', { class: 'layout-picker' }, current ? h('p', null, tr('Hold the shortcut to change or remove its action.')) : null, picker.row, picker.list),
  )
  picker.refresh()
  showTouchActionDialog(host, dialog, close)
  return { dialog, refreshQuiveredArt: picker.refreshQuiveredArt }
}
