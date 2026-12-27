import { shapeName, shapeParagraph } from './chaos-shape'
import { localizeDetailPassages } from './detail-passages'
import { stripDcss } from '../game/dcss-colors'
import { actionName, isZh, t, tItem, tTitle, translatePlaceValue } from './index'
import { translateBody } from './body'
import { abilityName, describeAbility, lookupProse, translateGodSection, zhDescribe } from './describe'
import { abilityDetailLine } from './ability-prose'
import { isMutationMenu, localizeMutationDetail, translateMutationRow } from './mutations'
import { godDisplayName, godKey, grantedPower } from './gods'
import { monsterAttackTable, monsterDetailLine, monsterTitle } from './monster-detail'
import { promptText, travelDestinationText } from './prompts'
import { shellText } from './shell'

const inventorySections = new Map([
  ['Gold', '金币'], ['Hand Weapons', '近战武器'], ['Missiles', '投射物'], ['Armour', '护甲'],
  ['Wands', '魔杖'], ['Comestibles', '食物'], ['Scrolls', '卷轴'], ['Jewellery', '首饰'],
  ['Potions', '药水'], ['Books', '书籍'], ['Magical Staves', '魔法杖'], ['Rods', '魔棒'],
  ['Orbs of Power', '宝珠'], ['Miscellaneous', '杂项'], ['Carrion', '尸体'],
  ['Runes of Zot', '佐特符文'], ['Ancient Gems', '远古宝石'], ['Talismans', '护符'],
  ['Gizmo', '小装置'], ['Baubles', '饰物'],
])

const shopTitles: Record<string, string> = {
  Weapon: '武器店', Armour: '护甲店', Jewellery: '首饰店', Book: '书店', Wand: '魔杖店',
  Potion: '药水店', Scroll: '卷轴店', 'General Store': '杂货店', 'Antique Weapon': '古董武器店',
  'Antique Armour': '古董护甲店', 'Assorted Antiques': '古董杂货店', Gadget: '道具店',
}

