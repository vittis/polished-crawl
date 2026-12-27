import { isZh } from '../i18n'
import { chatCaptionHeight, TOUCH_BUTTON_H, type GameLayout } from './console'
import type { GridHost } from './host'
import { portraitLayout, tabletLayout, type TouchLayout } from './layout'
import { PANEL_CELL, PANEL_FRAME, panelGrid } from './panel'
import { TOUCH_PANELS, type Settings, type TouchPanel, type TouchPanelLayout } from '../settings'
import { columnHeight, touchPanelBands, touchPanelHeight } from './touch-panels'

export const MOBILE_GAP = 4
export const MOBILE_SPELL_HEIGHT = TOUCH_BUTTON_H + MOBILE_GAP
export const PORTRAIT_MONSTER_CELL = 24
export const PORTRAIT_MONSTER_LIST_HEIGHT = 2 * PORTRAIT_MONSTER_CELL
const GUTTER = 8
const MONSTER_ROW = 32
export const CORNER_CONTROL_SIZE = 32
/** Folded button's line, padding, border, and outer margins. */
const FOLDED_PANEL_HEIGHT = 37
const PORTRAIT_STATS_ROWS = 7
const COMPACT_STATS_ROWS = 4
const MAX_COMMAND_WIDTH = 320
const MIN_DPAD_WIDTH = 3 * TOUCH_BUTTON_H + 2 * MOBILE_GAP
const MIN_CONTEXT_WIDTH = 5 * TOUCH_BUTTON_H + 4 * MOBILE_GAP
// Give the dungeon and HUD room above three enlarged rows on taller portrait viewports.
const TALL_PORTRAIT_HEIGHT = 680

export type MobileDungeon = ReturnType<typeof mobileDungeonLayout>
export type TouchPanelSettings = Pick<Settings, 'touchPanelLayout' | 'touchPanelAreaWidth' | 'touchPanelOrder' |
  'compactCharacterPanel' | 'characterPanelScale' | 'touchCharacterPanelWidth' | 'touchCharacterPanelRows' |
  'messageLogScale' | 'messageLines' | 'touchMessageLogWidth'>
export type TouchPanelPreview = (settings: TouchPanelSettings, spellHeight: number) => MobileDungeon | undefined

export function touchPanelOptions(settings: TouchPanelSettings) {
  return {
    characterScale: settings.characterPanelScale, messageScale: settings.messageLogScale,
    panelLayout: settings.touchPanelLayout, panelWidthPercent: settings.touchPanelAreaWidth,
    panelOrder: settings.touchPanelOrder, compactCharacterPanel: settings.compactCharacterPanel,
    characterWidthPercent: settings.touchCharacterPanelWidth, characterRows: settings.touchCharacterPanelRows,
    messageWidthPercent: settings.touchMessageLogWidth,
  }
}

export function mobilePortraitCols(text: MobileDungeon['text'], statsRow: number, characterScale: number) {
  return Math.ceil(2 * statsRow / (text.cw * characterScale)) + 1
}

export function portraitMessageRows(height: number) {
  return Math.max(2, Math.floor(height / 145))
}

function visibleStatsHeight(room: number, row: number, maxRows: number) {
  const rows = Math.max(0, Math.min(maxRows, Math.floor((room - MOBILE_GAP) / row)))
  return rows * row + MOBILE_GAP
}

export function portraitStatsHeight(usableHeight: number, row: number, compact: boolean, custom?: { rows: number; aboveControls: number; reserved: number }) {
  const room = custom ? portraitPanelRoom(usableHeight, custom.aboveControls) - custom.reserved : usableHeight * 0.22
  return visibleStatsHeight(room, row, custom?.rows ?? (compact ? COMPACT_STATS_ROWS : PORTRAIT_STATS_ROWS))
}

function portraitPanelRoom(usableHeight: number, aboveControls: number) {
  const dungeonRoom = Math.min(3 * TOUCH_BUTTON_H, usableHeight / 4)
  return aboveControls - 2 * MOBILE_GAP - dungeonRoom
}

export function portraitMessageCapacity(usableHeight: number, aboveControls: number, reserved: number, rowHeight: number) {
  return Math.floor((portraitPanelRoom(usableHeight, aboveControls) - reserved) / rowHeight)
}

