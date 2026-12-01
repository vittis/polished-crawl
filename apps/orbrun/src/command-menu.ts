import type { Action } from './bindings'
import { CATALOGUE, commandInput, keyName } from './command-catalogue'

export interface CommandEntry {
  label: string
  key: string
  /**
   * The line under the label: what the command does, in the words the game
   * would use, for a player who knows the dungeon but not the key. Short --
   * the menus are opened mid-fight, so a subline is read at a glance or not
   * at all -- and never a restatement of the label.
   */
  sub?: string
  /**
   * The row's icon, as a tile name (overlays.ts `commandTileId` looks it up).
   * Crawl draws its own icon for the commands its touch command bar offers
   * (the GUI atlas's `CMD_*`, tilereg-cmd.cc), and those come first; the rest
   * take the tile of what they act on, from the main atlas -- a wand for
   * Evoke, a book for the spell list. A command that is neither has none, and its row leaves the column empty rather
   * than wear an icon that means something else.
   */
  tile?: string
  action: Action
}

function command(id: string, sub?: string, tile?: string): CommandEntry {
  const entry = CATALOGUE.find(c => c.id === id)
  const input = entry && commandInput(entry)
  if (!entry || !input) throw new Error(`Missing command input for ${id}`)
  const { label } = entry
  return { label, key: keyName(entry), sub, tile, action: { kind: 'keys', label, seq: [input] } }
}

// Every list runs from the commands a game reaches for most to the ones it
// rarely needs, so the usual pick is near the top.

export const MUTATIONS_COMMAND = command('CMD_DISPLAY_MUTATIONS', 'what the dungeon has made of you', 'CMD_DISPLAY_MUTATIONS')
export const MESSAGE_HISTORY_COMMAND = command('CMD_REPLAY_MESSAGES', 'scroll through previous game messages', 'CMD_REPLAY_MESSAGES')

/** Character includes management screens (skills, memorisation, letter assignments), not just read-only views. */
export const CHARACTER_COMMANDS: CommandEntry[] = [
  command('CMD_DISPLAY_SKILLS', 'what you are training, and how fast', 'CMD_DISPLAY_SKILLS'),
  command('CMD_DISPLAY_CHARACTER_STATUS', 'what is on you right now', 'CMD_DISPLAY_CHARACTER_STATUS'),
  command('CMD_RESISTS_SCREEN', 'what you resist, and what you are wearing', 'CMD_RESISTS_SCREEN'),
  command('CMD_MEMORISE_SPELL', 'memorise spells you have found', 'CMD_MEMORISE_SPELL'),
  command('CMD_DISPLAY_SPELLS', 'spell levels, failure rates and descriptions', 'BOOK'),
  command('CMD_DISPLAY_RELIGION', 'your god, and what they ask of you', 'CMD_DISPLAY_RELIGION'),
  MUTATIONS_COMMAND,
  command('CMD_SHOUT', 'call out, or tell your allies what to do'),
  MESSAGE_HISTORY_COMMAND,
  command('CMD_ADJUST_INVENTORY', 'change hotkeys for items, spells or abilities', 'CMD_DISPLAY_INVENTORY'),
  command('CMD_DISPLAY_KNOWN_OBJECTS', 'what you have identified, and what to pick up', 'CMD_KNOWN_ITEMS'),
  command('CMD_DISPLAY_RUNES', 'the runes you are carrying out', 'MISC_RUNE_OF_ZOT'),
  command('CMD_LIST_GOLD', 'view saved shop items, or your balance if the list is empty', 'GOLD01'),
]

/** Repeat and Help live on the Start menu's System tab (Overlays.showSystem), with the game options. */
export const REPEAT_COMMAND = command('CMD_PREV_CMD_AGAIN')
export const HELP_COMMAND = command('CMD_DISPLAY_COMMANDS')

/**
 * X's actions: crawl's own spell, ability, evoke and quiver menus as tabs
 * (action-tabs.ts). Select opens the level map instead, where the ways
 * across the dungeon are (bindings.ts levelmapTable); the character and the
 * game's own options are tabs of the Start menu (Overlays.showSystem), and
 * Y's gear is crawl's own pack, its pages as tabs (pack-tabs.ts).
 */
export type CommandMenu = 'battle'

/** Direct pad controls (including contextual A), with Crawl's alternate keys. */
export const GAMEPAD_COMMAND_KEYS = new Set(['o', '5', '.', 's', 'x', 'f', '\t', ',', 'g', '<', '>', 'O', 'C'])