export function menuLabel(text: string, title: string, tag: string | undefined): string {
  if (!isZh()) return text
  if (tag === 'game_menu') {
    const label = /^\s*\S+\s+-\s+(.+?)\s*$/.exec(stripDcss(text))?.[1]
    if (label === 'Quit and abandon character') {
      const quit = formattedLabel(text, () => '退出并', 'Quit and ')
      return formattedLabel(quit, shellText, 'abandon character')
    }
    return label ? formattedLabel(text, shellText, label) : text
  }
  if (isMutationMenu(title)) return translateMutationRow(text)
  if (tag === 'actions') return quiverRow(text)
  const kind = tag ?? ''
  if (!/^(inventory|pickup|pick_up|use_item|drop|acquirement|shop|shopping_list|spell|spells|mem|memorise|ability|abilities|abil|travel)$/.test(kind)) return text
  const plain = stripDcss(text)
  const jump = /^\s*(.+?)(\s+)(\(go to first with\b\s*(.*?)\)?)[ \t]*$/.exec(plain)
  const section = jump && inventorySections.get(jump[1])
  if (jump && section && /^(inventory|pickup|pick_up|use_item|drop)$/.test(kind)) {
    const shown = formattedLabel(text, () => section, jump[1])
    if (!jump[4]) {
      const emptyHint = formattedLabel(shown, () => '（按快捷键跳至首项）', jump[2] + jump[3])
      if (emptyHint !== shown) return emptyHint
      return formattedLabel(shown, () => '（按快捷键跳至首项）', jump[3])
    }
    // The shortcut and closing parenthesis can have independent colours.
    return formattedLabel(shown, () => '（按键跳至首项：', '(go to first with ')
      .replace(/\)(?=(?:<\/?[a-z]+>|\s)*$)/i, '）')
  }
  if (kind === 'travel') {
    const row = /^(\s*\S\s+-\s+)(.*)$/.exec(plain)
    if (!row) return text
    if (/^\s*Where to\?/.test(stripDcss(title))) return formattedLabel(text, travelDestinationText, row[2].trim())
    let rest = row[2]
    const location = /^(\[[^\]]+\]\s*)/.exec(rest)?.[1] ?? ''
    rest = rest.slice(location.length)
    const duplicate = /\s*\((\d+ further duplicate(?:s)?)\)$/.exec(rest)
    const price = /\s*\((\d+) gold(?: pieces)?\)$/.exec(rest)
    const suffix = duplicate?.[0] ?? price?.[0] ?? ''
    const item = rest.slice(0, rest.length - suffix.length).trimEnd()
    if (!item) return text
    let shown = text
    if (location) {
      const locationText = location.trim()
      const place = locationText.slice(1, -1).trim()
      const placeZh = place.toLowerCase() === 'carried' ? '身上' : translatePlaceValue(place)
      shown = formattedLabel(shown, () => `[${placeZh}]`, locationText)
    }
    shown = formattedLabel(shown, visibleItemName, item)
    if (duplicate) shown = formattedLabel(shown, () => `（另有 ${duplicate[1].match(/^\d+/)?.[0]} 件重复物品）`, duplicate[0].trim())
    else if (price) shown = formattedLabel(shown, () => `（${price[1]} 金币）`, price[0].trim())
    shown = shown.replace(/\s+（(?=(?:另有 \d+ 件重复物品|\d+ 金币）))/, '（')
    return shown
  }
  if (kind === 'shop' || kind === 'shopping_list') {
    const stock = /^\s*(?:\S\s+[-+#$]\s+)?(?:\[([^\]\n]+)\]\s*)?(\d+) (gold)\s+(.+?)\s*$/.exec(plain)
    if (stock) {
      const item = stock[4].replace(/(?: \(unknown\))?(?: \(owned: \d+\))$/, '')
      let shown = formattedLabel(text, () => '金币', stock[3])
      shown = formattedLabel(shown, visibleItemName, item)
      shown = formattedLabel(shown, () => '（未鉴定）', '(unknown)')
      const owned = /\(owned: (\d+)\)$/.exec(stock[4])
      if (owned) shown = formattedLabel(shown, () => `（已有 ${owned[1]} 件）`, owned[0])
      if (stock[1]) shown = formattedLabel(shown, () => `[${translatePlaceValue(stock[1])}]`, `[${stock[1]}]`)
      return shown
    }
  }
  if (/^(inventory|drop|pickup|pick_up|use_item)$/.test(kind)) {
    const heading = plain.trim()
    const label = inventorySections.get(heading)
    if (label) return formattedLabel(text, () => label, heading)
    const bulk = /^(.+?)\s+\(select all with .+\)$/.exec(heading)
    const category = bulk && inventorySections.get(bulk[1])
    if (bulk && category) {
      let shown = formattedLabel(text, () => category, bulk[1])
      shown = formattedLabel(shown, () => '（按键全选：', '(select all with ')
      return shown.replace(/\)(?=(?:<\/?[a-z]+>|\s)*$)/i, '）')
    }
  }
  // Replace only a contiguous run so formatted key prefixes and any coloured
  // metadata stay in place when we cannot safely map an entire styled row.
  const row = /^\s*(?:\S\s+[-+#$]\s+)?(\S.*?)\s*$/.exec(plain)
  if (!row) return text
  if (kind === 'acquirement') {
    return formattedLabel(text, name => {
      const shown = visibleItemName(name)
      return shown !== name && /^(?:an? |the )?\+0 /.test(name) && !shown.includes('+0') ? `+0 ${shown}` : shown
    }, row[1])
  }
  const convert = /^(spell|spells|mem|memorise|ability|abilities|abil)$/.test(kind) ? t : visibleItemName
  if (convert === visibleItemName) {
    // The item name, charges and quiver flag can have independent colours.
    const readied = /^(.+?)(?: \([\d/]+\))? \(quivered\)$/.exec(row[1])
    if (readied) {
      const named = formattedLabel(text, convert, readied[1])
      return formattedLabel(named, () => '（已预备）', '(quivered)')
    }
  }
  return formattedLabel(text, convert, row[1])
}

export const quiverVerbs = {
  Zap: '发动', Cast: '施法', Continue: '继续施法', Abil: '能力', Activate: '激活',
  Throw: '投掷', Fire: '发射', Hit: '击打', Reach: '远击', 'Toss (no damage)': '投掷（无伤害）',
} as const

function quiverRow(text: string): string {
  const plain = stripDcss(text).trim()
  const heading = /^(Items|Spells|Abilities)(?: \(\[[^\]]+\] to cycle\))?$/.exec(plain)
  if (heading) {
    const names = { Items: '物品', Spells: '法术', Abilities: '能力' }
    return formattedLabel(formattedLabel(text, () => names[heading[1] as keyof typeof names], heading[1]), () => '切换分组', 'to cycle')
  }
  if (plain === 'Nothing quivered') return formattedLabel(text, () => '未设置预备动作')
  const row = /^(?:[A-Za-z]\s+-\s+)?((?:Confused )?[^:]+):\s+(?:[A-Za-z-]\) )?(.+?)(?: \([\d/]+\))?(?: \(quivered\))?$/.exec(plain)
  if (!row) return text
  const rawVerb = row[1].replace(/^Confused /, '')
  const verb = (Object.keys(quiverVerbs) as (keyof typeof quiverVerbs)[]).find(key => key.toLowerCase() === rawVerb.toLowerCase())
  if (!verb) return text
  const convert = /^(Cast|Continue|Abil)$/.test(verb) ? actionName : visibleItemName
  const named = formattedLabel(text, convert, row[2])
  const action = formattedLabel(named, () => `${row[1] !== rawVerb ? '混乱中' : ''}${quiverVerbs[verb]}：`, `${row[1]}:`)
  return formattedLabel(action, () => '（已预备）', '(quivered)')
}

