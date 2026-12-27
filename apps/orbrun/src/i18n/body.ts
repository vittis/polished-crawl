// Describe overlays arrive as pre-arranged text, so the DOM translator never
// sees a sentence on its own: property rows come as "rPois:     It protects…"
// and the label/value share one text node. This runs on the assembled body
// before it is rendered: translate the label (property token), then the
// sentence, and re-pad so the value column stays where the engine put it.

import { isZh, t } from './index'
import { propLabel } from './items'
import { egoHeading, translateEgoProse, WEAPON_EGO_LABELS } from './egos'
import { matchTitle, spellField, spellSchools, spellTrainingSkill, translateNoiseRow, translateStatPreview } from './titles'
import { sliceDcss } from '../game/dcss-colors'
import { spellRestriction } from './spell-reasons'

function displayWidth(s: string): number {
  let n = 0
  for (const ch of s) n += /[^\x00-\xff]/.test(ch) ? 2 : 1
  return n
}

// Stat rows arrive as colour-tagged cells ("<lightgrey>Max HP: 10  </lightgrey>
// <lightgrey>Will: +  </lightgrey>"), so a label can be preceded by opening or
// closing tags and can contain spaces ("Max HP", "Base armour rating"). Match
// the tag/space prefix separately and keep it verbatim; the label itself never
// carries markup.

/** Translate a row label: property tokens first, then the dictionary. */
function labelOf(raw: string): string {
  if (DESCRIBE_LABELS[raw]) return DESCRIBE_LABELS[raw]
  const ego = egoHeading(raw)
  if (ego) return ego
  const prop = propLabel(raw)
  if (prop !== raw) return prop
  const lower = propLabel(raw.toLowerCase())
  if (lower !== raw.toLowerCase()) return lower
  const brand = t(raw.toLowerCase())
  if (brand !== raw.toLowerCase()) return brand
  return t(raw)
}

// --- engine-composed lines the dictionary cannot key -----------------------
//
// Talisman form panels are assembled in C++ from fragments that never reach the
// dictionary as a whole line: the "Melds:" list, the suppressed-mutation list,
// and the "Your skill: …; use (s) to set …" hint. Run through the generic cell
// matcher they either stay English or, worse, fall into the item-name fallback
// in dom.ts, which quarantines every leftover word ("（Melds:）身体…").
// These rules rebuild the complete line in Chinese, and return null when any
// piece is unknown so the line stays coherently English.

const EQUIP_SLOT_ZH: Record<string, string> = {
  'Weapon': '武器',
  'Shield': '盾牌',
  'Body Armour': '身体护甲',
  'Gloves': '手套',
  'Boots': '靴子',
  'Helmet': '头盔',
  'Cloak': '斗篷',
  'Amulet': '护符',
  'Ring': '戒指',
  'Barding': '马铠',
  'Gizmo': '装置',
  'All Equipment': '全部装备',
  'All Weapons and Armour': '全部武器与护甲',
}

const SUPPRESSED_ZH: Record<string, string> = {
  'Anatomy': '解剖结构',
  'Substance': '物质',
  'Blood': '血液',
  'Bones': '骨骼',
  'Hands': '双手',
}

/** item_prefix() tokens as the describe footer prints them. */
const MENU_PREFIX_ZH: Record<string, string> = {
  'identified': '已鉴定',
  'unidentified': '未鉴定',
  'artefact': '神器',
  'worn': '已穿戴',
  'cursed': '被诅咒',
  'bound': '已束缚',
  'emergency_item': '应急物品', 'good_item': '优质物品', 'bad_item': '劣质物品',
  'useless_item': '无用物品', 'equipped': '已装备', 'potion': '药水',
  'evil_item': '邪恶物品', 'forbidden': '禁用', 'dangerous_item': '危险物品',
  'stationary': '不可移动', 'enchanted': '已附魔', 'ego': '带特殊属性',
  'melee': '近战', 'ranged': '远程', 'unrand': '固定神器',
  'spellbook': '法术书', 'evoker': '可唤发物品',
  'armour': '护甲', 'weapon': '武器', 'jewellery': '首饰', 'missile': '投掷物',
  'book': '书籍', 'wand': '魔杖', 'staff': '法杖', 'scroll': '卷轴',
  'magical staff': '魔法杖', 'misc': '杂项', 'food': '食物', 'removed rod': '已移除的魔棒',
  'orb': '宝珠', 'corpse': '尸体', 'gold': '金币', 'rune': '符文', 'gem': '宝石',
  'talisman': '护符', 'gizmo': '装置', 'bauble': '饰物',
}

/** "Body Armour, Gloves, Boots" → "身体护甲、手套、靴子" (null if any unknown). */
function translateList(raw: string, table: Record<string, string>): string | null {
  const parts = raw.split(/\s*,\s*/).filter(Boolean)
  if (!parts.length) return null
  const title = (s: string): string => s.replace(/\b[a-z]/g, (c) => c.toUpperCase())
  const zh = parts.map((p) => {
    const hit = table[p] ?? table[title(p)]
    if (hit) return hit
    return t(p) !== p ? t(p) : null
  })
  return zh.every((z): z is string => z != null) ? zh.join('、') : null
}

