import type { Gamedata } from '@orbrun/gamedata'
import { floorItemsCount, floorItemsLabel, formattedStringToText, type GameState } from '@orbrun/webtiles'

const ITEM_PREFIXES = ['WPN_', 'ARM_', 'MI_', 'MISC_', 'FOOD_', 'UNRAND_', '']
const NAMED_CLASSES: Record<string, string> = { potion: 'POT', scroll: 'SCR', amulet: 'AMU', wand: 'WAND', ring: 'RING', staff: 'STAFF' }
const BASE_TILES: Record<string, string> = {
  potion: 'POTION_OFFSET', scroll: 'SCROLL', amulet: 'AMU_NORMAL_OFFSET', wand: 'WAND_OFFSET',
  ring: 'RING_NORMAL_OFFSET', staff: 'STAFF_OFFSET', book: 'BOOK', gold: 'GOLD01',
}

/** The floor message names the item while the player sprite covers its map art. */
export function floorItemArt(gd: Gamedata, state: GameState): number | undefined {
  const items = state.player.floorItems
  if (!items || items.picked || floorItemsCount(items.lines) !== 1) return
  const label = floorItemsLabel(state)
  if (!label) return
  const name = formattedStringToText(label).trim().toLowerCase()
    .replace(/^(?:an?|the|\d+)\s+/, '')
    .replace(/^(?:[+-]\d+\s+|(?:pair|set) of\s+)/, '')
    .replace(/\s+\{[^{}]*\}$/, '')
  const key = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '_')
  const typed = /^(potions?|scrolls?|amulets?|wands?|rings?|staff) of (.+)$/.exec(name)
  if (typed) {
    const kind = typed[1].replace(/s$/, '')
    return gd.main.id(`${NAMED_CLASSES[kind]}_${key(typed[2])}`) ?? gd.main.id(BASE_TILES[kind])
  }
  const talisman = /^(.+) talismans?$/.exec(name)
  if (talisman) return gd.main.id(`TALISMAN_${key(talisman[1])}`)
  // Weapon and armour brands share the same base item art.
  for (const candidate of [name, name.split(' of ')[0]]) {
    const stem = key(candidate)
    for (const prefix of ITEM_PREFIXES) {
      const tile = gd.main.id(prefix + stem) ?? gd.main.id(prefix + stem.replace(/S$/, ''))
      if (tile !== undefined) return tile
    }
  }
  const base = /\b(potion|scroll|amulet|wand|ring|staff|book|gold)\b/.exec(name)?.[1]
  return base ? gd.main.id(BASE_TILES[base]) : undefined
}
