import { controlSheet, type SheetCell } from './bindings'
import { h } from './dom'
import type { PadKind } from './gamepad'
import { glyph, glyphName, type GlyphName } from './glyphs'
import { controlText } from './i18n/controls'
import { shellText as tr } from './i18n/shell'

/**
 * The gamepad reference: what every button does, in the front end and the
 * in-game menu, as two tables side by side, one per half of the pad, each
 * read from the top of the controller down (they stack on a narrow screen).
 */
export function controlsSheet(padKind: PadKind = 'generic'): HTMLElement {
  const sticks: Partial<Record<GlyphName, [string, string]>> = {
    LSTICK: [tr('Left stick'), tr('Move one step in a compass direction')],
    DPAD: [tr('D-pad'), tr('Move one step in a compass direction')],
    RSTICK: [tr('Right stick'), tr('Pan the level map; scroll documents')],
  }
  const buttons = new Map<GlyphName, SheetCell>(controlSheet().map((r) => [r.button, r.action]))
  const side = (order: readonly GlyphName[]) => {
    const table = h('table')
    for (const g of order) {
      const stick = sticks[g]
      const action = buttons.get(g)
      if (stick) table.append(h('tr', null, h('td', { class: 'key', title: stick[0] }, glyph(g, padKind)), h('td', null, stick[1])))
      else if (action)
        table.append(h('tr', null,
          h('td', { class: 'key', title: glyphName(g, padKind) }, glyph(g, padKind)),
          h('td', null, h('span', { class: 'tap' }, controlText(action.tap)), action.hold ? h('span', { class: 'hold' }, glyph('HOLD', padKind), controlText(action.hold)) : null)))
    }
    return table
  }
  const sides = h('div', { class: 'sides' },
    side(['LT', 'LB', 'LSTICK', 'L3', 'DPAD', 'SELECT']),
    side(['RT', 'RB', 'RSTICK', 'R3', 'A', 'B', 'X', 'Y', 'START']))
  return h('div', { class: 'body' }, sides,
    h('p', { class: 'hint' }, tr('X opens actions as tabs (Spells, Abilities, Evocables, Quiver); LB / RB turn them. Select opens the level map, where LB / RB find stairs, Y travels to a branch, L3 offers Items on this level or Search items, and R3 opens the overview, where X travels to a branch, Y to an altar and LT to a shop; Y opens the pack; LB / RB turn its pages (Gear, Potions, Scrolls), and Y there swaps weapons. Start opens the Polished Crawl menu, with your character (and Shout) on one tab and the game options on the other; LB / RB or left / right switches its tabs. Commands already on gamepad buttons are omitted. Up / down chooses a command; Page Up / Down pages. A / Start selects, B backs out, Select closes the menu outright. Browsing sends no game commands.')))
}
