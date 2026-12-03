# What's new

## 0.1.6-hotfix.3 — 2026-12-03

- Large spell effects such as Polar Vortex and Ignition take less work to render with Dynamic lighting enabled.

## 0.1.6-hotfix.2 — 2026-12-02

- Fixed an online map update that could bring back the loading screen while moving. If the connection keeps dropping, the game shows each retry and returns to Play after six attempts.

## 0.1.6-hotfix.1 — 2026-12-02

- Hide the open/close toggle for the shortcut drawer or detached spell bar in Edit touch layout. The shortcuts stay open in place until you restore the toggle from the editor.

## 0.1.6 — 2026-12-02

- **Arrange your portrait HUD.** Open **Edit touch layout → Panels** from the tile-grid button beside fullscreen. Stack the character panel, message log, and attached spell bar or arrange them in rows or columns. Drag panels to swap them and adjust the panel area, text sizes, and visible lines.
- **Customize the floating drawers.** Hold either drawer toggle to open its editor. Preview the shortcut drawer, resize its toggle, and drag shortcuts to reorder or remove them. The spell drawer now shows a chevron for its open or closed state.
- **Hold a compass direction to run.** A tap still takes one step. Pinching the character panel or Message History adjusts and saves its text size independently.
- **Resume online saves more reliably.** Continue shows WebTiles launcher questions during loading. If the server stops responding, you can retry the same save or return to Play.
- Long equipment names and dungeon overview entries wrap cleanly. The shopping list updates its Mark and Unmark actions as you move, the character dump supports copying and downloading, and special stairs show the correct direction.

## 0.1.5-hotfix.2 — 2026-12-01

- The main menu shows separate character summaries for confirmed ongoing runs, including when you have both a Stable and a Trunk run. Play Offline checks the saves on your device even when an engine installation record is missing.

## 0.1.5-hotfix.1 — 2026-12-01

- **Customize your spell bar.** The touch layout editor has a Spells tab with tile size and spacing sliders and a matching preview. Detached spell drawers open when first detached and remember whether they were open. You can hold the toggle to open the editor in place of the edit button at the end of the drawer.
- **Make the floating action drawer easier to read.** Set the button size and spacing, and adjust the opacity of the backgrounds separately from the icons and labels. The toggle and Add button use muted gray.
- You can turn off the character panel and message log tap shortcuts independently under Settings → Interface → Touch controls.

## 0.1.5 — 2026-12-01

- **Make the spell bar your own.** Reorder spells, choose one or two rows, or detach the bar into a movable drawer. Open the layout editor from the spell bar or Settings → Interface.
- **Put touch shortcuts within reach.** Move the shortcut drawer, choose which actions it holds, and assign two extra shortcuts to the portrait HUD. Tall portrait screens get taller controls by default.
- **Find your way on the map.** Highlight a tile for context actions, toggle remembered terrain, and reopen recent item searches. The touch HUD also opens character abilities and message history.
- Pinch the character stats or message history to resize its text. Touch scrolling stays responsive when WebTiles refreshes a menu, and command names are clearer in menus and shortcut settings.
- Force-attack in a direction with keyboard or touch shortcuts. Spell targeting uses Crawl's target feedback, and refused casts show the server's message.
- Adjust the low-health vignette's intensity and duration in Settings → View. Low-health flashes no longer trigger stray fire effects.

## 0.1.4-hotfix.2 — 2026-11-29

- Death size scaling now defaults to 60% under Settings → Combat → Death particles. Your saved choice still applies.

## 0.1.4-hotfix.1 — 2026-11-29

- Item Search and travel prompts submit when you press Enter, even if focus moves to the dungeon while the prompt is open.
- The 0.1.4 What’s New entry has refreshed notes on sharper tiles, touch menus, and the other changes in that release.

## 0.1.4 — 2026-11-28

