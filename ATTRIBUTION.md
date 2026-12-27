# Attribution and licensing

Orbrun is an independent, unofficial client for Dungeon Crawl Stone Soup
(DCSS). It speaks the WebTiles protocol to standard DCSS servers and renders
the dungeon in 2.5D. It is not affiliated with or endorsed by the DCSS
development team.

Copyright (C) 2026 the Orbrun developer.

Licensed under the GNU Affero General Public License, version 3 or (at your
option) any later version (AGPL-3.0-or-later). See [LICENSE](LICENSE) for the
full text.

## Simplified Chinese localization

The display dictionaries and translators adapted from [PocketZot 中文版](https://github.com/ajsobsjw/pocketzot-zh/tree/bab4a6e028ed3eaf537ac1562856a81c12ea276b)
are under the GNU Affero General Public License. They include material from
DCSS's `dat/database/zh` as well as PocketZot's translation supplements.

## Living dungeon inspiration

The environmental lighting and living-tile behavior are inspired by
[Super Dungeon Crawl](https://github.com/vimuston/super-dungeon-crawl),
especially its [alive.js](https://github.com/vimuston/super-dungeon-crawl/blob/main/overlay/webserver/game_data/static/alive.js)
and [light.js](https://github.com/vimuston/super-dungeon-crawl/blob/main/overlay/webserver/game_data/static/light.js).
This client adapts those presentation ideas to its own scene metadata,
Canvas renderers; it does not load the reference
client's scripts at runtime.

## Relationship to DCSS

Orbrun connects to standard DCSS WebTiles servers and speaks the same
WebSocket protocol as the official client. Online, gameplay runs entirely on
the server. The one exception is `engine/`, which builds upstream DCSS for
WebAssembly with a small patch set, for offline play; its patches stay under
DCSS's own GPLv2+ (see `engine/README.md`). Live gameplay loads tile ids, enums, flag masks and atlases from the connected server's own `/gamedata/<version>/` files. The menu separately bundles curated recordings and their exact matching artwork; [recording provenance](apps/orbrun/public/menu/README.md) pins the source commit, server version and asset checksums.

DCSS is Copyright 1997–2025 Linley Henzell, the dev team, and contributors,
licensed under the GNU General Public License, version 2 or (at your option)
any later version. Orbrun's AGPL-3.0-or-later license is compatible with this
through that "or later" option: the DCSS-derived material below is taken
forward to GPLv3 and combined into this AGPLv3 work as AGPLv3 section 13
permits.

## Interoperability constants

The items below carry numeric values that must match the DCSS server exactly,
or the client mis-sends keys and mis-renders cells. They are fixed by the DCSS
wire protocol and reproduced from the DCSS WebTiles client purely as a
protocol-interoperability requirement.

| File | Derived from (DCSS) | What |
|------|---------------------|------|
| `packages/webtiles/src/protocol.ts` | `key_conversion.js`, `cio.h` | Special keycodes sent to the server (arrows, F1–F19, keypad) |
| `packages/webtiles/src/protocol.ts` | `tileweb.h`, `map-feature.h`, `enums.js` | Mouse-mode and minimap feature-category values |
| `apps/orbrun/src/keys.ts` | `key_conversion.js` | Browser key → DCSS keycode tables, keyed by `which` |
| `packages/scene-webtiles/src/index.ts` | `enums.js` (`MF_*`, `HALO_*`, cell flag masks) | Fallback tables, cross-checked against the server's own `enums.js` at load and warned about on mismatch |
| `packages/webtiles/src/format.ts`, `packages/render-2d/src/index.ts` | The official WebTiles stylesheet | The 16-colour terminal palette (the standard IBM CGA/VGA set, not specific to DCSS) |
| `packages/render-2d/src/index.ts` | `minimap.js` — `init_options` | Default minimap colour palette, indexed by map-feature category |

## Tile art in the front room

The retained rendering fixture (`apps/orbrun/src/room/antechamber.des`) is drawn from
a handful of DCSS's own tiles, packed into `apps/orbrun/public/room/` by
`tools/build/pack-room.mjs` from one pinned gamedata version (named in that
tool; `atlas.json` records it and the source of every tile). These assets serve rendering fixtures and static document artwork; gameplay loads the connected server’s tiles. Orbrun's mark is the Orb of
Zot's tile of that same version, cut from its `main.png` into
`apps/orbrun/public/orb.png`: the README wordmark and Steam artwork use this tile. The browser and launcher icons use an original gold C inspired by the menu title. DCSS's LICENSE states that most tile art is public domain or CC0, with
exceptions. The atlas records source rectangles and a gamedata version,
not a per-tile license audit; do not infer that every packed tile is CC0.
See the upstream [DCSS license](https://github.com/crawl/crawl/blob/master/LICENSE)
and [tile licensing notes](https://github.com/crawl/tiles/blob/master/README.md).

The touch shortcut sheet in `apps/orbrun/data/` combines DCSS sprites from the
bundled menu gamedata with original pixel glyphs and badges.
`tools/build/touch-shortcut-icons.mjs` records its source version and tile names.

The name beside it is set in Grenze Gotisch Bold by Omnibus-Type, under the
SIL Open Font License 1.1 (`assets/fonts/OFL.txt`): the retained static install/Steam pages load
`apps/orbrun/public/fonts/grenze-gotisch-700-latin.woff2`, and the brand tool
outlines the word from `assets/fonts/GrenzeGotisch-Bold.ttf` so the wordmark
and artwork need no font installed to render.

## Derived from the DCSS WebTiles client

These files port portions of the official WebTiles client to TypeScript,
following its structure, draw order, and key handling. The presentation
differs (2.5D dungeon, HUD, action bar); the behaviour being reproduced is the
official client's.

| File | Ported from (DCSS WebTiles) | What |
|------|-----------------------------|------|
| `packages/scene-webtiles/src/index.ts` | `cell_renderer.js` — `draw_background`, `draw_foreground`, `draw_dolls` | Cell composition, cursor order, status-icon order and `status_shift`, player-doll/mcache layer composition |
| `packages/scene-webtiles/src/index.ts` | `monster_list.js` — `monster_sort`, `is_excluded`, `group_monsters`, attitude/threat classes | Monster ordering, exclusion predicate, grouping, attitude and threat classification |
| `packages/scene/src/bars.ts` | `cell_renderer.js` — `draw_minibars`, `determine_colours` | Health/magic minibar geometry, colours, and the "don't draw when full" rule |
| `packages/scene/src/index.ts` | `monster_list.js`, `map-feature.h` | Attitude and wound class names carried by the scene model |
| `packages/render-2d/src/index.ts` | `cell_renderer.js` — `render_cell`; `minimap.js` — `update` | Top-down cell draw order; minimap feature → colour lookup |
| `apps/orbrun/src/overlays.ts` | `menu.js` — `update_more`, `handle_size_change`, `update_visible_indices`, `scroll_to_item`, `snap_in_page`, `update_server_scroll`, `set_hovered`, `title_prompt`; `input.js` | Server menu layout, paging, hover, scroll reporting, title prompts, and key routing |
| `apps/orbrun/src/menu-nav.ts` | `menu.js` — `menu_keydown_handler`, `menu_keypress_handler`, `item_selectable`, `next_hoverable_item`, `get_/set_relative_hover`, `line_up`, `line_down`, `snap_hover_in_page`, `raw_arrow_keys`, `menu_has_custom_dash`; `ui-layouts.js` — `scroller_handle_key` | Menu and popup key semantics |
| `apps/orbrun/src/grid/stats.ts` | `player.js` — `update_bar`, `update_bar_noise`, `update_stat`, `update_defense`, `percentage_color`, `stat_class`, `stat_boosters`, `wielded_weapon` | The stats pane: row order, captions, bar segments, and colour rules |
| `apps/orbrun/src/grid/console.ts` | `game.js` — `layout`, `handle_set_layout`, `toggle_full_window_dungeon_view`, `stat_width`, `show_diameter`; `messages.js` — `message_pane_height` | Console pane geometry and the level-map layout |
| `apps/orbrun/src/grid/messages.ts`, `apps/orbrun/src/overlays.ts` | `messages.js` | Message-pane scroll behaviour and the `--more--` prompt |
| `apps/orbrun/src/hud.ts` | `monster_list.js` — `update`; `cell_renderer.js` — `render_cell`, `draw_quantity`; `player.js`; `mouse_control.js` — `show_tooltip`; `game.js` | Monster list rows and limits, the player/monster cell portrait, item quantity marks, cell tooltips |
| `apps/orbrun/src/chat.ts` | `chat.js`, `client.html` — `receive_message`, `toggle`, `toggle_entire_chat`, `focus`, `chat_message_send`, history and linkify | The chat box: caption, history, send/close keys, link handling |
| `apps/orbrun/src/game.ts` | `game.js` — `set_ui_state`, `init_custom_text_colours`, `layout`; `mouse_control.js`; `dungeon_renderer.js` — `handle_mouse`; `ui.js`; `menu.js` | UI-state layers, rc colour overrides, `tile_web_mouse_control` semantics, tooltip and popup pointer rules |
| `apps/orbrun/src/runner.ts` | `mouse_control.js`; `tileweb.cc`; `travel.cc` — `_adjacent_cmd` | Cell-click message shape and button numbering; what a click-travel does not act on |
| `apps/orbrun/src/keys.ts` | `key_conversion.js`, `client.js` | Which keys the browser keeps (F11, F12) and which reach the server |

## Derived from the DCSS engine and server

| File | Derived from (DCSS) | What |
|------|---------------------|------|
| `packages/webtiles/src/state.ts` | `tileweb.cc` — `redraw`, `_send_cell`, `_send_item`, `push_ui_cutoff`; `messages.js`; `menu.js`; `game.js`; `ui.js`; `chat.js`; `travel.cc` | Reducer semantics: message ordering, the UI cutoff stack, item and cell field meanings, travel-trail rules |
| `packages/scene-webtiles/src/index.ts` | `tileweb.cc` — `_send_cell` | Which fields a cell carries and what a missing field means |
| `packages/scene-webtiles/src/creature-size.ts` | `dat/mons` and `mon-util.cc` | Monster body-size lookups for death particle density |
| `apps/orbrun/src/warnings.ts` | `tileweb.cc` — `_send_monster` (`monster_info::full_name`) | Monster naming for threat messages |
| `packages/gamedata/src/index.ts` | `tileweb.h`; the server's `enums.js`, `tileinfo-*.js` and `status-icon-sizes.js` | UI-state values; the runtime loader for the server's own gamedata |

## Independently implemented

The rest of the codebase is an independent implementation written against the
observed wire protocol and the behaviour of the official client: the WebSocket
connection layer, the tolerant reducer's own structure, the scene model
(`packages/scene`), the 2.5D renderer (`packages/render-2.5d`) and its
rendering decisions, the HUD layout, the gamepad system and action bar,
the on-screen keyboard, the command menus, the server picker and lobby,
settings, the front room and the `.des` subset compiler it is written in
(`packages/vault`, an independent parser of a documented format), the build
tools, and the Steam Deck installer.

## PocketZot

[PocketZot](https://pocketzot.app/about) ([source](https://github.com/pocketzot/pocketzot))
is an unofficial DCSS client for phones, also AGPL-3.0-or-later. These
documents are based on PocketZot's, and parts of Orbrun's design took
inspiration from it. Thanks to its developer for building it in the open and
for feedback on Orbrun.

The offline engine's patches and build files (`engine/`) are derived from
[pocketzot-engine](https://github.com/pocketzot/pocketzot-engine)'s
WebAssembly port of DCSS (GPLv2+), reworked into a patch series against
upstream and a JSPI-only build.

## Third-party assets and dependencies

- Grenze Gotisch by Omnibus-Type (SIL Open Font License 1.1,
  `assets/fonts/OFL.txt`): the title face, as described above.
- Tile art and atlases for gameplay are **not** distributed here. They are
  fetched at runtime from the connected DCSS server, which serves its own
  copies. DCSS tiles are by the DCSS contributors under the licenses stated
  in the DCSS source tree (`crawl-ref/source/rltiles/`); the few packed into
  the front room's atlas retain the provenance caveat described above.
- The hosted site loads Cloudflare Web Analytics' beacon script when a token
  is set at build time (`apps/orbrun/src/analytics.ts`); a local build loads
  nothing.
- Build and test tooling (TypeScript, Vite, Vitest, happy-dom, wrangler,
  opentype.js, ws) under their own licenses, none of it shipped to players.

## DCSS Client fork — 2026-11-11

This fork changes the hosted server policy, gamedata parsing, network limits,
Cloudflare deployment configuration and source links. Upstream credits above
remain applicable. See `project-notes` and the release history for changes.

Acorn (MIT) parses generated gamedata without executing it. Its license is
in `apps/orbrun/public/licenses/acorn.txt`, shipped at `/licenses/acorn.txt`.

fflate (MIT, Arjun Barrett) reads user-selected sound-pack ZIP archives in a
browser worker. Its license is shipped at `/licenses/fflate.txt`.
CNC Open Sound Pack is downloaded from its publisher only on request, or
imported by the user; its audio assets are not distributed with Orbrun.

## Dungeon simplification — 2026-11-12

This fork makes the existing 2.5D renderer the sole gameplay view, retains flat supporting maps, removes the exclusive first-person implementation and refreshes its public documentation. Upstream notices and the matching release source offer remain applicable.

## Polished Crawl menu

The shell bundles Barlow Condensed (700), IBM Plex Sans (400), and IBM Plex Mono (400/500), under SIL Open Font License 1.1. Their license files are beside the WOFF2s in `apps/orbrun/public/fonts/`. DejaVu Sans Mono remains the gameplay/HUD font. Grenze Gotisch is retained only for external document/README/Steam artwork consumers.

The silent menu video and poster were captured from the repository’s anonymized WebTiles recording using the existing 2.5D renderer. No HUD, chat or credentials are in the media. The pinned source, capture recipe and upstream tile-art licensing are documented in `apps/orbrun/public/menu/README.md`; the mixed upstream tile-art provenance caveat above still applies.

The game loading screen rotates eight unmodified title illustrations found in
the [official WebTiles loader](https://github.com/crawl/crawl/blob/7922e2f36647dcae5ab1349b9252027eeea4b4a7/crawl-ref/source/webserver/templates/client.html#L263).
The PNGs in `apps/orbrun/src/loading-art/` retain their upstream filenames
from [DCSS's title artwork](https://github.com/crawl/crawl/tree/7922e2f36647dcae5ab1349b9252027eeea4b4a7/crawl-ref/source/dat/tiles).
Artists credited in the filenames are baconkid, denzi, froggy, lemurrobot,
and white_noise. See the [upstream license and artwork terms](https://github.com/crawl/crawl/blob/7922e2f36647dcae5ab1349b9252027eeea4b4a7/LICENSE).