export function menuTitle(text: string, tag: string | undefined): string {
  if (tag === 'game_menu') return formattedLabel(text, () => '地牢爬行：石头汤', 'Dungeon Crawl Stone Soup')
  if (tag === 'prompt') {
    const plain = stripDcss(text).trim()
    return formattedLabel(text, () => promptText(plain), plain)
  }
  if (tag === 'use_item') {
    const wield = /^Wield or unwield which item \(- for none\)\?$/.test(stripDcss(text).trim())
    if (wield) return formattedLabel(text, () => '持握或收起哪件物品（- 表示不持握）？', stripDcss(text).trim())
  }
  if (tag === 'pickup' || tag === 'pick_up') {
    const plain = stripDcss(text).trim()
    const pickup = /^Pick up what\?\s+(\d+\/\d+)\s+gear slots\s+\(\s*([^)]+)\s+for help\)$/.exec(plain)
    if (pickup) return formattedLabel(formattedLabel(formattedLabel(text, () => '拾取什么？', 'Pick up what?'), () => `${pickup[1]} 个装备栏位`, `${pickup[1]} gear slots`), () => `（按 ${pickup[2]} 查看帮助）`, `(${pickup[2]} for help)`)
  }
  if (tag === 'shop' || tag === 'shopping_list') {
    const plain = stripDcss(text).trim()
    const full = formattedLabel(text)
    if (full !== text) return full
    const kind = plain.replace(/ shop$/i, '')
    if (Object.hasOwn(shopTitles, kind)) return formattedLabel(text, () => shopTitles[kind], plain)
    const welcome = /^Welcome to (.+?)([’']s) (.+?)!(?: (What would you like(?: to do)?\?))?$/.exec(plain)
    if (welcome) {
      let shown = formattedLabel(text, () => '欢迎光临', 'Welcome to ')
      shown = formattedLabel(shown, () => '的', `${welcome[2]} `)
      shown = formattedLabel(shown, name => shopTitles[name] ?? tTitle(name), welcome[3])
      return welcome[4] ? formattedLabel(shown, () => '想买点什么？', welcome[4]) : shown
    }
    return full
  }
  if (tag !== 'actions') return formattedLabel(text)
  const title = formattedLabel(text, () => '要预备哪个动作？', 'Quiver which action?')
  return formattedLabel(title, () => '清除', 'to clear')
}

/** Translate a single text run without moving colour tags or consuming printed keys. */
export function formattedLabel(text: string, convert = tTitle, plain = stripDcss(text).trim()): string {
  if (!isZh() || !plain) return text
  const zh = convert(plain)
  if (zh === plain) return text
  let replaced = false
  const singleRun = text.split(/(<\/?(?:bg:)?[a-z]+>)/i).map((run, i) => {
    if (i % 2 || replaced || !run.includes(plain)) return run
    replaced = true
    return run.replace(plain, () => zh)
  }).join('')
  if (replaced) return singleRun
  // A phrase can cross runs. Keep all tag transitions in their original order,
  // even when a translated phrase no longer has text in every source run.
  const stripped = stripDcss(text)
  const start = stripped.indexOf(plain)
  if (start < 0) return text
  const end = start + plain.length
  let plainPos = 0
  let inserted = false
  let out = ''
  const tokens = text.split(/(<\/?(?:bg:)?[a-z]+>)/i)
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (i % 2 === 1) {
      out += tok
      continue
    }
    const tokStart = plainPos
    const tokEnd = plainPos + tok.length
    plainPos = tokEnd
    if (tokEnd <= start || tokStart >= end) {
      out += tok
    } else {
      if (tokStart < start) out += tok.slice(0, start - tokStart)
      if (!inserted) {
        out += zh
        inserted = true
      }
      if (tokEnd > end) out += tok.slice(end - tokStart)
    }
  }
  return inserted ? out : text
}