interface MobileHudOptions {
  stats: boolean
  monsters: boolean
  minimap: boolean
  touch: boolean
  msgRows: number
  autoMessageLines: boolean
  floatingInteract: boolean
  hideEditTouchLayout: boolean
  panelLayout: TouchPanelLayout
  panelWidthPercent: number
  panelOrder: readonly TouchPanel[]
  compactCharacterPanel: boolean
  characterWidthPercent: number
  characterRows: number
  messageWidthPercent: number
  spellHeight: number
  characterScale: number
  messageScale: number
  fullscreen: boolean
  panelCell: number
  panelButtons: number
  panelVertical: boolean
  movementWidth: number
  actionsWidth: number
  swapControls: boolean
  controlScale: number
}

export interface TouchControlSpace {
  portrait: boolean
  availableHeight: number
  availableWidth: number
  autoMovement: number
  autoActions: number
}

/** Both sliders use the same reference width. Only adjacent or crowded banks share a fixed budget. */
export function touchBankWidths(space: TouchControlSpace, movementPercent: number, actionsPercent: number) {
  const reference = space.autoMovement + space.autoActions
  const movement = movementPercent ? reference * movementPercent / 100 : space.autoMovement
  const actions = actionsPercent ? reference * actionsPercent / 100 : space.autoActions
  // Short landscapes need two spell buttons between the banks.
  const center = Math.min(space.availableWidth - reference, 2 * TOUCH_BUTTON_H + 2 * GUTTER + MOBILE_GAP)
  const limit = space.portrait ? reference : space.availableWidth - center
  const minTile = Math.min(32, (reference - 5 * MOBILE_GAP) / 7)
  const minMovement = 3 * minTile + 2 * MOBILE_GAP
  const minActions = 4 * minTile + 3 * MOBILE_GAP
  const wantedMovement = Math.max(minMovement, movement)
  const wantedActions = Math.max(minActions, actions)
  if (!space.portrait && wantedMovement + wantedActions <= limit)
    return { movement: wantedMovement, actions: wantedActions }
  const share = limit * movement / (movement + actions)
  const fittedMovement = Math.max(minMovement, Math.min(limit - minActions, share))
  return { movement: fittedMovement, actions: limit - fittedMovement }
}

export function touchRowHeight({ portrait, availableHeight }: TouchControlSpace, scale: number) {
  const defaultScale = portrait && availableHeight >= TALL_PORTRAIT_HEIGHT ? 1.4 : 1
  // Even at the tallest setting, leave the HUD room above the compass on short phones.
  const maxRowHeight = Math.max(TOUCH_BUTTON_H, Math.floor((availableHeight - 108 - 2 * MOBILE_GAP) / 3))
  return Math.min(maxRowHeight, TOUCH_BUTTON_H * (scale || defaultScale))
}

/** The width settings allocate space; the height setting limits the side of each square. */
export function touchCellSize(space: TouchControlSpace, banks: ReturnType<typeof touchBankWidths>, scale: number) {
  return Math.max(1, Math.min(touchRowHeight(space, scale),
    (banks.movement - 2 * MOBILE_GAP) / 3,
    (banks.actions - 3 * MOBILE_GAP) / 4))
}

export function mobileControlSpace(layout: TouchLayout, width: number, height: number, insets: GridHost['insets']) {
  const portrait = portraitLayout(layout)
  const tablet = tabletLayout(layout)
  const left = insets.left + GUTTER
  const right = width - insets.right - GUTTER
  const top = insets.top
  const bottom = height - Math.max(GUTTER, insets.bottom + MOBILE_GAP)
  const usableWidth = right - left
  const usableHeight = bottom - top
  const sideWidth = portrait ? 0 : Math.min(tablet ? 352 : MAX_COMMAND_WIDTH, Math.max(MIN_CONTEXT_WIDTH, Math.round(usableWidth * 0.34)))
  const dungeonRight = portrait ? width : right - sideWidth - GUTTER
  const statLeft = portrait ? left : dungeonRight + GUTTER
  const statWidth = right - statLeft
  const autoDpadWidth = portrait
    ? Math.min(148, Math.floor((usableWidth - GUTTER - 5 * MOBILE_GAP) * 3 / 7) + 2 * MOBILE_GAP)
    : MIN_DPAD_WIDTH
  const autoCommandLeft = portrait ? Math.max(left + autoDpadWidth + GUTTER, right - MAX_COMMAND_WIDTH) : Math.max(statLeft, right - MAX_COMMAND_WIDTH)
  const controlSpace = { portrait, availableWidth: usableWidth, availableHeight: usableHeight, autoMovement: autoDpadWidth, autoActions: right - autoCommandLeft }
  return { controlSpace, left, right, top, bottom, dungeonRight, statLeft, statWidth }
}