- **Sharper tiles in both 2D and 2.5D.** Sprite pixels could shift depending on your viewport size and zoom level. That’s fixed now. For the crispest pixel art, turn off **Idle motion** under **Settings → View**. Idle animation uses some smoothing, which also is less noticeable now. I personally like how it looks with motion on.
- **Better touch controls in menus.** The D-pad stays in place when you open a menu, contextual buttons have more room, and common actions are bigger and closer to your thumb. There’s still room to improve, but this already feels much smoother to me.
- Cleaner menus on mobile. You can now hide keyboard shortcut letters and the buttons at the bottom of menus separately under Settings → Interface → Layout & scale.
- **Illustrated loading screens** from WebTiles now appear when you open an online game.
- **Health bar settings.** Choose the default or alternate style and place the bars above or below creatures.
- **Death effects scale with creature size.** Large and giant monsters make a bigger mess when they die.

## 0.1.3 — 2026-11-28

- Dungeon pixel art stays sharper across zoom levels in both 2.5D and top-down views. The autopickup outline follows the floor tile under items and creatures, and death splatter follows exposed wall edges.
- Health bars now default to **Alternate** above creatures. You can change their style and position under Settings → View → Health bars.
- Online games open with illustrated WebTiles loading screens. You can cancel while connecting and decide what to do if a previous game session is still open.
- Touch play gets refinements to the built-in shortcut presets, skill training, and item actions.

## 0.1.2-hotfix.4 — 2026-11-27

- Movement and combat catch up smoothly when a slow connection delivers several confirmed turns together. Held keys keep their usual repeat behavior.
- Ctrl+F item search and G → D travel keep what you typed when Crawl updates the screen, so Enter submits the full line. Opening item search no longer flashes gray over the message log.

## 0.1.2-hotfix.3 — 2026-11-27

- The action list in **Edit touch layout** keeps its scroll position as you select tiles and assign shortcuts.

## 0.1.2-hotfix.2 — 2026-11-27

- Pinch the dungeon with two fingers to zoom in or out on phones and tablets. Your zoom is saved, and you can turn off **Pinch to zoom** in Settings → View.
- The default dungeon zoom uses more of the screen on phones and tablets while leaving room for extended line of sight when it appears.

## 0.1.2-hotfix.1 — 2026-11-27

- Turn off 2.5D perspective in Settings → View for a top-down dungeon with square tiles. The default view keeps raised walls and a 35° tilt.
- At 100% zoom, phones and tablets now fit the character's full line-of-sight area into the dungeon view. You can still adjust zoom in Settings → View.

## 0.1.2 — 2026-11-26

- Play Offline is available on polished-crawl.com. Install Stable or Trunk while connected, then reopen the same site or installed app to play offline. Saves stay in the browser where you created them.
- The existing site analytics now counts offline menu clicks, installation outcomes, and game launches when connected. The events use fixed action names and respect browser privacy controls.

## 0.1.1 — 2026-11-26

- Customize touch shortcuts with the layout editor and start from a Melee, Caster, or Ranged preset. Resize the movement pad and action grid independently, move shortcuts, and save your own layouts.
- Move by swiping or tapping the dungeon with optional touch controls. Hold supported action buttons for repeat input, and use the minimap to open the map.
- On phones and tablets, the menus and HUD make more room for the dungeon. The HUD stays in place when you open the level map, and nearby monsters appear below the minimap in portrait layouts.
- The Play menu groups games by server and shows where you have a game in progress. The sign-in screen and account controls make it easier to get back to a saved account.
- Dynamic lighting now defaults to Off on all devices. Enable it under Settings → View → Lighting. It can reduce performance on low-end devices. Spell effects start enabled, and combat particles stay readable as you change the dungeon zoom.
- Fixed stale input during some spell animations and improved map redraws and game switching.

## 0.1.0 — Public launch

- [Announced Polished Crawl on r/dcss](https://www.reddit.com/r/dcss/comments/1y2be5p/announcing_polished_crawl_a_25d_webtiles_client/) with 2.5D WebTiles, animated movement and combat, dynamic lighting, monster descriptions, and optional sound effects.
- Launch-period hotfixes improved mobile controls and zoom, account switching, hover and tile clicks, and dungeon presentation. See the [build changelog archive](project-notes/releases/legacy-changelog.md) for their original dates and version numbers.