/** Complete-line rules for computed describe lines; null keeps the original. */
function translateComputedLine(line: string): string | null {
  const lead = line.slice(0, line.length - line.trimStart().length)
  const plain = line.replace(/<[^>]*>/g, '').trim()

  const will = /^Enemy Willpower:\s+([+-]?\d+)(?:\s+\(max\s+([+-]?\d+)\))?$/i.exec(plain)
  if (will) return `${lead}敌方意志：${will[1]}${will[2] ? `（最大 ${will[2]}）` : ''}`
  const found = /^You found it on Dungeon (\d+)\.$/i.exec(plain)
  if (found) return `${lead}你在地城第 ${found[1]} 层找到了它。`
  const foundShort = /^Found it on Dungeon (\d+)\.?$/i.exec(plain)
  if (foundShort) return `${lead}在地城第 ${foundShort[1]} 层找到。`

  // Item details sometimes render the ego as a standalone title rather than
  // as the suffix of the item name (for example, "Of repulsion").
  if (/^(?:'Of .+'\s*:?|Of .+)$/i.test(plain)) {
    const translated = egoHeading(plain.replace(/:$/, ''))
    if (translated) return `${lead}${translated}`
  }

  const melds = /^Melds: (.+)$/.exec(plain)
  if (melds) {
    const list = translateList(melds[1], EQUIP_SLOT_ZH)
    return list ? `${lead}融合部位：${list}` : null
  }

  const suppressed = /^Mutations Suppressed: (.+)$/.exec(plain)
  if (suppressed) {
    const list = translateList(suppressed[1], SUPPRESSED_ZH)
    return list ? `${lead}抑制的突变：${list}` : null
  }

  // Technical tokens after this label are stash-search syntax; only the label
  // is prose. Without this rule the line fell into the item-name fallback and
  // came out as "（Menu/colouring) （prefixes:) …".
  const stash = /^Stash search prefixes: (.+)$/.exec(plain)
  if (stash) return line.replace('Stash search prefixes: ', '储藏搜索词（请用原文搜索）：')

  const menuPrefix = /^Menu\/colouring prefixes: (.+)$/.exec(plain)
  if (menuPrefix) {
    const joined = /^(.*?)\b(magical staff|removed rod|potion|armour|weapon|jewellery|missile|book|wand|staff|scroll|food|misc|orb|corpse|gold|rune|gem|talisman|gizmo|bauble)(SPELLSET_PLACEHOLDER)?$/.exec(menuPrefix[1])
    if (joined) {
      const prefixTokens = joined[1].match(/\([^)]*\)|\S+/g) ?? []
      const prefix = prefixTokens.map((token) => MENU_PREFIX_ZH[token] ?? token)
      return `${lead}菜单/着色前缀：${[...prefix, MENU_PREFIX_ZH[joined[2]]].join(' ')}${joined[3] ?? ''}`
    }
    const combined = /^(.+?)\s+(.+)$/.exec(menuPrefix[1])
    if (combined) {
      const category = MENU_PREFIX_ZH[combined[2]]
      const flags = combined[1].match(/\([^)]*\)|\S+/g) ?? []
      const localizedFlags = flags.map((flag) => MENU_PREFIX_ZH[flag] ?? MENU_PREFIX_ZH[`(${flag})`] ?? flag)
      if (category) return `${lead}菜单/着色前缀：${localizedFlags.join(' ')} ${category}`
    }
    const tokens = menuPrefix[1].match(/\([^)]*\)|\S+/g) ?? []
    const zh = tokens.map((tag) => {
      const parenthesized = tag.startsWith('(') && tag.endsWith(')')
      const key = parenthesized ? tag.slice(1, -1) : tag
      const hit = MENU_PREFIX_ZH[key]
      return hit ? `${parenthesized ? '（' : ''}${hit}${parenthesized ? '）' : ''}` : tag
    })
    return `${lead}菜单/着色前缀：${zh.join(' ')}`
  }

  // "Your skill: 0.0; use (s) to set 7.0 as a target for Shapeshifting."
  // "Your (base) skill: 12.3." — the target hint is optional.
  const skill = /^Your (\(base\) )?skill:\s+(\d+(?:\.\d+)?)(?:; use \(s\) to set (\d+(?:\.\d+)?) as a target for (.+?))?\.?$/.exec(plain)
  if (skill) {
    const outer = splitCell(line)
    const head = `${outer.pre}你的${skill[1] ? '基础' : ''}技能：${skill[2]}`
    if (!skill[3]) return `${head}。${outer.post}`
    const exact = t(skill[4])
    const lower = skill[4].toLowerCase()
    const fallback = t(lower)
    const name = exact !== skill[4] ? exact : fallback !== lower ? fallback : skill[4]
    const key = /(?:<[a-z]+>)*\(s\)(?:<\/?[a-z]+>)*/i.exec(line)?.[0] ?? '(s)'
    return `${head}；按 ${key} 将${name}的训练目标设为 ${skill[3]}。${outer.post}`
  }

  return null
}

/** Translate one "Label: value" cell, re-padding the value to its old column. */
function translateCell(cell: string): string {
  // A closing colour tag belongs to the cell, not to the value: a dictionary
  // hit returns plain text, so put the tag back rather than dropping it.
  const tail = /((?:<\/[a-zA-Z]+>)+)$/.exec(cell)?.[1] ?? ''
  const body = tail ? cell.slice(0, -tail.length) : cell
  const m = /^((?:\s|<[^>]+>)*)([^<\s][^<:]{0,39}?):(\s+)(.+)$/.exec(body)
  if (m) {
    const [, lead, rawLabel, spaces, rawValue] = m
    const label = labelOf(rawLabel)
    const value = t(rawValue)
    // A label translated while its value stays English would print half a
    // sentence. Keep the whole cell English instead; the panel can fall back.
    if (value === rawValue && /[A-Za-z]{3,}/.test(rawValue.replace(/<[^>]*>/g, ''))
      && label !== rawLabel) {
      return cell
    }
    if (label !== rawLabel || value !== rawValue) {
      const target = displayWidth(rawLabel) + spaces.length
      const pad = Math.max(1, target - displayWidth(label))
      return tidy(`${lead}${label}:${' '.repeat(pad)}${value}${tail}`)
    }
  }
  // Labels outside the property table ("Base armour rating", "Encumbrance
  // rating") are ordinary dictionary keys: try the whole cell.
  const trimmed = body.trim()
  if (!trimmed) return cell
  const whole = t(trimmed)
  if (whole === trimmed) return cell
  return body.slice(0, body.length - body.trimStart().length) + tidy(whole) + tail
}