export function newgameTitle(text: string): string {
  const plain = stripDcss(text).trim()
  const welcome = /^(Welcome(?:, .+)?\.) (Please select your (?:species|background)\.)$/.exec(plain)
  if (!welcome) return formattedLabel(text)
  // The greeting and instruction may have independent colours.
  if (text.includes('<')) {
    const greeting = formattedLabel(text, tTitle, welcome[1])
    const instruction = formattedLabel(greeting, tTitle, welcome[2])
    if (greeting !== text && instruction !== greeting) return instruction
  }
  return formattedLabel(text)
}

const choiceLabels = new Map([
  ['Recommended species', '推荐种族'], ['Random species', '随机种族'],
  ['Recommended background', '推荐职业'], ['Random background', '随机职业'],
  ['List aptitudes', '查看资质'], ['Recommended random choice', '随机选择推荐项'],
  ['Return to character menu', '返回角色菜单'], ['Random weapon', '随机武器'],
  ['Random map', '随机地图'], ['Random name', '随机名称'],
])

export function choiceLabel(text: string): string {
  const plain = stripDcss(text).trim().replace(/^(?:(?:\S|Bksp|Tab)\s+[-–:]\s+|\(\S\)\s*)/, '')
  return formattedLabel(text, value => choiceLabels.get(value) ?? tTitle(value), plain)
}

export function displayProse(text: string): string {
  if (!isZh()) return text
  const whole = lookupProse(text)
  if (whole) return whole
  return text.split(/(\n[ \t]*\n)/).map(part => formattedLabel(part, plain => lookupProse(plain) ?? t(plain))).join('')
}

const godResources: Record<string, string> = { MP: '法力', HP: '生命', Piety: '虔诚', Gold: '金币', Exhaustion: '疲劳', Drain: '汲取', Breath: '吐息', None: '无', Free: '免费' }

const itemNames = new Map([
  ['Sulking Sword', '赌气之剑'], ["Cigotuvi's embrace", '奇戈图维的拥抱'], ["Hermit's pendant", '隐士吊坠'],
])

export function visibleItemName(text: string): string {
  return isZh() ? itemNames.get(text) ?? tItem(text) : text
}