type MobileLayoutHost = Pick<GridHost, 'width' | 'height' | 'insets' | 'smallViewportHeight' | 'textMetrics'> & {
  grid: Pick<GridHost['grid'], 'cw' | 'ch' | 'ox' | 'oy'>
}

/** The viewport and HUD share the usable space in CSS pixels. */
export function mobileDungeonLayout(host: MobileLayoutHost, layout: TouchLayout, options: MobileHudOptions) {
  const { stats, monsters, minimap, touch, msgRows, characterScale, messageScale, fullscreen, panelCell } = options
  const portrait = portraitLayout(layout)
  const bands = touchPanelBands(portrait ? options.panelLayout : 'stacked', options.panelOrder)
  const splitBand = bands.find(band => band.right.length > 0)
  const defaultPanelOrder = TOUCH_PANELS.every((panel, i) => panel === options.panelOrder[i])
  const compact = options.compactCharacterPanel
  const tablet = tabletLayout(layout)
  const { width, height, insets, grid } = host
  const { controlSpace, left, right, top, bottom, dungeonRight, statLeft, statWidth } = mobileControlSpace(layout, width, height, insets)
  const panelAreaWidth = portrait ? statWidth * options.panelWidthPercent / 100 : statWidth
  const columnWidth = Math.max(0, (panelAreaWidth - GUTTER) / 2)
  const rightColumnLeft = statLeft + columnWidth + GUTTER
  const widthFor = (panel: TouchPanel) =>
    splitBand?.left.includes(panel) || splitBand?.right.includes(panel) ? columnWidth : panelAreaWidth
  const sheetLeft = splitBand?.right.includes('character') ? rightColumnLeft : statLeft
  const messageLeft = splitBand?.right.includes('messages') ? rightColumnLeft : left
  const { availableWidth: usableWidth, availableHeight: usableHeight } = controlSpace
  const banks = touchBankWidths(controlSpace, options.movementWidth, options.actionsWidth)
  const rowHeight = touchCellSize(controlSpace, banks, options.controlScale)
  const barHeight = rowHeight * 3 + MOBILE_GAP * 2
  const barTop = touch ? bottom - barHeight : bottom
  const movementWidth = 3 * rowHeight + 2 * MOBILE_GAP
  const actionWidth = 4 * rowHeight + 3 * MOBILE_GAP
  const leftBankWidth = options.swapControls ? actionWidth : movementWidth
  const rightBankWidth = options.swapControls ? movementWidth : actionWidth
  const rightBankLeft = right - rightBankWidth
  const bankGap = usableWidth - leftBankWidth - rightBankWidth
  const gapButton = TOUCH_BUTTON_H + MOBILE_GAP
  const drawerLeft = options.swapControls ? rightBankLeft - gapButton : left + leftBankWidth + MOBILE_GAP
  // In short landscapes the spell rail uses the top of the gap. The editor sits at its foot.
  // Keep the short-screen rail near the action bank and within the width budget
  // used before fitting the square controls, so it does not become a full-width strip.
  const gapWidth = Math.min(bankGap, usableWidth - banks.movement - banks.actions) - 2 * GUTTER
  const gapLeft = rightBankLeft - GUTTER - gapWidth
  const gapSpellHeight = !portrait && barTop - top < 125 && gapWidth >= 2 * TOUCH_BUTTON_H + MOBILE_GAP
    ? barHeight - (options.floatingInteract ? gapButton : 0) : 0
  // A large two-row bar can outgrow the short landscape space above the controls.
  const spellHeightLimit = portrait ? undefined : Math.max(0, barTop - top, gapSpellHeight)
  const spellHeight = Math.min(options.spellHeight, spellHeightLimit ?? Infinity)
  const spellsInGap = spellHeight > 0 && spellHeight <= gapSpellHeight
  const dockLeft = !portrait && touch ? rightBankLeft : statLeft
  const spellsOnRight = splitBand?.right.includes('spells')
  const spellLeft = spellsOnRight ? rightColumnLeft : spellsInGap ? gapLeft : dockLeft
  const spellWidth = spellsInGap ? gapWidth : portrait ? widthFor('spells') : right - spellLeft
  const mapHeight = tablet ? 112 : 96
  const landscapeSpellTop = spellsInGap ? barTop : barTop - spellHeight
  // Keep the gap placement on short screens where another docked row would crowd the sidebar.
  const dockInteract = tablet && !splitBand && (!portrait || defaultPanelOrder) && options.floatingInteract && !spellsInGap && landscapeSpellTop - top >= mapHeight + TOUCH_BUTTON_H + MOBILE_GAP
  const drawerGap = options.floatingInteract && !dockInteract ? 2 * gapButton + MOBILE_GAP : gapButton + MOBILE_GAP
  const drawerInGap = !portrait && touch && bankGap >= drawerGap
  const interactRoom = dockInteract ? TOUCH_BUTTON_H + MOBILE_GAP : 0
  const contentBottom = portrait ? barTop : landscapeSpellTop - interactRoom
  const text = host.textMetrics((portrait ? 11 : 10.5) + (tablet ? 1 : 0))
  // Use the menu copy scale for Chinese, measuring each face before wrapping.
  // Keep dense character columns one step smaller than flowing messages.
  const zh = isZh()
  const copyPx = Math.min(13, Math.max(12, host.width * 0.0325))
  const logText = zh ? host.textMetrics(copyPx) : text
  const statText = zh ? host.textMetrics(copyPx - 1) : text
  const statsFont = statText.fs * characterScale
  const statsRow = statText.ch * characterScale
  const statsWidth = widthFor('character') * options.characterWidthPercent / 100
  const statsCols = Math.floor(statsWidth / (statText.cw * characterScale))
  const messageFont = logText.fs * messageScale
  const messageRow = logText.ch * messageScale
  const portraitAutoLines = portraitMessageRows(usableHeight)
  // Keep room for attached spells and the log's automatic height or its first requested row.
  const reservedLogRows = Math.min(msgRows, options.autoMessageLines ? portraitAutoLines : 1)
  const reservedForStats = touchPanelHeight(bands, {
    character: 0, spells: spellHeight, messages: reservedLogRows * messageRow + MOBILE_GAP + interactRoom,
  }, 'character')
  const requestedStatsSize = options.characterRows ? { rows: options.characterRows, aboveControls: barTop - top, reserved: reservedForStats } : undefined
  // In landscape the map and list share one row below the scrollable character sheet.
  const sidebarHeight = minimap ? Math.min(mapHeight, (contentBottom - top) / 2) : monsters ? MONSTER_ROW : 0
  const statsRoom = contentBottom - top - (sidebarHeight ? sidebarHeight + MOBILE_GAP : 0)
  const statsHeight = !stats ? 0 : portrait ? portraitStatsHeight(usableHeight, statsRow, compact, requestedStatsSize)
    : visibleStatsHeight(statsRoom, statsRow, options.characterRows || (compact ? COMPACT_STATS_ROWS : 8))
  const editorWidth = touch && !options.hideEditTouchLayout ? CORNER_CONTROL_SIZE : 0
  const controlsWidth = (1 + Number(fullscreen)) * CORNER_CONTROL_SIZE + editorWidth
  const controlsLeft = statLeft - CORNER_CONTROL_SIZE - MOBILE_GAP
  const messageRight = portrait ? messageLeft + widthFor('messages') : controlsLeft - MOBILE_GAP - editorWidth
  // Fit the panel above the compass. In the shortest windows it sits to the right of the log and compass.
  const aboveCompass = barTop - top - 2 * MOBILE_GAP
  const panelBesideLog = !portrait && panelCell > 0 && aboveCompass < FOLDED_PANEL_HEIGHT + messageRow
  const panelLeft = panelBesideLog ? left + leftBankWidth + MOBILE_GAP : left
  const panelWidth = (portrait ? right - controlsWidth : messageRight) - panelLeft
  const landscapeCell = portrait ? 0 : Math.min(panelCell, Math.floor((panelWidth - PANEL_FRAME) / 2), Math.max(PANEL_CELL, aboveCompass - messageRow - MOBILE_GAP))
  const minimumPanelHeight = landscapeCell > 0 ? (options.panelButtons ? landscapeCell + PANEL_FRAME : FOLDED_PANEL_HEIGHT) : 0
  const messageColumnWidth = (panelBesideLog ? panelLeft - MOBILE_GAP : messageRight) - messageLeft
  const messageWidth = messageColumnWidth * options.messageWidthPercent / 100
  // In portrait, hang the message prefix in the safe-area gutter beside the character sheet.
  const messageGutter = portrait ? GUTTER : 0
  const messageCols = Math.floor(messageWidth / (logText.cw * messageScale)) + Number(portrait)
  const landscapeLogRoom = aboveCompass - (panelBesideLog ? 0 : minimumPanelHeight)
  const landscapeLines = Math.floor(landscapeLogRoom / messageRow)
  // Leave room for the dungeon and any panels stacked with the log, measured at the chosen text scale.
  const reserved = interactRoom + touchPanelHeight(bands, { character: statsHeight, spells: spellHeight, messages: 0 }, 'messages')
  const autoLines = portrait ? portraitAutoLines
    : minimumPanelHeight > 0 && !panelBesideLog ? Math.min(3, landscapeLines) : 3
  const availableLines = portrait ? portraitMessageCapacity(usableHeight, barTop - top, reserved, messageRow) : landscapeLines
  const lines = Math.max(1, Math.min(msgRows, availableLines, options.autoMessageLines ? autoLines : Infinity))
  const messageHeight = stats ? lines * messageRow : 0
  // Reserve the log's lines before wrapping a vertical panel above them.
  const panelCapacity = Math.max(landscapeCell, barTop - top - 2 * MOBILE_GAP - messageHeight - PANEL_FRAME)
  let landscapePanelHeight = minimumPanelHeight
  if (landscapeCell > 0 && options.panelButtons && options.panelVertical && !panelBesideLog) {
    const grid = panelGrid(options.panelButtons, landscapeCell, { height: panelCapacity }, false)
    landscapePanelHeight = grid.rows * landscapeCell + PANEL_FRAME
  }
  const panelTops = { character: barTop - MOBILE_GAP, spells: barTop - MOBILE_GAP, messages: barTop - MOBILE_GAP }
  const panelHeights = { character: statsHeight, spells: spellHeight, messages: messageHeight + (stats ? MOBILE_GAP : 0) + interactRoom }
  function placeColumn(panels: readonly TouchPanel[], foot: number) {
    for (let i = panels.length - 1; i >= 0; i--) {
      const panel = panels[i]
      foot -= panelHeights[panel]
      panelTops[panel] = foot
    }
  }
  let panelsTop = barTop - MOBILE_GAP
  if (portrait) {
    for (let i = bands.length - 1; i >= 0; i--) {
      const { left, right } = bands[i]
      const leftHeight = columnHeight(left, panelHeights)
      const rightHeight = columnHeight(right, panelHeights)
      const bandTop = panelsTop - Math.max(leftHeight, rightHeight)
      // The pair shares a top edge in Rows. The Columns layout anchors both stacks by the controls.
      placeColumn(left, bands.length > 1 ? bandTop + leftHeight : panelsTop)
      placeColumn(right, bands.length > 1 ? bandTop + rightHeight : panelsTop)
      panelsTop = bandTop
    }
  }
  const viewHeight = portrait ? Math.max(1, panelsTop) : height
  const sheetTop = portrait ? panelTops.character : top
  const spellTop = portrait ? panelTops.spells : landscapeSpellTop
  const cell = portrait ? Math.min(panelCell, Math.floor((panelWidth - PANEL_FRAME) / 2), Math.max(PANEL_CELL, Math.floor(viewHeight / 3))) : landscapeCell
  const panelTop = top + MOBILE_GAP
  const actionPanel = cell > 0 ? {
    cell, box: { left: panelLeft, top: panelTop, width: panelWidth, height: portrait || panelBesideLog ? cell : panelCapacity },
  } : null
  const portraitSidebarTop = top + MOBILE_GAP + (actionPanel ? Math.max(FOLDED_PANEL_HEIGHT, cell + PANEL_FRAME) + MOBILE_GAP : 0)
  const portraitSidebarRoom = Math.max(0, viewHeight - portraitSidebarTop)
  const portraitMapHeight = Math.min(mapHeight, viewHeight / 3)
  const portraitListRoom = portrait && minimap && monsters ? MOBILE_GAP + PORTRAIT_MONSTER_LIST_HEIGHT : 0
  // Fit zoom against a stable viewport with room for the full touch HUD.
  const referenceHeight = Math.min(height, host.smallViewportHeight || height)
  const referenceUsable = referenceHeight - GUTTER
  const fitPanelHeights = {
    character: requestedStatsSize ? statsHeight : Math.min(referenceUsable * 0.22, (compact ? COMPACT_STATS_ROWS : PORTRAIT_STATS_ROWS) * statsRow + MOBILE_GAP),
    messages: (options.autoMessageLines ? portraitMessageRows(referenceUsable) : lines) * messageRow,
    spells: Math.max(MOBILE_SPELL_HEIGHT, spellHeight),
  }
  const fitPanelsHeight = touchPanelHeight(bands, fitPanelHeights)
  const fitHeight = portrait ? Math.max(1, referenceUsable - barHeight - fitPanelsHeight - 2 * MOBILE_GAP) : referenceHeight
  const logTop = portrait ? Math.max(1, panelTops.messages) : panelTop + (landscapePanelHeight > 0 && !panelBesideLog ? landscapePanelHeight + MOBILE_GAP : 0)
  const panelBoxes = {
    messages: { left: messageLeft - messageGutter, top: logTop, width: Math.max(0, messageWidth + messageGutter), height: messageHeight },
    character: { left: sheetLeft, top: sheetTop, width: statsWidth, height: statsHeight },
    spells: { left: spellLeft, top: spellTop, width: spellWidth, height: Math.max(0, spellHeight - MOBILE_GAP) },
  }
  const rect = (x: number, y: number, w: number, h: number) => ({
    x: (x - grid.ox) / grid.cw, y: (y - grid.oy) / grid.ch, w: Math.max(0, w) / grid.cw, h: Math.max(0, h) / grid.ch,
  })
  const view = rect(0, 0, dungeonRight, viewHeight)
  const cells: GameLayout = {
    view,
    band: rect(0, 0, 0, 0),
    clear: portrait ? view : rect(0, top, dungeonRight, height - top),
    messages: rect(panelBoxes.messages.left, panelBoxes.messages.top, panelBoxes.messages.width, panelBoxes.messages.height),
    stats: rect(panelBoxes.character.left, panelBoxes.character.top, panelBoxes.character.width, panelBoxes.character.height),
    sidebar: portrait
      ? rect(left, portraitSidebarTop, Math.min(panelWidth, 180, usableWidth / 2), Math.min(portraitSidebarRoom, portraitMapHeight + portraitListRoom))
      : rect(statLeft, top + statsHeight, statWidth, contentBottom - top - statsHeight - MOBILE_GAP),
  }
  const chatHeight = chatCaptionHeight(grid.ch)
  // Keep room for the map and at least two monster rows when chat shares the sidebar.
  const sidebarContentHeight = minimap ? 2 * MONSTER_ROW : monsters ? MONSTER_ROW : 0
  const sidebarChatHeight = !portrait && cells.sidebar.h * grid.ch >= sidebarContentHeight + chatHeight
    ? chatHeight : 0
  const launcherLeft = left + leftBankWidth + MOBILE_GAP + Number(drawerInGap && !options.swapControls) * gapButton
  const launcherRight = Math.min(dungeonRight, rightBankLeft - Number(drawerInGap && options.swapControls) * gapButton) - GUTTER
  const chatLauncher = !portrait && !sidebarChatHeight ? {
    left: launcherLeft, top, width: Math.max(0, launcherRight - launcherLeft), height: bottom - top,
  } : null
  const drawerCrosses = (x: number, w: number) => drawerLeft < x + w && drawerLeft + TOUCH_BUTTON_H > x
  const drawerTop = Math.max(top,
    drawerCrosses(left, messageWidth) ? logTop + messageHeight : top,
    drawerCrosses(statLeft, statWidth) ? contentBottom : top,
    drawerCrosses(spellLeft, spellWidth) && spellHeight ? spellTop + spellHeight : top,
  )
  const landscapeShortcuts = drawerInGap ? { left: drawerLeft, top: drawerTop, bottom } : null
  return {
    cells, panelBoxes, portrait, portraitMapHeight, fitHeight, text, statsFont, statsRow, statsCols, compactCharacterPanel: compact, messageFont, messageRow, messageCols, messageGutter, lines,
    left, right, bottom, barTop, rowHeight, dpadWidth: banks.movement, actionWidth: banks.actions, rightBankLeft, rightBankWidth, bankGap, swapped: options.swapControls, controlSpace,
    sidebarChatHeight, chatLauncher, actionPanel, controlsLeft, dockLeft, dockInteract, landscapeShortcuts,
    interactBottom: dockInteract ? barTop - spellTop + MOBILE_GAP : portrait ? barTop - viewHeight + 6 : MOBILE_GAP,
    spellTop, spellLeft, spellWidth, spellHeightLimit,
  }
}
