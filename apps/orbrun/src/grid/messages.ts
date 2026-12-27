/**
 * The message pane on the grid.
 *
 * messages.js keeps `#messages` scrolled to its bottom inside a container
 * `msg_height` lines tall, each message a `pre-wrap` div with a prefix glyph
 * (`_` in lightgray for a new turn, darkgray for a new command, a blank
 * otherwise) and the formatted text; `#more` is the line under the
 * container, shown while the server waits on a `--more--`, with the
 * server's `more_text` when it sent one. The text cursor is appended to the
 * last message while the game reads a line there.
 *
 * On the grid the pane is `rows` rows of messages and the more row: the log's
 * lines wrapped to the pane's width, the last `rows` of them shown, scrolled
 * back `offset` lines when the player is reading the log. Pure: a log in,
 * rows out.
 */
import type { MessageLog } from '@orbrun/webtiles'
import { fromFormatted, wrapRow, type Row } from './rows'
import { getTranslationRevision, isZh, tMore } from '../i18n'
import { gameMessageText } from '../i18n/messages'

/** style.css `.prefix_glyph.turn_marker`: lightgray; `.command_marker`: darkgray */
const TURN_MARKER = 7
const COMMAND_MARKER = 8
/** the text cursor, on the last message while the game reads a line there */
const CURSOR = { text: '_', cls: 'text-cursor' }

export interface PaneRows {
  /** the message rows, oldest first, exactly `rows` long (blank rows at the top when the log is short) */
  lines: Row[]
  /** the `--more--` row: the server's text while a more is pending, else empty */
  more: Row
  /** lines scrolled back past the end of the log, clamped to what the log holds */
  offset: number
}

type LogLine = MessageLog['lines'][number]

/** a message's wrapped rows, kept with what they were wrapped from: the pane is drawn again with every message, the log's old ones unchanged */
const wrapped = new WeakMap<LogLine, { text: string; revision: number; channel: LogLine['channel']; marker: LogLine['marker']; width: number; rows: Row[] }>()

/** one message as wrapped rows, the marker on the first; `tail` runs on from it */
function wrapLine(l: LogLine, width: number, tail: Row, revision: number): Row[] {
  const kept = tail.length ? undefined : wrapped.get(l)
  if (kept && kept.revision === revision && kept.text === l.text && kept.channel === l.channel && kept.marker === l.marker && kept.width === width) return kept.rows
  const marker: Row = [{ text: l.marker ? '_' : ' ', fg: l.marker === 'turn' ? TURN_MARKER : COMMAND_MARKER }]
  const row = fromFormatted(gameMessageText(l.text, l.channel))
  const rows = wrapRow(tail.length ? [...row, ...tail] : row, Math.max(1, width - 1)).map((r, i) => (i === 0 ? [...marker, ...r] : [{ text: ' ' }, ...r]))
  if (!tail.length) wrapped.set(l, { text: l.text, revision, channel: l.channel, marker: l.marker, width, rows })
  return rows
}

/**
 * The pane's rows: the last `rows` wrapped lines of the log, less `offset`
 * scrolled back, the text cursor on the last line while the game reads
 * there, and the more row. `typed` is what has been typed of a line the
 * game reads there (bindings.ts typedInLog): it runs on from the prompt,
 * wrapped with it, the cursor after it.
 */
export function paneRows(log: MessageLog, rows: number, width: number, offset = 0, typed?: string): PaneRows {
  const newest: Row[] = []
  const last = log.lines.length - 1
  const tail = typed === undefined ? [] : [{ text: typed }, CURSOR]
  const revision = getTranslationRevision()
  // If the window fills, the skipped history cannot affect the offset clamp.
  const limit = rows + Math.ceil(Math.max(0, offset))
  for (let i = last; i >= 0 && newest.length < limit; i--) {
    const wrapped = wrapLine(log.lines[i], width, i === last ? tail : [], revision)
    for (let j = wrapped.length - 1; j >= 0 && newest.length < limit; j--) newest.push(wrapped[j])
  }
  const maxOffset = Math.max(0, newest.length - rows)
  offset = Math.max(0, Math.min(offset, maxOffset))
  const start = Math.ceil(offset)
  const shown = newest.slice(start, start + rows).reverse()
  if (log.textCursor && typed === undefined && offset === 0 && shown.length) shown[shown.length - 1] = [...shown[shown.length - 1], CURSOR]
  while (shown.length < rows) shown.unshift([])
  const rawMore = log.moreText || '--more--'
  const more: Row = log.more ? [{ text: isZh() ? tMore(rawMore) : rawMore }] : []
  return { lines: shown, more, offset }
}