// WebTiles can omit the final newline and append live modifiers after a full stop.
export function powerRows(list: string) {
  const rows: { inactive: boolean; label: string; cost: string }[] = []
  for (const source of list.split(/\r?\n/)) {
    const line = stripDcss(source).trim()
    if (!line || /^[A-Za-z]$/.test(line) || /^Granted powers\s*:/i.test(line) || /^[-_]+$/.test(line)) continue
    const parts = /^(.*?[.!?])\s+(\([^()]+\))$/.exec(line)
    const cost = parts && !/^\([+-]\d/.test(parts[2]) ? parts[2] : ''
    rows.push({ inactive: /^\s*<darkgrey>/.test(source), label: cost && parts ? parts[1] : line, cost })
  }
  return rows
}

export function godCost(raw: string): string {
  if (!isZh()) return raw
  const m = /^\((.*)\)$/.exec(raw)
  if (!m) return raw
  const costs = m[1].split(/\s*,\s*/).map(part => {
    const match = /^(\d+(?:[–-]\d+)?%?\s*)?([A-Za-z]+)([-+]*)$/.exec(part.trim())
    const resource = match && Object.keys(godResources).find(key => key.toLowerCase() === match[2].toLowerCase())
    return match && resource ? `${match[1] ?? ''}${godResources[resource]}${match[3]}` : null
  })
  return costs.every(Boolean) ? `（${costs.join('、')}）` : raw
}

const godPowers = new Map([
  ['You have no special abilities.', '你目前没有特殊能力。'], ['None.', '无。'], ['None', '无'],
  ['You are not religious.', '你尚未信奉任何神明。'], ['You are not in good standing with your god.', '你已失去神明的眷顾。'],
  ['You can pray at an altar to join a religion.', '你可以在祭坛前祈祷，选择信奉一位神明。'],
  ['Your life essence is reduced. (-10% HP)', '你的生命精华减少。（生命值 -10%）'],
  ['You can recall your ancestor.', '你可以召回你的先祖。'],
  ['You can stack five cards from your decks.', '你可以从牌组中排列五张牌。'],
  ['You can perform airborne attacks.', '你可以发动空中攻击。'],
  ['You can surround yourself with impenetrable night, twice.', '你可以两次用无法穿透的黑夜包围自己。'],
  ['Godly wrath is upon you!', '神罚已降临到你身上！'],
  ["You've transgressed heavily! Be penitent!", '你犯下了严重的过错！忏悔吧！'],
  ['You are under penance.', '你正在赎罪。'],
  ['You should show more discipline.', '你应该更加自律。'],
  ['You can recruit apostles that you defeat into your service.', '你可以招募被你击败的使徒为你效力。'],
  ['Your apostles are sometimes healed when you deal damage.', '你造成伤害时，有时会治疗你的使徒。'],
  ['Your shadow sometimes tangibly mimics your actions.', '你的影子有时会实体化并模仿你的行动。'],
  ['Your enemies may become distracted by gold.', '你的敌人可能会因金币而分心。'],
  ['You adapt resistances upon receiving elemental damage.', '受到元素伤害时，你会获得对应的抗性。'],
  ['Jellies are peaceful and will consume items off the floor.', '果冻对你保持和平，并会吞食地上的物品。'],
  ['Jiyva prevents you from harming jellies.', '吉瓦阻止你伤害果冻。'],
  ['You are surrounded by an umbra.', '你被暗影笼罩。'],
  ['Your Destruction is augmented by the power of Gehenna.', '地狱火之狱的力量强化了你的毁灭神力。'],
  ["You can memorise some of Vehumet's spells.", '你可以记忆维胡梅特赐予的部分法术。'],
])

const GOD_FAVOUR_TITLES: Record<string, string> = {
  'A champion of': '的勇士',
  'A chosen champion of': '钦定的勇士',
  'A prized avatar of': '器重的化身',
  'A favoured servant of': '宠爱的仆从',
  'A devoted follower of': '虔诚的信徒',
  'A loyal follower of': '忠实的信徒',
  'A worthy follower of': '合格的信徒',
  'A worthy disciple of': '合格的门徒',
  'A believer in': '的信奉者',
  'An initiate of': '的初信者',
  'A heretic of': '的异端',
  'A sinner of': '的罪人',
  'A traitor to': '的叛徒',
  'An apostate of': '的背教者',
}

const GOD_MOOD_PHRASES: Record<string, string> = {
  'is exalted by your worship': '因你的崇拜而备受尊崇。',
  'is most pleased with you': '对你极为满意。',
  'is very pleased with you': '对你非常满意。',
  'is pleased with you': '对你感到满意。',
  'is aware of your devotion': '察觉到了你的虔诚。',
  'is noncommittal': '对你不置可否。',
  'is neutral towards you': '对你持中立态度。',
  'is displeased with you': '对你感到不满。',
  'is angry with you': '对你感到愤怒。',
  'is furious with you': '对你暴怒不已。',
  'is enraged with you': '对你大发雷霆。',
  'has abandoned you': '已经抛弃了你。',
  'accepts your worship': '接受你的崇拜。',
  'welcomes you': '欢迎你的加入。',
  'is waiting for your penance': '正在等待你完成赎罪。',
  'demands your penance': '要求你进行赎罪。',
  'does not care about piety': '不在乎虔诚。',
}

const XOM_MOOD_LINES: Record<string, string> = {
  'Xom is very amused with you.': '佐姆觉得你非常有趣。',
  'Xom is very amused.': '佐姆觉得你非常有趣。',
  'Xom is amused with you.': '佐姆觉得你很有趣。',
  'Xom is amused.': '佐姆觉得你很有趣。',
  'Xom is mildly amused with you.': '佐姆觉得你有点意思。',
  'Xom is mildly amused.': '佐姆觉得你有点意思。',
  'Xom is very bored with you.': '佐姆对你感到非常无聊。',
  'Xom is very bored.': '佐姆对你感到非常无聊。',
  'Xom is bored with you.': '佐姆对你感到无聊。',
  'Xom is bored.': '佐姆对你感到无聊。',
  'Xom is mildly bored with you.': '佐姆对你略感无聊。',
  'Xom is mildly bored.': '佐姆对你略感无聊。',
  'Xom is bored of you.': '佐姆已经看腻你了。',
  'Xom is totally bored with you.': '佐姆对你彻底失去兴趣了。',
  'Xom is very interested in you.': '佐姆对你非常感兴趣。',
  'Xom is interested in you.': '佐姆对你很感兴趣。',
  'Xom is mildly interested in you.': '佐姆对你略感兴趣。',
  'Xom is currently ignoring you.': '佐姆目前正无视你。',
  'Xom thinks this is hilarious!': '佐姆觉得这简直太好笑了！',
  'You are a very special toy of Xom.': '你是佐姆格外珍视的玩具。',
  'You are a special toy of Xom.': '你是佐姆最爱的玩具。',
  'You are a toy of Xom.': '你是佐姆的玩具。',
  'You are a plaything of Xom.': '你是佐姆的玩物。',
  'You are a boring toy of Xom.': '你是佐姆眼中无聊的玩具。',
  'You are a tedious plaything of Xom.': '你是佐姆眼中乏味的玩物。',
}

function resolveGodName(raw: string): string | null {
  const key = godKey(raw)
  const zh = t(key)
  return zh !== key ? zh : null
}

export function godLine(text: string): string {
  return formattedLabel(text, plain => {
    const exact = grantedPower(plain, t) ?? godPowers.get(plain) ?? XOM_MOOD_LINES[plain]
    if (exact) return exact
    const attribute = /^Cheibriados supports your attributes\. \(\+(\d+)\)$/.exec(plain)
    if (attribute) return `${t('Cheibriados')}强化你的属性。（+${attribute[1]}）`
    const slow = /^Cheibriados (?:(greatly|slightly) )?slows your movement\.$/.exec(plain)
    if (slow) return `${t('Cheibriados')}${slow[1] === 'greatly' ? '大幅' : slow[1] ? '略微' : ''}降低你的移动速度。`
    const offer = /^You can memorise (.+)\.$/.exec(plain)
    if (offer && t(offer[1]) !== offer[1]) return `你可以记忆${t(offer[1])}。`
    if (plain === "You can memorise some of Vehumet's most lethal spells.") return `你可以记忆${t('Vehumet')}提供的一些最致命的法术。`
    const hell = /^Your Destruction is augmented by the power of (Cocytus|Tartarus|Dis)\.$/.exec(plain)
    if (hell) return `${t(hell[1])}之力强化了你的毁灭神力。`
    const mark = /^You have been branded with the (.+)\.$/.exec(plain)
    if (mark) return `你已被烙上${t(mark[1])}。`
    const regen = /^Your health and magic regeneration is (?:(very greatly|greatly) )?accelerated\.$/.exec(plain)
    if (regen) return `你的生命和法力回复速度${regen[1] === 'very greatly' ? '显著' : regen[1] ? '大幅' : ''}加快。`
    const aura = /^You radiate a(?:( large| small))? righteous aura, and foes within it are easier to hit\.$/.exec(plain)
    if (aura) return `你散发着${aura[1] === ' large' ? '大范围的' : aura[1] ? '小范围的' : ''}正义光环，光环内的敌人更容易被击中。`
    const favour = /^(A chosen champion of|A champion of|A prized avatar of|A favoured servant of|A devoted follower of|A loyal follower of|A worthy follower of|A worthy disciple of|A believer in|An initiate of|A heretic of|A sinner of|A traitor to|An apostate of) (.+)\.$/.exec(plain)
    if (favour) {
      const god = resolveGodName(favour[2])
      if (god) return `你是${god}${GOD_FAVOUR_TITLES[favour[1]]}。`
    }
    const mood = /^(.+?) (is exalted by your worship|is most pleased with you|is very pleased with you|is pleased with you|is aware of your devotion|is noncommittal|is neutral towards you|is displeased with you|is angry with you|is furious with you|is enraged with you|has abandoned you|accepts your worship|welcomes you|is waiting for your penance|demands your penance|does not care about piety)\.$/.exec(plain)
    if (mood) {
      const god = resolveGodName(mood[1])
      if (god) return `${god}${GOD_MOOD_PHRASES[mood[2]]}`
    }
    return t(plain)
  })
}

export function godHeading(text: string): string {
  return formattedLabel(text, plain => godDisplayName(plain, t))
}

export function godServiceFee(text: string): string {
  if (!isZh()) return text
  const fee = /^\s*\((\d+) gold; you have (\d+)\)$/.exec(text)
  if (fee) return `（费用 ${fee[1]} 金币，现有 ${fee[2]} 金币）`
  return /^\s*\(no fee if you (?:act now|join today)\)$/.test(text) ? '（现在加入免服务费）' : text
}

export function godProse(name: string, section: 'description' | 'powers' | 'wrath' | 'extra', body: string): string {
  const display = translateGodSection(name, section, body)
  if (!isZh() || section === 'description') return display === body ? displayProse(body) : display
  return display.split(/(\n[ \t]*\n)/).map((paragraph, i) => {
    if (i % 2) return paragraph
    return formattedLabel(paragraph, plain => {
      const sentence = plain.replace(/\s+/g, ' ')
      const skill = /^(.+?)(?:'s|') powers (?:are based on (.+?) instead of Invocations skill|are not affected by the Invocations skill)\.$/.exec(sentence)
      if (skill) return skill[2] ? `${t(godKey(skill[1]))}的神力取决于${t(skill[2])}技能。` : `${t(godKey(skill[1]))}的神力不受祈祷技能影响。`
      const wrath = /^(.+?)(?:'s|') wrath lasts for a relatively (long|short) duration\.$/.exec(sentence)
      if (wrath) return `${t(godKey(wrath[1]))}的神怒持续时间较${wrath[2] === 'long' ? '长' : '短'}。`
      const abandon = /^(.+?) does not appreciate abandonment, and will call down fearful punishments on disloyal followers!$/.exec(sentence)
      if (abandon) return `${t(godKey(abandon[1]))}厌恶背弃信仰的行为，会降下可怕的惩罚！`
      const battle = /^Okawaru likes it when you kill living beings, you destroy the undead, you kill demons, you kill holy beings and you destroy nonliving beings\. Okawaru especially likes it when you kill challenging foes\.$/.test(sentence)
      if (battle) return `${t('Okawaru')}喜欢你杀死活物、恶魔与神圣生物，以及消灭亡灵和非生物。祂尤其喜欢你击败难缠的敌人。`
      return displayProse(plain)
    })
  }).join('')
}

// Some WebTiles details arrive without a usable catalogue title. Match
// only complete lines and preserve the surrounding markup and live values.
const detailFallbacks = new Map([
  ["A sphere of crystal, carried in place of a shield. Magic scintillates within its interior.","一颗用来代替盾牌的水晶球，内部闪烁着魔法的光芒。"],
  ["A sword with a long, slashing blade.","一把剑身修长、适于劈砍的剑。"],
  ["A suit made from layers of tanned animal hide. It provides basic protection with almost no hindrance to spellcasting or stealthy movement.","由多层鞣制兽皮缝成的护甲。它能提供基本的防护，几乎不妨碍施法或潜行。"],
  ["An enchanted blade which loves nothing more than to sing to its owner, whether they want it to or not.","这把魔剑最喜欢做的事就是唱歌给主人听，不管主人愿不愿意。"],
  ["A full suit of solid metal plate: cuirass, pauldrons, vambraces, waist plate and greaves. It provides excellent protection.","一整套坚固的金属板甲，包括胸甲、肩甲、臂甲、腰甲和胫甲，防护性能极佳。"],
  ["A short, impatient and unfriendly humanoid. Goblins first appeared only a few years ago, but are now remarkably numerous. Sadly, no number of raucous goblin parties will put them in a welcoming mood toward adventurers.","一种矮小、急躁且不友善的类人生物。地精几年前才首次出现，如今却已多得惊人。遗憾的是，无论参加多少场喧闹的聚会，地精都不会对冒险者热情起来。"],
  ["An experienced, armoured and well-armed orc soldier, able to command a small mob of its fellows.","一名经验丰富、披坚执锐的兽人士兵，能指挥一小群同伴。"],
  ["A large, ugly, and fat creature, distantly related to goblins. It is tremendously strong, and likes fighting alongside its orc friends.","一种体形庞大、肥胖丑陋的生物，是地精的远亲。它力大无穷，喜欢和兽人朋友并肩作战。"],
  ["An orc who has gained proficiency in the occult arts, using them for martial purposes.","一名精通秘术、懂得将其用于战斗的兽人。"],
  ["Fires a small bolt of magical energy which never misses.","发射一枚由魔法能量凝成的小型飞弹，必定命中。"],
])

function detailLines(body: string): string {
  return localizeDetailPassages(body).split('\n').map(line => {
    const plain = stripDcss(line).trim()
    const known = detailFallbacks.get(plain)
    if (known && line.includes(plain)) return line.replace(plain, known)
    return line.replace(/Mesmerism radius: (\d+) \(max (\d+)\)/g, '迷惑半径：$1（最大 $2）')
      .replace(/Bite speed: (\d+(?:\.\d+)?) aut/g, '撕咬耗时：$1 aut')
      .replace(/Trigger chance:\s*(\d+(?:\.\d+)?%)/g, '触发概率：$1')
      .replace('Sonic Wave: ', '音波：')
      .replace(/Category: \[(<[^>]+>)?Anatomy(<[^>]+>)?\]/g, '类别：[$1身体构造$2]')
      .replace(/Your ([^<>]+?) slightly slows your attacks with this weapon\./, (_, item) => '你装备的' + visibleItemName(item) + '会略微降低使用这件武器时的攻击速度。')
  }).join('\n')
}

export function describeDisplay(type: string, title: string, body: string) {
  if (!isZh()) return { title, body }
  const plain = stripDcss(title)
  // The engine uses one shared lore entry but changes the title with charge.
  const form = shapeName(plain.trim())
  if (form || body.includes('A scintillating and ever-changing prism')) {
    body = body.split(/(\n[ \t]*\n)/).map(part => {
      const match = /^((?:<[^>]+>)*)([^<>]+?)((?:<[^>]+>)*)$/.exec(part)
      const zh = match && shapeParagraph(match[2])
      return match && zh ? match[1] + zh + match[3] : part
    }).join('')
    if (form && type !== 'describe-monster') return { title: formattedLabel(title, () => form), body: translateBody(body, false) }
  }
  if (type === 'describe-generic') {
    const mutation = localizeMutationDetail(plain, body)
    if (mutation) return { ...mutation, title: formattedLabel(title, () => mutation.title, plain) }
  }
  if (type === 'describe-generic' || type === 'describe-ability') {
    const ability = describeAbility(plain, body)
    if (ability !== null) return {
      title: formattedLabel(title, tTitle, plain),
      body: translateBody(ability, false, line => abilityDetailLine(line, tTitle)),
    }
  }
  if (type === 'describe-monster') {
    const prose = detailLines(zhDescribe(plain, body, type) ?? body)
    return { title: formattedLabel(title, monsterTitle), body: prose.split('SPELLSET_PLACEHOLDER')
      .map(part => translateBody(monsterAttackTable(part), false, monsterDetailLine).replace(/((?:意志|护甲|闪避|意志力|闪躲)[：:]\s*(?:<[^>]+>\s*)*)none\b/g, '$1无')).join('SPELLSET_PLACEHOLDER') }
  }
  if (type === 'describe-god') return { title: formattedLabel(title, value => godDisplayName(value, t), plain), body }
  // Describe titles include the printed selection key (`o - ...`), unlike
  // inventory rows which pass only the item text to the item grammar. Translate
  // the item portion so random scroll labels and the original key survive.
  const itemPrefix = type === 'describe-item'
    ? /^(\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s*[-+#$]\s+)(.+)$/i.exec(plain)
    : null
  const itemText = itemPrefix?.[2] ?? plain
  const zh = type === 'describe-item' ? visibleItemName(itemText) : abilityName(plain) ?? tTitle(plain)
  const displayTitle = itemPrefix
    ? title.replace(itemText, zh)
    : formattedLabel(title, () => zh, plain)
  return { title: displayTitle,
    body: detailLines(translateBody(zhDescribe(plain, body, type) ?? body, type === 'describe-spell')) }
}