/** Translate one pre-split cell (table header, label/value, lone word). */
function translateCellText(text: string): string {
  // Label-only cell (the value lives in the next column).
  const labelOnly = /^([^\s<][^<:]{0,39}?):$/.exec(text)
  if (labelOnly) {
    const label = labelOf(labelOnly[1])
    if (label !== labelOnly[1]) return label + ':'
  }
  const cell = translateCell(text)
  if (cell !== text) return cell
  const whole = t(text)
  return whole !== text ? tidy(whole) : text
}

const stripTags = (s: string): string => s.replace(/<[^>]*>/g, '')

/** Split a cell into leading markup/space, plain core, trailing markup/space. */
function splitCell(piece: string): { pre: string; core: string; post: string } {
  const pre = /^(?:\s|<[^>]+>)*/.exec(piece)?.[0] ?? ''
  const rest = piece.slice(pre.length)
  const post = /(?:\s|<[^>]+>)*$/.exec(rest)?.[0] ?? ''
  return { pre, core: rest.slice(0, rest.length - post.length), post }
}

/**
 * Re-flow one pre-arranged line cell by cell. The engine pads columns with
 * runs of spaces; replacing a label with a shorter (or wider) Chinese one must
 * keep every following cell at its original display column, otherwise the
 * transposed talisman table turns into ragged columns. Returns null when
 * nothing changed.
 */
function reflowCells(pieces: string[]): string | null {
  const starts: number[] = []
  let col = 0
  for (let i = 0; i < pieces.length; i++) {
    if (i % 2 === 0) starts[i] = col
    col += displayWidth(stripTags(pieces[i]))
  }
  let out = ''
  let pos = 0
  let emitted = false
  let changed = false
  for (let i = 0; i < pieces.length; i += 2) {
    const piece = pieces[i]
    const target = starts[i]
    if (!piece) continue
    const { pre, core, post } = splitCell(piece)
    const lead = core.slice(0, core.length - core.trimStart().length)
    const text = core.trim()
    if (!text) {
      // Tag-only / whitespace-only cell: keep it verbatim.
      out += piece
      pos += displayWidth(stripTags(piece))
      continue
    }
    // A tag inside the text itself (mid-sentence colour change) is left alone:
    // translating it would drop the markup.
    const translated = core.includes('<') ? text : translateCellText(text)
    const gap = emitted ? Math.max(1, target - pos) : Math.max(0, target - pos)
    out += ' '.repeat(gap) + pre + lead + translated + post
    pos = pos + gap + displayWidth(lead) + displayWidth(translated)
    emitted = true
    if (translated !== text) changed = true
  }
  return changed ? out.trimEnd() : null
}

const FORM_COLUMNS: Record<string, string> = {
  AC: '防御力', EV: '闪避', HP: '生命值', MP: '法力值',
  'Jolt damage': '电击伤害',
  'Surge Dmg': '爆发伤害', 'Glimmer Dmg': '微光伤害',
  'Watery Grave Dmg': '水葬伤害',
}

/** Widen a scaling table as a unit rather than shifting just its header. */
function reflowFormTable(lines: string[]): string[] | null {
  const plain = lines.map(stripTags)
  if (!/^ +Skill\b/.test(plain[0]) || !/^-{6,}\s*$/.test(plain[1]) ||
      !['Min', 'Max', 'Cur'].every((key, i) => plain[i + 2].startsWith(`${key}  `))) return null
  const cells = (line: string) => [...line.matchAll(/\S+(?: \S+)*/g)]
  const headers = cells(plain[0])
  const rows = plain.slice(2).map(cells)
  if (!headers.length || !rows.every(row => row.length === headers.length + 1)) return null
  const names = headers.map(([name]) => FORM_COLUMNS[name] ?? translateCellText(name))
  const labels = rows.map(([label]) => translateCellText(label[0]))
  const starts = [0]
  for (let i = 0; i < headers.length; i++) {
    const width = i === 0 ? Math.max(...labels.map(displayWidth)) :
      Math.max(displayWidth(names[i - 1]), ...rows.map(row => displayWidth(row[i][0])))
    // Keep at least three spaces so renderBodyLines keeps the row together.
    starts.push(Math.max(headers[i].index!, starts[i] + width + 3))
  }
  const render = (cols: string[]) => cols.reduce((out, cell, i) =>
    out + ' '.repeat(Math.max(0, starts[i] - displayWidth(stripTags(out)))) + cell, '')
  const last = headers.length
  const ruleWidth = Math.max(plain[1].trimEnd().length,
    starts[last] + Math.max(displayWidth(names[last - 1]), ...rows.map(row => displayWidth(row[last][0]))))
  return [render(['', ...names]), '-'.repeat(ruleWidth), ...rows.map((row, i) =>
    render(row.map((cell, j) => {
      const raw = sliceDcss(lines[i + 2], cell.index!, cell.index! + cell[0].length)
      const lead = /^(?:<[a-z]+>)*/i.exec(raw)![0]
      const colour = /<([a-z]+)>$/i.exec(lead)?.[1]
      const value = j === 0 ? labels[i] : cell[0]
      return colour ? `<${colour}>${value}</${colour}>` : value
    })))]
}

// A row label is a short Latin phrase at the start of the line ("Max HP",
// "Base armour rating", "Attack"), optionally behind colour tags. Keep it
// tight: a prose sentence rarely starts with 1–40 word characters and a colon.
const LABEL_ROW = /^\s*(?:<[^>]+>)*(?:[A-Za-z][\w .'+-]{0,38}?|'Of [^'\n]+')(?:<[^>]+>)*:\s+\S/i
const DESCRIBE_LABELS: Record<string, string> = {
  School: '学派', Schools: '学派', Fail: '失败率', Failure: '失败率', Level: '等级', Power: '威力',
  'Enemy Willpower': '敌方意志', 'Max HP': '最大生命', 'Max MP': '最大法力',
  'Base armour rating': '基础护甲值', 'Base damage': '基础伤害', 'To-hit': '命中',
  'Willpower': '意志', 'Magic resistance': '魔法抗性', 'Search terms': '搜索词',
  'Stored search terms': '已保存搜索词',
  Damage: '伤害', Range: '射程', Noise: '噪音', Defences: '防御', Defence: '防御',
  Resists: '抗性', Resistances: '抗性', Misc: '其他', Status: '状态', Quote: '引言',
  Attack: '攻击', Speed: '速度', AC: '护甲', EV: '闪避', Will: '意志',
}

// These lines are complete sentences with their own optional indented
// continuation ("At current training…"), so the property-row merger must leave
// them alone.
const COMPUTED_START = /^\s*(?:<[^>]+>)*(?:Melds:|Mutations Suppressed:|Your (?:\(base\) )?skill:)/

/** Translate the property/value rows and stray sentences of a describe body. */
export function translateBody(body: string, spell = false, lineOverride?: (line: string) => string | null): string {
  if (!isZh() || !body) return body
  body = body.split(/(\n[ \t]*\n)/).map((block, i) => {
    if (i % 2) return block
    const plain = stripTags(block).trim()
    const noTargets = spell ? spellRestriction(plain, t) : null
    if (noTargets) {
      const outerColor = /^(\s*<([a-z]+)>)[\s\S]*?(<\/\2>\s*)$/i.exec(block)
      return outerColor ? `${outerColor[1]}${noTargets}${outerColor[3]}` : noTargets
    }
    if (plain.startsWith('Miscasting this spell ') && plain.includes('\n')) {
      const detail = translateSpellDetail(plain.replace(/\s+/g, ' '))
      if (detail) {
        const outerColor = /^(\s*<([a-z]+)>)[\s\S]*?(<\/\2>\s*)$/i.exec(block)
        return outerColor ? `${outerColor[1]}${detail}${outerColor[3]}` : detail
      }
    }
    // Single lines are handled below with their markup intact.
    if (!plain.includes('\n')) return block
    const row = /^([^:\n]{1,40}):\s+([\s\S]+)$/.exec(plain)
    const explanation = translateEgoProse(row ? row[2] : plain)
    if (!explanation) return block
    if (!/<[^>]+>/.test(block)) return (row ? `${labelOf(row[1])}：` : '') + explanation
    const outerColor = /^(\s*<([a-z]+)>)([\s\S]*?)(<\/\2>\s*)$/i.exec(block)
    if (outerColor && !/<[^>]+>/.test(outerColor[3])) {
      return `${outerColor[1]}${row ? `${labelOf(row[1])}：` : ''}${explanation}${outerColor[4]}`
    }
    if (row) {
      const labelled = /^(\s*(?:<[^>]+>)*)([^:<\n]{1,40})((?:<[^>]+>)*:\s*(?:<\/[^>]+>\s*)*)([\s\S]+)$/.exec(block)
      if (labelled && !/<[^>]+>/.test(labelled[4].replace(/<\/?[a-z]+>\s*$/i, ''))) {
        const trailing = /(<\/?[a-z]+>\s*)$/i.exec(labelled[4])?.[1] ?? ''
        return `${labelled[1]}${labelOf(row[1])}${labelled[3].replace(/:\s*/, '：').trimEnd()}${explanation}${trailing}`
      }
    }
    const leadSwitch = /^(\s*<[a-z]+>)([\s\S]*?)(<\/?[a-z]+>\s*)?$/i.exec(block)
    if (leadSwitch && !/<[^>]+>/.test(leadSwitch[2])) {
      return `${leadSwitch[1]}${row ? `${labelOf(row[1])}：` : ''}${explanation}${leadSwitch[3] ?? ''}`
    }
    return block
  }).join('')
  // The engine hard-wraps long property values ("Flame:  It burns victims,\n
  // dealing …"). Join indented continuation lines back onto their label so the
  // sentence can match; the overlay wraps the merged line again on screen.
  const raw = body.split('\n')
  const lines: string[] = []
  for (let i = 0; i < raw.length; i++) {
    const line = raw[i]
    if (spell && /^\s*(?:Miscasting this spell|With your current stats and equipment, training|Damage\s*:)/.test(stripTags(line))) {
      let value = line
      while (i + 1 < raw.length && raw[i + 1].trim() && !LABEL_ROW.test(raw[i + 1]) &&
        (/^\s*\[(?:Fire|Ice|Earth|Air)(?:\/(?:Fire|Ice|Earth|Air))+\]/.test(raw[i + 1]) ||
          (!/[.!?]\s*$/.test(stripTags(value)) && /^\s*[a-z]/.test(raw[i + 1])))) {
        value += ' ' + raw[++i].trim()
      }
      lines.push(value)
      continue
    }
    const label = LABEL_ROW.exec(line)
    if (label && !COMPUTED_START.test(line) && i + 1 < raw.length) {
      let value = line
      while (i + 1 < raw.length
        && /^\s{2,}\S/.test(raw[i + 1])
        && !LABEL_ROW.test(raw[i + 1])
        && !COMPUTED_START.test(raw[i + 1])
        && !/^\s*$/.test(raw[i + 1])) {
        value += ' ' + raw[i + 1].trim()
        i++
      }
      lines.push(value)
      continue
    }
    lines.push(line)
  }
  const formRows = new Map<number, string>()
  for (let i = 0; i + 4 < lines.length; i++) {
    if (!/^ +Skill\b/.test(stripTags(lines[i]))) continue
    reflowFormTable(lines.slice(i, i + 5))?.forEach((line, offset) => formRows.set(i + offset, line))
  }
  return lines.map((line, i) => {
    const formRow = formRows.get(i)
    if (formRow !== undefined) return formRow
    // Match the explanation before padding splits labels from values, and
    // before internal colour tags can cause the generic reflow to skip it.
    const plain = stripTags(line).replace(/\u0001/g, '').trim()
    const outerColor = /^(\s*<([a-z]+)>).*<\/\2>\s*$/i.exec(line)
    const keepColor = (text: string): string => outerColor ? `${outerColor[1]}${text}</${outerColor[2]}>` : text
    const override = lineOverride?.(line)
    if (override) return override.includes('<') ? override : keepColor(override)
    const shield = /^Base shield rating:\s*(\d+)\s+Encumbrance rating:\s*(\d+)\s+Max blocks\/turn:\s*(\d+)$/.exec(plain)
    if (shield) return keepColor(`基础格挡值：${shield[1]}  负重等级：${shield[2]}  每回合最多格挡：${shield[3]}`)
    const noise = translateNoiseRow(plain)
    if (noise) return keepColor(noise)
    const preview = plain.startsWith('Your ') ? translateStatPreview(plain) : null
    if (preview) return keepColor(preview)
    const experience = /^(\s*)\((\d+) xp, (\d+) skp\)$/.exec(line)
    if (experience) return `${experience[1]}（${experience[2]} 经验，${experience[3]} 技能点）`
    if (/^Base accuracy:\s*[+-]?\d+\s{2,}Base damage:\s*\d+\s{2,}Base attack delay:\s*\d+(?:\.\d+)?$/.test(plain)) {
      return line.replace(/(Base accuracy|Base damage|Base attack delay):[ \t]*/g, (_, key: string) =>
        `${{ 'Base accuracy': '基础命中', 'Base damage': '基础伤害', 'Base attack delay': '基础攻击延迟' }[key]}：`)
    }
    const armour = /^Base armour rating:\s*(\d+)(?:\s{2,}(Encumbrance rating|Evasion):\s*([+-]?\d+))?$/.exec(plain)
    if (armour) {
      const second = armour[2] === 'Evasion' ? '闪避' : '负重等级'
      return keepColor(`基础护甲值：${armour[1]}${armour[2] ? `       ${second}：${armour[3]}` : ''}`)
    }
    if (plain === 'This armour is completely useless to you: that is too small for you to equip!')
      return keepColor('这件护甲对你毫无用处：你体型太大，穿不上它！')
    const fullSpellMeta = /^Level:\s*(\d+)\s+Schools?:\s*([^:]+?)(?:\s+Fail:\s*.+)?$/.exec(plain)
    if (fullSpellMeta) {
      const failure = /\bFail:\s*(.*)$/.exec(line)?.[1]
      return `等级：${fullSpellMeta[1]}  学派：${spellSchools(fullSpellMeta[2])}${failure ? `  失败率：${failure}` : ''}`
    }
    const labelValue = /^([^:]{1,40}):\s*(.*)$/.exec(plain)
    const rawLabelRow = labelValue ? /^(\s*(?:<[^>]+>)*)([^:<]+?)(\s*(?:<[^>]+>)*:\s*(?:<\/[^>]+>\s*)*)(.*)$/.exec(line) : null
    const formatLabelRow = (title: string, translate: (value: string) => string): string => {
      if (!rawLabelRow) return keepColor(`${title}：${translate(labelValue![2])}`)
      const [, pre, , rawSep, rawVal] = rawLabelRow
      const sep = rawSep.replace(/^\s+/, '').replace(/:\s*/, '：').trimEnd()
      const valSplit = /^((?:<[^>]+>)*)([\s\S]*?)((?:<\/[^>]+>)*\s*)$/.exec(rawVal)
      if (!valSplit) return `${pre}${title}${sep}${translate(rawVal)}`
      return `${pre}${title}${sep}${valSplit[1]}${translate(valSplit[2])}${valSplit[3]}`
    }
    if (spell && labelValue) {
      const label = labelValue[1].trimEnd()
      if (label === 'Damage') return formatLabelRow('伤害', spellDamage)
      if (/^(?:Defences?|Resists?|Resistances)$/.test(label)) {
        return formatLabelRow(label.startsWith('Defence') ? '防御' : '抗性', spellDefence)
      }
      const field = SPELL_STATS[label]
      if (field) return formatLabelRow(field, spellStat)
    }
    const labelKey = labelValue?.[1].trimEnd()
    if (labelValue && labelKey && DESCRIBE_LABELS[labelKey]) {
      const label = DESCRIBE_LABELS[labelKey]
      if (/^(?:School|Schools|Defences|Resists|Resistances)$/.test(labelKey)) {
        return formatLabelRow(label, (v) => spellField(labelKey, v))
      }
      return formatLabelRow(label, (v) => v.replace(/\bmax\b/g, '最高').replace(/\bcollision\b/g, '撞击'))
    }
    const detail = translateSpellDetail(line)
    if (detail) return keepColor(detail)
    const itemDetail = translateItemDetail(line)
    if (itemDetail) return keepColor(itemDetail)
    const structured = matchTitle(plain)
    if (structured) return keepColor(structured)
    const egoRow = /^([^:]{1,40}):\s+(.+)$/.exec(plain)
    if (egoRow) {
      const original = egoRow[1]
      const explanation = translateEgoProse(egoRow[2])
      if (explanation) {
        const label = labelOf(original)
        const valueStart = line.indexOf(egoRow[2])
        if (valueStart >= 0 && /<[^>]+>/.test(line)) {
          const before = line.slice(0, valueStart)
          const labelStart = before.indexOf(original)
          if (labelStart >= 0) {
            const prefix = before.slice(0, labelStart) + label + before.slice(labelStart + original.length)
            return prefix.replace(':', '：') + explanation + line.slice(valueStart + egoRow[2].length)
          }
        }
        return keepColor(`${label}：${explanation}`)
      }
      // Even when the effect text is unfamiliar, translate its known heading
      // without losing the original effect or any inline colours.
      const heading = /^'Of .+'$/i.test(original) ? egoHeading(original)
        : Object.hasOwn(WEAPON_EGO_LABELS, original.toLowerCase()) ? WEAPON_EGO_LABELS[original.toLowerCase()] : undefined
      if (heading) return line.replace(original, heading).replace(':', '：')
    }
    const ego = translateEgoProse(plain)
    if (ego) return keepColor(ego)
    const weapon = translateWeaponCategory(plain)
    if (weapon) return keepColor(weapon)
    const computed = translateComputedLine(line)
    if (computed) return computed
    if (line.includes('\u0001')) {
      const parts = line.split('\u0001')
      const byPart = parts.map((p) => (/[A-Za-z]/.test(p) ? translateCell(p) : p))
      if (byPart.some((p, i) => p !== parts[i])) return byPart.join('\u0001')
      const unmarked = line.replace(/\u0001/g, '')
      const translated = translateCell(unmarked)
      if (translated !== unmarked) return translated
    }
    // Rows can carry several labelled cells separated by the engine's column
    // gaps ("Base armour rating: 2       Encumbrance rating: 0"): translate
    // each cell on its own and keep the following cells in their columns.
    const pieces = line.split(/(\s{2,})/)
    if (pieces.length > 1) {
      const out = reflowCells(pieces)
      if (out != null) return out
    }
    const cell = translateCell(line)
    if (cell !== line) return cell
    const trimmed = line.trim()
    if (!trimmed) return line
    const zh = t(trimmed)
    if (zh !== trimmed) return line.slice(0, line.length - line.trimStart().length) + tidy(zh)
    return line
  }).join('\n')
}

const SPELL_ELEMENTS: Record<string, string> = { Fire: '火', Ice: '冰', Earth: '土', Air: '气' }
const SPELL_STATS: Record<string, string> = {
  Accuracy: '命中', Cooldown: '冷却', 'Charge time': '蓄力时间', 'Max HP loss': '生命上限损失',
  'Bonus AC': '额外护甲', 'Self drain': '自身衰弱', Power: '威力', Range: '射程',
}
function spellStat(value: string): string {
  return value.replaceAll('max power:', '最大威力时：').replace(/\bturns?\b/g, '回合').replaceAll('N/A', '无')
}
function spellDamage(value: string): string {
  return value.replace(/\[(?:(?:Fire|Ice|Earth|Air)\/)+(?:Fire|Ice|Earth|Air)\]/g,
    list => list.replace(/\w+/g, word => SPELL_ELEMENTS[word]))
    .replace(/\bmax\b/g, '最高').replace(/\bcollision\b/g, '撞击').replace(/\bspace\b/g, '格')
    .replace(/\/arc\b/g, '/电弧').replace(/\bdeath\b/g, '即死')
}

function spellDefence(value: string): string {
  const labels: Record<string, string> = {
    AC: '护甲', EV: '闪避', SH: '格挡', Will: '意志', None: '无', Varies: '视情况而定',
    rF: '火抗', rC: '寒抗', rElec: '电抗', rPois: '毒抗', rNeg: '负能量抗性', rCorr: '抗腐蚀', rSteam: '蒸汽抗性',
    Flying: '飞行', gelatinous: '胶质', insubstantial: '无实体',
  }
  return value.replace(/\b\w+\b/g, word => Object.hasOwn(labels, word) ? labels[word] : word)
    .replaceAll('for icy explosions', '冰爆时').replaceAll('explosion only', '仅爆炸').replaceAll('main blast only', '仅主爆炸')
    .replaceAll('one beam each', '各对应一道射线')
}

function translateWeaponCategory(text: string): string | null {
  const match = /^This (.+?) falls into the [‘’'"](.+?)[‘’'"] category\.\s*(.*)$/.exec(text)
  if (!match) return null
  const [, weapon, category, tail] = match
  const skill = t(category)
  if (skill === category) return null
  const name = t(weapon)
  const fragments: Record<string, string> = {
    'It is extremely good for stabbing helpless or unaware enemies.': '它极其擅长刺杀无力反抗或毫无察觉的敌人。',
    'It is good for stabbing helpless or unaware enemies.': '它擅长刺杀无力反抗或毫无察觉的敌人。',
    'It is a one-handed weapon.': '这是一把单手武器。',
    'It is a two-handed weapon.': '这是一把双手武器。',
    'It can be used to attack enemies two spaces away.': '它能攻击两格外的敌人。',
    'It has an extended reach (target with [v]).': '它的攻击距离更远（按 [v] 选择目标）。',
    'It has an extended reach.': '它的攻击距离更远。',
    'It hits all enemies adjacent to the wielder, dealing less damage to those not targeted.': '它攻击持用者相邻的所有敌人，对非主要目标造成较低伤害。',
    'It hits all enemies adjacent to the wielder.': '它攻击持用者相邻的所有敌人。',
  }
  const sentences = tail.trim() ? tail.trim().split(/(?<=\.)\s+/) : []
  const translated = sentences.map((s) => fragments[s] ?? (t(s) !== s ? t(s) : null))
  if (translated.some((s) => s === null)) return null
  return `这把${name === weapon ? '武器' : name}属于“${skill}”类别。${translated.join('')}`
}

const MISCAST_EFFECTS: Record<string, string> = {
  'summons a nameless horror': '召唤无名恐怖',
  'anchors you in place': '将你定在原地',
  'slows you': '使你减速',
  'poisons you': '使你中毒',
  'corrodes you': '腐蚀你',
}

const MISCAST_DAMAGE: Record<string, string> = {
  irresistible: '无法抵抗的', draining: '汲取', fire: '火焰', cold: '寒冷',
  electric: '电击', electricity: '电击', fragmentation: '碎裂', poison: '毒素', acid: '酸',
}

// DCSS describe.cc composes separate effect alternatives, with damage last.
// Keep the "or" inside its elemental damage list separate from the effect list.
function translateMiscast(tail: string): string | null {
  const alternatives = tail.startsWith('either ')
  const effects = alternatives ? tail.slice(7) : tail
  const damage = /(?:^|(?:;\s*(?:or\s+)?|\s+or\s+))deals up to (\d+) (.+) damage$/.exec(effects)
  const prefix = damage ? effects.slice(0, damage.index) : effects
  const translated = prefix ? prefix.split(/;\s*(?:or\s+)?|\s+or\s+/).map((effect) => MISCAST_EFFECTS[effect]) : []
  if (translated.some((effect) => !effect)) return null
  if (damage) {
    const elements = damage[2].split(/,\s*(?:or\s+)?|\s+or\s+/).map((kind) => MISCAST_DAMAGE[kind])
    if (elements.some((element) => !element)) return null
    translated.push(`造成最多 ${damage[1]} 点${elements.join('或')}伤害`)
  }
  if (!translated.length || (alternatives && translated.length < 2)) return null
  return `施法失误会造成魔法污染，并${alternatives ? '可能' : '额外'}${translated.join('，或')}。`
}

function translateSpellDetail(line: string): string | null {
  const plain = stripTags(line).trim()
  const restriction = spellRestriction(plain, t)
  if (restriction) return restriction
  const support = /^(.+) supports the use of this spell\.$/.exec(plain)
  if (support) return `${t(support[1])}赞许使用此法术。`
  const living = /^(.+) creates living (.+) spells\.$/.exec(plain)
  if (living) return `${t(living[1])}会创造有生命的${t(living[2])}法术。`
  const paragon = /^Your paragon wields (.+)\.$/.exec(plain)
  if (paragon) return `你的白金典范手持${t(paragon[1])}。`
  const will = /^Chance to defeat your Will: (\d+)%$/.exec(plain)
  if (will) return `击破你意志的几率：${will[1]}%`
  const charges = /^You have harvested enough death to cast this spell (\d+) times?\. \(Maximum of (\d+)\.\)$/.exec(plain)
  if (charges) return `你收集的死亡之力足以施放此法术 ${charges[1]} 次（上限 ${charges[2]} 次）。`
  const servitor = /^Your servitor casts (.+)\.$/.exec(plain)
  if (servitor) return `你的法术仆从会施放${t(servitor[1])}。`
  const battlesphere = /^Your battlesphere fires when you cast (.+)\.$/.exec(plain)
  if (battlesphere) return `施放${battlesphere[1].split(/, (?:or )?| or /).map(name => t(name)).join('、')}时，你的战斗法球会发射。`
  const tailored: Record<string, string> = {
    'Your battlesphere is not activated by any of your spells.': '你掌握的法术都无法触发战斗法球。',
    'Your servitor is unable to mimic any of your spells.': '你的法术仆从无法模仿你掌握的任何法术。',
    'Your servitor can be imbued with this spell.': '可以将此法术灌注给你的法术仆从。',
    'Your servitor could be imbued with this spell if your spell success rate were higher.': '提高此法术的施放成功率后，即可将它灌注给法术仆从。',
    'This inflicts up to 40% magical contamination when cast by you.': '你施放此法术时，最多产生 40% 的魔法污染。',
    'This spell is empowered while you are enkindled.': '处于燃魔状态时，此法术会得到强化。',
    'You cannot be affected by this spell right now.': '你目前不会受到此法术影响。',
    'You currently have no enchantments that could be removed by this.': '你目前没有会被此法术消除的魔法效果。',
    'This spell cannot be performed via Aphotic Marionette.': '无法通过暗影傀儡施放此法术。',
    'When cast via Aphotic Marionette, this spell will affect the player instead.': '通过暗影傀儡施放时，此法术改为影响你。',
  }
  if (Object.hasOwn(tailored, plain)) return tailored[plain]
  if (/^You (?:aren't|are not) experienced enough to cast this spell\.$/.test(plain)) {
    return '你的经验等级不足，无法施放此法术。'
  }
  const miscast = /^Miscasting this spell causes magic contamination(?: and also (.+))?\.$/.exec(plain)
  if (miscast) return miscast[1] ? translateMiscast(miscast[1]) : '施放此法术失误会造成魔法污染。'
  const failureFloor = /^You cannot reach a failure rate of (\d+)% for this spell by training only its schools\.$/.exec(plain)
  if (failureFloor) return `仅训练此法术所属的学派，无法将它的失败率降至 ${failureFloor[1]}%。`
  const training = /^With your current stats and equipment, training (.+?) to ([\d.]+) would reduce (?:your|the) failure rate to (\d+)%\. This would take about ([\d.]+) XLs?\.?$/.exec(plain)
  if (training) {
    const skill = spellTrainingSkill(training[1]) ?? t(training[1])
    if (skill !== training[1]) return `以你当前的属性和装备，把${skill}训练到 ${training[2]} 可将失败率降到 ${training[3]}%。这大约需要 ${training[4]} 个等级。`
  }
  const sustain = /^(.+?) can sustain at most (one|two|three|four|five|six|seven|eight|nine|ten|\d+) (creatures?|martyred shades?) summoned by this spell\.$/i.exec(plain)
  if (sustain) {
    const counts: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' }
    const owner = sustain[1] === 'You' ? '你' : t(sustain[1])
    return `${owner}最多只能维持 ${counts[sustain[2].toLowerCase()] ?? sustain[2]} 个由此法术召唤的${sustain[3].startsWith('martyred') ? '殉道幽影' : '生物'}。`
  }
  return null
}

const STAFF_DAMAGE: Record<string, string> = {
  fire: '火焰', cold: '寒冷', elec: '电击', earth: '大地', pain: '痛苦', poison: '毒素', energy: '能量',
}

function translateItemDetail(line: string): string | null {
  const plain = stripTags(line).trim()
  const minimumDelay = /^This (weapon|projectile)'s minimum attack delay \(([^)]+)\) is reached at skill level (\d+)\.$/.exec(plain)
  if (minimumDelay) {
    const subject = minimumDelay[1] === 'projectile' ? '投射物' : '武器'
    return `技能等级达到 ${minimumDelay[3]} 时，这件${subject}的攻击延迟可降至最低（${minimumDelay[2]}）。`
  }
  const destruction = /^It has a (\d+)\/(\d+) chance to be destroyed on impact\.$/.exec(plain)
  if (destruction) return `它命中后有 ${destruction[1]}/${destruction[2]} 的概率被毁坏。`
  const shield = /^It is cumbersome to wear, and (?:(slightly|greatly) )?impedes the evasion, spellcasting ability, and attack speed of the wearer\. These penalties are reduced by the wearer's Shields skill and Strength; mastering Shields eliminates penalties\.$/.exec(plain)
  if (shield) {
    const degree = shield[1] === 'slightly' ? '略微' : shield[1] === 'greatly' ? '大幅' : ''
    return `这面盾牌较为笨重，会${degree}妨碍佩戴者闪避、施法和攻击。盾牌技能和力量可减轻这些惩罚，盾牌技能达到满级时惩罚完全消除。`
  }
  if (plain === 'Your inability to use magical devices prevents you from drawing on the full power of this staff in melee.') {
    return '你无法使用魔法装置，因此无法在近战中发挥这根法杖的全部威力。'
  }
  const insufficient = /^Your skills are insufficient to deal any additional (\w+) damage using this staff\.$/.exec(plain)
  if (insufficient && Object.hasOwn(STAFF_DAMAGE, insufficient[1])) {
    return `你的技能不足以用这根法杖造成额外${STAFF_DAMAGE[insufficient[1]]}伤害。`
  }
  const staff = /^At your current Evocations and (.+?) skills, it has a (\d+)% chance to deal up to (\d+) additional (\w+) damage( that is resisted by flying)?\.$/.exec(plain)
  if (staff && Object.hasOwn(STAFF_DAMAGE, staff[4])) {
    return `以你当前的${t('Evocations')}和${t(staff[1])}技能，这根法杖有 ${staff[2]}% 的概率造成最多 ${staff[3]} 点额外${STAFF_DAMAGE[staff[4]]}伤害${staff[5] ? '（飞行可抵抗）' : ''}。`
  }
  const noEffect = /^Drinking this right now will have no effect: (.+)\.$/.exec(plain)
  if (noEffect) {
    const reasons: Record<string, string> = {
      'your magic is already full': '你的魔力已经全满',
      'you are already healthy enough': '你的伤势已经基本痊愈',
      'you are already hasted': '你已经处于加速状态',
    }
    const reason = reasons[noEffect[1].toLowerCase()]
    if (reason) return `现在饮用不会产生效果：${reason}。`
  }
  if (plain === 'It is a rare potion.') return '那是一瓶稀有药水。'
  return null
}

/** One "label: value" text node, for the DOM translator (menus included). */
export function translateLabeledText(text: string): string | null {
  if (!isZh()) return null
  const m = /^(\s*)([^<\s][^<:]{0,39}?):(\s+)(.*)$/.exec(text)
  if (!m) return null
  const label = labelOf(m[2])
  const desc = m[4] ? t(m[4]) : ''
  if (label === m[2] && desc === m[4]) return null
  const target = displayWidth(m[2]) + m[3].length
  const pad = Math.max(1, target - displayWidth(label))
  return tidy(`${m[1]}${label}:${' '.repeat(pad)}${desc}`)
}

/** Chinese typography for lines the dictionary left with ASCII punctuation. */
function tidy(s: string): string {
  if (!/[\u4e00-\u9fff]/.test(s)) return s
  return s.replace(/\s*->\s*/g, ' → ').replace(/\.\s*$/, '。')
}
