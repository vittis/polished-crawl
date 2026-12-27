// Item-name grammar.
//
// The engine composes names from fragments ("+1", "dagger", "of venom",
// "potion", "worn") and Chinese needs a different order and measure. This is a
// small, deliberately conservative rule set: it only produces a name when every
// piece is known, otherwise the caller keeps the English one.
//
//   +1 dagger of venom   -> 淬毒的+1匕首
//   2 black potions      -> 黑色药水 x2
//   a +0 robe (worn)     -> 布袍（已穿戴）
//   the +2 ring of protection -> +2防护之戒

import type { Matcher } from './translate'
import { featureName, ITEM_NAMES } from './names-zh'
import { bookName } from './book-names'
import { egoHeading, WEAPON_EGO_LABELS } from './egos'

const ARTICLES = /^(?:a|an|the)\s+/i
const HOTKEY_PREFIX = /^(\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+)/
const LEADING_PLUS = /^([+-]\d+)\s+/
const LEADING_QTY = /^(\d+)\s+/
const TRAILING_PAREN = /\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/
const ARMOUR_BASE = /^(?:animal skin|robe|.*\b(?:armour|mail|dragon scales|barding)|cloak|scarf|gloves|helmet|hat|cap|boots|orb|buckler|kite shield|tower shield)$/i
const SCROLL_NAMES: Record<string, string> = {
  identify: '鉴定', teleportation: '传送', blinking: '闪烁', 'magic mapping': '魔法地图',
  fog: '迷雾', fear: '恐惧', summoning: '召唤', immolation: '自焚', poison: '剧毒',
  torment: '折磨', noise: '噪音', 'random uselessness': '随机无用', amnesia: '遗忘',
  'brand weapon': '武器附魔', 'enchant weapon': '强化武器', 'enchant armour': '强化护甲',
  acquirement: '获得', butterflies: '蝴蝶', silence: '沉默', 'holy word': '神圣之语',
  vulnerability: '脆弱', 'freezing cloud': '冰冻云', 'cancelling current teleport': '传送',
}

const FALLBACK_ITEM_NAMES: Record<string, string> = {
  orb: '宝珠', orbs: '宝珠',
  bauble: '饰物', baubles: '饰物',
  gizmo: '装置', gizmos: '装置',
  talisman: '护符', talismans: '护符',
  gem: '宝石', gems: '宝石', rune: '符文', runes: '符文',
  staff: '法杖', staves: '法杖', wand: '魔杖', wands: '魔杖',
  weapon: '武器', weapons: '武器', armour: '护甲', armor: '护甲',
  scroll: '卷轴', scrolls: '卷轴', potion: '药水', potions: '药水',
  ring: '戒指', rings: '戒指', amulet: '护身符', amulets: '护身符',
}

const ADJECTIVES: Record<string, string> = {
  black: '黑色', white: '白色', red: '红色', blue: '蓝色', green: '绿色',
  yellow: '黄色', orange: '橙色', purple: '紫色', pink: '粉色', brown: '棕色',
  grey: '灰色', gray: '灰色', gold: '金色', silver: '银色', cyan: '青色',
  magenta: '洋红', clear: '无色', glowing: '发光的', runed: '刻纹的',
  smoky: '烟熏的', dark: '深色', scratched: '磨损的', embroidered: '绣花的',
  engraved: '雕刻的', ornate: '华丽的', polished: '抛光的', dull: '暗淡的',
  wobbling: '摇晃的', humming: '嗡鸣的', buzzing: '嗡鸣的', carved: '雕刻的',
  burnt: '烧焦的', twisted: '扭曲的', gnarled: '多节的', chipped: '缺口的',
  cracked: '裂开的', dented: '凹陷的', scorched: '焦黑的', stained: '沾污的',
  tattered: '破烂的', frayed: '磨破的', shimmering: '微光的', sparkling: '闪光的',
  encrusted: '镶嵌的', gilded: '镀金的', moldy: '发霉的', slimy: '黏滑的',
  // Jewellery/random-item qualifiers (item-name.cc ring/amulet/potion tables).
  tubular: '管状的', blackened: '熏黑的', shiny: '闪亮的', notched: '带缺口的',
  knobbly: '多节的', square: '方形的', thick: '厚重', thin: '薄', tiny: '微小',
  triangular: '三角形的', lumpy: '疙瘩的', bubbling: '冒泡的', fuming: '冒烟的',
  fizzy: '起泡的', viscous: '黏稠的', sedimented: '有沉淀的', metallic: '金属的',
  murky: '浑浊的', gluggy: '黏糊的', oily: '油滑的', emulsified: '乳化的',
  silvery: '银色的', inky: '墨色的', ruby: '红宝石色的', emerald: '翠绿的',
  coppery: '铜色的', golden: '金色的', puce: '紫褐色的', amethyst: '紫水晶色的',
  sapphire: '蓝宝石色的', wooden: '木制的', brass: '黄铜', copper: '铜',
  granite: '花岗岩', ivory: '象牙', marble: '大理石', glass: '玻璃',
  agate: '玛瑙', bone: '骨', diamond: '钻石', peridot: '橄榄石', garnet: '石榴石',
  opal: '蛋白石', pearl: '珍珠', coral: '珊瑚', cabochon: '蛋面', onyx: '缟玛瑙',
  moonstone: '月光石', tourmaline: '电气石', jade: '玉',
  // Weapon/armour random qualifiers and materials (item-name.cc).
  jewelled: '镶宝的', curved: '弯曲的', long: '长', short: '短', crooked: '歪曲的',
  forked: '分叉的', tapered: '锥形的', worn: '破旧的', weird: '怪异的',
  smoking: '冒烟的', iron: '铁', lead: '铅', fluorescent: '荧光的',
  bronze: '青铜', platinum: '铂金', zirconium: '锆石',
  citrine: '黄水晶', cameo: '浮雕', jasper: '碧玉', malachite: '孔雀石',
  soapstone: '皂石', filigree: '金银丝', beryl: '绿柱石',
  large: '大', small: '小', heavy: '沉重', light: '轻便',
  dyed: '染色的', leather: '皮革', tin: '锡制',
  ebony: '乌木色的', dazzling: '耀眼的',
}

const SUFFIXES: Record<string, string> = {
  'of venom': '淬毒',
  'of infusion': '灌注',
  'of speed': '急速',
  'of flame': '烈焰',
  'of acid': '酸蚀', 'of roots': '缠根', 'of poison': '毒雾', 'of disjunction': '隔离',
  'of guile': '诡诈', 'of mesmerism': '迷惑', 'of valour': '勇武', 'of repulsion': '偏斥',
  'of tremorstones': '震石',
  'of fire': '火焰',
  'of frost': '冰霜',
  'of cold': '寒冷',
  'of freezing': '冰冻',
  'of attraction': '吸引',
  'of mutation': '变异',
  'of curing': '治愈',
  'of heal wounds': '疗伤',
  'of haste': '急速',
  'of might': '力量',
  'of brilliance': '才智',
  'of invisibility': '隐身',
  'of resistance': '抗性',
  'of cancellation': '解除',
  'of lignification': '木化',
  'of noise': '噪音',
  'of teleportation': '传送',
  'of blinking': '闪烁',
  'of silence': '沉默',
  'of summoning': '召唤',
  'of vulnerability': '脆弱',
  'of immolation': '自焚',
  'of magic mapping': '魔法地图',
  'of identify': '鉴定',
  'of brand weapon': '武器附魔',
  'of enchant armour': '强化护甲',
  'of enchant weapon': '强化武器',
  'of slaying': '屠戮',
  'of strength': '力量',
  'of intelligence': '智力',
  'of dexterity': '敏捷',
  'of flight': '飞行', 'of flying': '飞行', 'of stealth': '潜行', 'of rampaging': '横冲直撞',
  'of flaming': '烈焰',
  'of electrocution': '电击',
  'of draining': '汲取',
  'of holy wrath': '神圣之怒',
  'of pain': '痛苦',
  'of antimagic': '反魔法',
  'of vampirism': '吸血',
  'of heavy': '沉重',
  'of spectral': '幽灵',
  'of penetration': '穿透',
  'of reaping': '收割',
  'of chaos': '混沌',
  'of distortion': '扭曲',
  'of protection': '防护',
  'of evasion': '闪避',
  'of fire resistance': '抗火',
  'of cold resistance': '抗寒',
  'of poison resistance': '抗毒',
  'of electricity resistance': '抗电',
  'of corrosion resistance': '抗腐蚀',
  'of willpower': '意志',
  'of spirit shield': '灵盾',
  'of regeneration': '再生',
  'of magic resistance': '抗魔',
  'of clarity': '清晰',
  'of sustain attributes': '维持属性',
  'of reflection': '反射',
  'of guardian spirit': '守护之灵',
  'of faith': '信仰',
  'of acrobatics': '杂技',
  'of the acrobat': '杂技',
  'of wizardry': '法术',
  'of the magpie': '喜鹊',
  'of the wild': '野性',
  'of stasis': '锁定',
  'of ponderousness': '沉重',
  'of the tortoise': '龟甲',
  'of the dragon': '龙力',
  'of the bear spirit': '熊灵',
  'of harm': '伤害',
  'of the storm': '风暴',
  'of the cloud': '云雾',
  'of the ram': '冲撞',
  'of the castle': '城堡',
  'of the octopus': '章鱼',
  'of the sphinx': '斯芬克斯',
  'of elitism': '精英主义',
  'of the fox': '狐狸',
  'of fox': '狐狸',
  'of concussion': '震荡',
  'of entangling': '缠绕',
  'of sundering': '碎裂',
  'of foul flame': '邪焰',
  'of archery': '箭术',
  'of attunement': '调谐',
  'of command': '号令',
  'of death': '死亡',
  'of energy': '能量',
  'of glass': '玻璃',
  'of hurling': '投掷',
  'of light': '光明',
  'of mayhem': '混乱狂潮',
  'of parrying': '招架',
  'of pyromania': '纵火狂',
  'of resonance': '共鸣',
  'of shadows': '暗影',
  'of sniping': '狙击',
  'of stardust': '星尘',
  'of the archmagi': '大法师',
  'of wrath': '狂怒',
  'of positive energy': '正能量',
  'of see invisible': '视隐',
  'of ambrosia': '神馔',
  'of berserk rage': '狂暴',
  'of agility': '敏捷',
  'of experience': '经验',
  'of magic': '魔法',
  'of degeneration': '退化',
  'of enlightenment': '启明',
  'of moonshine': '月光',
  'of fog': '浓雾',
  'of fear': '恐惧',
  'of torment': '折磨',
  'of butterflies': '蝴蝶',
  'of revelation': '揭示',
  'of acquirement': '获取',
}

const PROP_BASE: Record<string, string> = {
  rF: '火抗', rC: '冰抗', rPois: '毒抗', rN: '负能抗', rElec: '电抗', rCorr: '腐蚀抗',
  Str: '力量', Int: '智力', Dex: '敏捷', MP: '法力', HP: '生命', AC: '护甲',
  EV: '闪避', SH: '格挡', Slay: '屠戮', Will: '意志', Stlth: '潜行',
  Regen: '再生', RegenMP: '回魔', MPRegen: '回魔', HPRegen: '回血',
}

/** "rF+" → 火抗+, "Str-1" → 力量-1, unknown tokens stay verbatim. */
const PROP_LABELS: Record<string, string> = {
  '*Rats': '鼠群', '*Silence': '沉默', '*Corrode': '腐蚀', '*Contam': '污染',
  '*Drain': '汲取', '*Slow': '迟缓', '*Noise': '噪音', '*Tele': '传送',
  '*Rage': '随机狂暴', '*Blink': '随机闪现', '*Fragile': '脆弱', '*Harm': '伤害加深',
  '-Tele': '禁传送', '-Cast': '禁施法', '-Move': '禁移动', '-Scroll': '禁卷轴', '-Potion': '禁药水',
  '+Blink': '可闪现', '+Rage': '可狂暴',
  Ponderous: '笨重', rebuke: '反击', VirtueSH: '五德格挡', VirtueRefl: '五德反射', '^Fragile': '^脆弱',
  Fragile: '脆弱', Umbra: '幽影', SInv: '看见隐形', '+Inv': '可隐身', Fly: '飞行', '+Fly': '可飞行',
  Rampage: '冲锋', Spirit: '灵盾', Archmagi: '大法师', Acrobat: '杂技', Clarity: '清晰',
  Faith: '信仰', Reflect: '反射', rMut: '抗变异', Wiz: '巫术', Halo: '光环',
  Guile: '诡诈', Mayhem: '狂乱', Stasis: '锁定', Inacc: '失准', Wild: '野性',
  Corrosion: '腐蚀', Mesm: '迷惑', Bane: '厄运',
  RegenMP: '回魔', MPRegen: '回魔', HPRegen: '回血',
  Forge: '锻造', Stlth: '潜行', Arm: '护甲', Dodg: '闪避', Tloc: '传送',
  Shape: '变形', Melee: '近战', Range: '远程', Evo: '释放', Conj: '咒法',
  Alch: '炼金', Summ: '召唤', Necro: '死灵', Hex: '诅咒',
  Ice: '冰系', Fire: '火系', Air: '气系', Earth: '土系', Poison: '毒系',
  'one-handed': '单手', 'two-handed': '双手',
  slick: '光滑', slippery: '滑溜',
  draining: '汲取', 'holy wrath': '神圣之怒', flaming: '烈焰',
  freezing: '冰冻', electrocution: '电击', venom: '淬毒',
  distortion: '扭曲', chaos: '混沌', vamp: '吸血', vampirism: '吸血',
  curare: '箭毒',
  antimagic: '反魔法', pain: '痛苦', heavy: '沉重', spectral: '幽灵',
  speed: '急速', flame: '烈焰', freeze: '冰冻', drain: '汲取',
  Harm: '伤害', Death: '死亡',
  Elitism: '精英主义', Regent: '摄政', Fox: '狐狸',
}

/** Label of a property row: "rPois" → 毒抗, "*Rats" → 鼠群, "MP+10" → 法力+10. */
// Match whole names only: stash searches also accept regexes, inscriptions and
// engine-specific prefixes. Never rewrite a fragment of a custom query.
const stashTerms = new Map<string, string>([
  ['药水', 'potion'], ['卷轴', 'scroll'], ['戒指', 'ring'], ['护身符', 'amulet'],
  ['魔杖', 'wand'], ['法杖', 'staff'], ['武器', 'weapon'], ['护甲', 'armour'],
  ['斗篷', 'cloak'], ['手套', 'gloves'], ['靴子', 'boots'], ['头盔', 'helmet'],
  ['盾牌', 'shield'], ['魔法药水', 'potion of magic'], ['经验药水', 'potion of experience'],
  ['狂怒药水', 'potion of berserk rage'], ['加速药水', 'potion of haste'],
])
for (const [name, zh] of Object.entries(SCROLL_NAMES)) {
  if (!stashTerms.has(`${zh}卷轴`)) stashTerms.set(`${zh}卷轴`, `scroll of ${name}`)
}
for (const name of ['curing', 'heal wounds', 'haste', 'might', 'brilliance', 'invisibility',
  'resistance', 'cancellation', 'lignification', 'attraction', 'mutation', 'ambrosia', 'berserk rage',
  'enlightenment', 'moonshine', 'degeneration', 'flight']) {
  stashTerms.set(`${SUFFIXES[`of ${name}`]}药水`, `potion of ${name}`)
}

export function stashQuery(text: string): string {
  return stashTerms.get(text.trim()) ?? text
}

export function propLabel(label: string): string {
  return PROP_LABELS[label] ?? propToken(label)
}

export function propToken(tok: string): string {
  const m = /^(rF|rC|rPois|rN|rElec|rCorr|Str|Int|Dex|MP|HP|AC|EV|SH|Slay|Will|Stlth|RegenMP|MPRegen|HPRegen|Regen)((?:\++|-+|∞|[+-]?\d+)?)$/.exec(tok)
  if (!m) return tok
  return PROP_BASE[m[1]] + (m[2] ?? '')
}

const PARENS: Record<string, string> = {
  worn: '已穿戴',
  unknown: '未知', bound: '已束缚', equipped: '已装备',
  cursed: '被诅咒', curse: '诅咒',
  melded: '已融合',
  quivered: '已预备',
  'in hand': '手持',
  offhand: '副手',
  'in offhand': '副手',
  'in shop': '商店中',
  'in stash': '藏匿处',
  'around neck': '佩戴于颈',
  'on left hand': '戴于左手',
  'on right hand': '戴于右手',
  active: '生效中',
  inert: '未激活',
  empty: '空',
  forbidden: '禁用',
  useless: '无用',
  'in inventory': '在背包中', 'unidentified': '未鉴定', 'unidentified scroll': '未鉴定',
  removed: '已取下',
  wielded: '已持握',
  weapon: '武器',
  armour: '护甲',
  jewellery: '首饰',
  missile: '投掷物',
  book: '书',
  potion: '药水',
  wand: '魔杖',
  staff: '法杖',
  speed: '急速',
  freeze: '冰冻',
  flame: '烈焰',
  elec: '电击',
  frost: '寒霜',
  holy: '神圣',
  venom: '淬毒',
  protection: '防护',
  evasion: '闪避',
  might: '力量',
  enlightenment: '启明', moonshine: '月光', magic: '魔法',
  curing: '治愈', 'heal wounds': '疗伤', haste: '加速', brilliance: '才智',
  agility: '敏捷', mutation: '变异', cancellation: '解除', ambrosia: '神馔',
  attraction: '吸引', 'berserk rage': '狂怒', invisibility: '隐身',
  lignification: '木化', resistance: '抗性', degeneration: '退化',
  experience: '经验', flight: '飞行', stabbing: '背刺',
  'the warp': '扭曲', dyed: '染色的', leather: '皮革',
}

function singular(w: string): string {
  if (/(?:ch|sh|ss|x|z)es$/.test(w)) return w.replace(/es$/, '')
  if (/[^s]s$/.test(w)) return w.slice(0, -1)
  return w
}

/** Translate a run of words, longest dictionary phrase first. Returns null on a gap. */
function phrase(m: Matcher, words: string[]): string | null {
  if (words.length === 0) return ''
  const out: string[] = []
  let i = 0
  while (i < words.length) {
    let hit: string | null = null
    for (let n = Math.min(4, words.length - i); n >= 1; n--) {
      const chunk = words.slice(i, i + n).join(' ')
      const t = m.exact.get(chunk)
        ?? (n === 1 && chunk !== chunk.toLowerCase() ? m.exact.get(chunk.toLowerCase()) : undefined)
      if (t) {
        out.push(t)
        i += n
        hit = t
        break
      }
    }
    if (hit) continue
    const w = words[i]
    const lower = w.toLowerCase()
    const adj = ADJECTIVES[lower]
    const direct = m.exact.get(w) ?? ITEM_NAMES[lower] ?? FALLBACK_ITEM_NAMES[lower]
    // Case-folding is only safe for words the engine already prints in lower
    // case ("kobolds"). Otherwise a capitalized UI word ("Collapsed") would
    // match an unrelated engine entry ("collapsed" = fell over).
    const single = direct ?? (w === lower ? m.exact.get(singular(lower)) : undefined)
    if (adj) out.push(adj)
    else if (single) out.push(single)
    else if (/^[+][0-9]+$/.test(w) || /^[-–—]$/.test(w)) out.push(w)
    // Unknown qualifier ("calcified"): still fail rather than silently drop
    // information. Known adjectives are listed above; add new ones there.
    else return null
    i++
  }
  return out.join('')
}

/**
 * Last-resort item name: keep known words translated and quarantine unknown
 * qualifiers in parentheses ("（flibbertigibbet）小装置"). Only used when the
 * final noun itself is known, so the player still sees what the item is.
 */
function loosePhrase(m: Matcher, words: string[]): string | null {
  if (words.length < 2) return null
  // Engine dictionary keys include bare articles and prepositions ("a" is
  // 一阵, and plurals collapse "as" → "a"). They can never be an item
  // qualifier, so never let them swallow a word here.
  const STOP = new Set([
    'a', 'an', 'the', 'and', 'or', 'as', 'of', 'to', 'for', 'in', 'on', 'at',
    'by', 'with', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its',
  ])
  const known = (w: string): string | undefined => {
    const lower = w.toLowerCase()
    if (w.length < 2 || STOP.has(lower)) return undefined
    return ADJECTIVES[lower]
      ?? m.exact.get(w)
      ?? (w === lower ? m.exact.get(singular(lower)) : undefined)
  }
  if (!known(words[words.length - 1])) return null
  let out = ''
  for (const w of words) {
    const hit = known(w)
    out += hit ?? `（${w}）`
  }
  return out
}

export interface ItemParts {
  hotkey: string
  plus: string
  qty: number
  body: string
  paren: string
}

/** Split a name into its mechanical pieces without translating anything. */
export function splitItem(raw: string): ItemParts {
  let rest = raw.trim().replace(/[.。]$/, '')
  const hotkey = HOTKEY_PREFIX.exec(rest)?.[1] ?? ''
  if (hotkey) rest = rest.slice(hotkey.length)
  let paren = ''
  let displayQty = 0
  const multiplier = /\s*[×x]\s*(\d+)$/i.exec(rest)
  if (multiplier) {
    displayQty = Number(multiplier[1])
    rest = rest.slice(0, multiplier.index).trimEnd()
  }
  const properties = /\s*\{[^{}]+\}$/.exec(rest)
  const beforeProperties = properties ? rest.slice(0, properties.index) : rest
  const p = TRAILING_PAREN.exec(beforeProperties)
  if (p) {
    paren = p[1]
    rest = beforeProperties.slice(0, p.index) + (properties?.[0] ?? '')
  }
  rest = rest.replace(ARTICLES, '')
  let qty = 0
  const q = LEADING_QTY.exec(rest)
  if (q && !/^\d+\s*$/.test(rest)) {
    qty = Number(q[1])
    rest = rest.slice(q[0].length)
  }
  let plus = ''
  const pl = LEADING_PLUS.exec(rest)
  if (pl) {
    plus = pl[1]
    rest = rest.slice(pl[0].length)
  }
  return { hotkey, plus, qty: qty || displayQty, body: rest.trim().replace(/[.。]$/, ''), paren }
}

export function translateScroll(m: Matcher, raw: string): string | null {
  const { hotkey, plus, qty, body, paren } = splitItem(raw)
  if (plus) return null
  const count = qty > 1 ? `×${qty}` : ''
  const labelled = /^scrolls?\s+labell?ed\s+(.+)$/i.exec(body)
  if (labelled && (!paren || paren.toLowerCase() === 'unknown')) {
    return `${hotkey}卷轴（标签 ${labelled[1]}）${count}`
  }
  const name = /^scrolls? of (.+)$/i.exec(body)?.[1].toLowerCase()
  if (!name || (paren && paren.toLowerCase() !== 'cancels current teleport')) return null
  const translated = Object.hasOwn(SCROLL_NAMES, name) ? `${SCROLL_NAMES[name]}卷轴` : m.exact.get(`scroll of ${name}`)
  return translated ? `${hotkey}${translated}${paren ? '（取消当前传送）' : ''}${count}` : null
}

/**
 * Translate an item name. Returns null when any piece is unknown, so callers
 * can keep the English name rather than print a half-translated one.
 */
export function translateItem(m: Matcher, raw: string, opts?: { loose?: boolean }): string | null {
  if (!raw || !/[A-Za-z]/.test(raw)) return null
  const parchment = /^(?:(?:a|an|the)\s+)?(?:pieces\s+)?parchment of (.+)$/i.exec(raw.trim())
  if (parchment) {
    const spell = parchment[1].trim()
    const translated = m.exact.get(spell) ?? m.exact.get(spell.toLowerCase())
      ?? m.exact.get(`scroll of ${spell.toLowerCase()}`)
    if (translated && translated !== spell) return `${translated.replace(/的$/, '')}羊皮纸`
  }
  const tremor = /^(?:(?:a|an|the)\s+)?tin of tremorstones\s*\((\d+)\/(\d+)\)$/i.exec(raw.trim())
  if (tremor) return `一罐震石（${tremor[1]}/${tremor[2]}）`
  const translatedScroll = translateScroll(m, raw)
  if (translatedScroll) return translatedScroll
  const unknownPotion = raw.trim().replace(/^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/, '').replace(/^(?:a|an|the)\s+/i, '').replace(/[.。]$/, '')
  if (/^unlabelled flask containing a single dose of unknown liquid$/i.test(unknownPotion)) {
    const prefix = HOTKEY_PREFIX.exec(raw)?.[1] ?? ''
    return `${prefix}一瓶成分不明的药水`
  }
  const magicPotion = raw.trim().replace(/^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/, '').replace(/^(?:a|an|the)\s+/i, '').replace(/[.。]$/, '')
  if (/^potion of magic(?:\s*\(magic\))?$/i.test(magicPotion)) {
    const prefix = /^\s*((?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+)/.exec(raw)?.[1] ?? ''
    return `${prefix}魔法药水${/\(magic\)/i.test(magicPotion) ? '（魔法）' : ''}`
  }
  const row = /^\s*((?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+)(.*)$/.exec(raw)
  const originalHotkey = row?.[1] ?? ''
  const source = row?.[2] ?? raw
  // Shop rows put the price first: "202 gold a runed buckler" or "50 gold 5 darts".
  // Match quantity-prefixed stock before the general price-first branch.
  const priceQuantityShop = /^(\d+)\s+gold(?:\s+pieces)?[\s,;:]+(\d+)\s+(.+)$/i.exec(source.trim())
  if (priceQuantityShop) {
    const unknown = /\s+\(unknown\)$/i.test(priceQuantityShop[3])
    const item = translateItem(m, `${priceQuantityShop[2]} ${priceQuantityShop[3].replace(/\s+\(unknown\)$/i, '').replace(/[.。]$/, '')}`, opts)
    if (item) return `${originalHotkey}${item}${unknown ? '（未知）' : ''}（${priceQuantityShop[1]} 金币）`
  }
  const priceFirstShop = /^(\d+)\s+gold(?:\s+pieces)?[\s,;:]+((?:a|an|the)\s+)?(.+)$/i.exec(source.trim())
  if (priceFirstShop && !/^\(you have \d+ gold\)$/i.test(priceFirstShop[3])) {
    const unknown = /\s+\(unknown\)$/i.test(priceFirstShop[3])
    const name = `${priceFirstShop[2] ?? ''}${priceFirstShop[3]}`.replace(/\s+\(unknown\)$/i, '').replace(/[.。]$/, '')
    const item = translateItem(m, name, opts)
    if (item) return `${originalHotkey}${item}${unknown ? '（未知）' : ''}（${priceFirstShop[1]} 金币）`
  }
  // Reassignment rows: "s -> M - a potion of mutation".
  let prefix = ''
  const reassign = /^(\s*\S\s*->\s*\S\s+[-+#$]\s+)/.exec(raw)
  let text = raw
  if (reassign) {
    prefix = reassign[1]
    text = raw.slice(prefix.length)
  }
  const hotkey = (HOTKEY_PREFIX.exec(text)?.[1] ?? '') + ''
  // Dungeon features follow their own grammar ("a stone staircase leading down").
  const feat = featureName(text)
  if (feat && feat !== text) return prefix + feat
  const noHot = (hotkey ? text.slice(hotkey.length) : text).trim()
  const location = /^\[right here\]\s+(.+)$/.exec(noHot)
  if (location) {
    const item = translateItem(m, location[1], opts)
    if (item) return prefix + hotkey + '[就在这里] ' + item
  }
  // Several items on one line: "a +0 club; a stone" / "…; a rat corpse".
  if (noHot.includes(';')) {
    const parts = noHot.split(/\s*;\s*/).filter(Boolean)
    const zh = parts.map((p) => translateItem(m, p))
    if (zh.length > 1 && zh.every((z) => z !== null)) return prefix + hotkey + zh.join('；')
  }
  // Pair framing must be applied before whole-name lookups, which often
  // contain the inner "pair of boots" but omit the leading enchantment.
  // Whole-name hits first (articles included), then the grammar below.
  const bare = noHot.replace(ARTICLES, '')
  const isPairName = /^(?:(?:cursed\s+)?(?:[+-]\d+\s+)?)?pair of\s+/i.test(bare)
  const cap = bare.charAt(0).toUpperCase() + bare.slice(1)
  const title = bare.replace(/\b[a-z]/g, (c) => c.toUpperCase())
  const direct = !isPairName && (m.exact.get(noHot)
    ?? m.exact.get(bare)
    ?? m.exact.get(cap)
    ?? m.exact.get(title)
    // Single-word proper nouns often exist only in lower case ("fireball").
    ?? (bare.includes(' ') && !/^(?:orb|wand|ring|amulet) of /i.test(bare) ? undefined : m.exact.get(bare.toLowerCase())))
  if (direct) return prefix + hotkey + direct
  const book = bookName(bare, name => m.exact.get(name))
  if (book) return prefix + hotkey + book

  const parts = splitItem(text)
  if (!parts.body) return null

  // Unidentified shop stock carries `(unknown)` as a qualifier, not as part
  // of the item name. Preserve it while leaving the rest of the grammar strict.
  const unknown = /^(.*?)\s+\(unknown\)$/i.exec(parts.body)
  if (unknown) parts.body = unknown[1]

  // Artefact property braces: keep the token order, translate the known
  // abbreviations ("rF+ Str-1 MP+9"), leave anything else as-is.
  let propNote = ''
  const brace = /^(.*?)\s*(\{.*\})$/.exec(parts.body)
  let body = parts.body
  // Shop and pickup render some armour materials as parenthesised prefixes:
  // "(dyed) (leather) armour". They are qualifiers, not unknown item names.
  body = body.replace(/\((dyed|leather|tin)\)\s*/gi, '$1 ')
  if (brace) {
    body = brace[1].trim()
    const inner = brace[2].replace(/^\{|\}$/g, '')
    // Tokens may be comma-separated ("Ponderous, Int+5, Forge"); keep the
    // separators so the brace reads the same after translation.
    const tokens = inner.split(/(,\s*|\s+)/).map((tok) => (/,|\s/.test(tok) ? tok : propLabel(tok)))
    propNote = ` {${tokens.join('')}}`
  }
  // Some inventory rows put the jewellery effect before the worn qualifier.
  const flightRing = /^ring \(flight\)$/i.test(body)
  if (flightRing) body = 'ring'

  // DCSS puts the enchantment before "pair of". Keep it and the outer
  // qualifiers on the same path as the base name, ego, and artefact properties.
  const pair = /^(?:(cursed)\s+(?:([+-]\d+)\s+)?)?pair of (.+)$/i.exec(body)
  if (pair) body = pair[3]

  // "dagger of venom", "ring of protection and evasion"
  // The generated scroll label is opaque. Keep it out of the name grammar,
  // but let quantities, inscriptions and qualifiers use the normal path.
  const scroll = /^scrolls?\s+labell?ed\s+(.+)$/i.exec(body)
  let base = scroll ? 'scroll' : body
  // Named artefacts: 'the ring "Voer"' → 「Voer」戒指.
  const quoted = /^(.*?)\s*"([^"]+)"(.*)$/.exec(body)
  let quothName = ''
  if (quoted) {
    base = `${quoted[1]} ${quoted[3]}`.trim()
    // Use a canonical full-item key, never translate random names by themselves.
    const known = m.exact.get(body)
    quothName = known ? /["“「]([^"”」]+)["”」]/.exec(known)?.[1] ?? quoted[2] : quoted[2]
  }
  let suffixZh = ''
  let suffixNote = ''
  let artefactName = ''
  // Resolve the identity after removing display qualifiers such as charges.
  const typedName = /^(ring|amulet|wand) \(([^()]+)\)$/i.exec(base)
  const subtype = /^(ring|amulet|wand)$/i.test(base) && parts.paren
    ? m.exact.get(`${base} of ${parts.paren}`.toLowerCase())
    : undefined
  if (subtype) parts.paren = ''
  const canonical = !quoted && !scroll && / of /i.test(base)
    ? m.exact.get(base) ?? (/^(?:ring|amulet|wand|orb) of /i.test(base) ? m.exact.get(base.toLowerCase()) : undefined)
    : typedName ? m.exact.get(`${typedName[1]} of ${typedName[2]}`.toLowerCase()) : subtype
  const ofIdx = canonical ? -1 : base.toLowerCase().indexOf(' of ')
  if (ofIdx > 0) {
    const suffixRaw = base.slice(ofIdx + 1)
    const suffix = suffixRaw.toLowerCase()
    base = base.slice(0, ofIdx)
    const ego = suffix.slice(3)
    suffixZh = (ARMOUR_BASE.test(base) ? egoHeading(ego) : undefined)
      ?? SUFFIXES[suffix] ?? (!quoted && !brace && Object.hasOwn(WEAPON_EGO_LABELS, ego) ? WEAPON_EGO_LABELS[ego] : '')
    if (!suffixZh) {
      // "of <spell/item name>": the name is in the engine dictionary
      // ("parchment of Call Canine Familiar").
      const rawName = suffixRaw.replace(/^of\s+/i, '')
      // Only proper names ("Call Canine Familiar"), never lower-case ego words
      // like "flaming" (that is a suffix, not a name).
      const named = /^[A-Z]/.test(rawName)
        ? (m.exact.get(rawName)
          ?? m.exact.get(rawName.charAt(0).toUpperCase() + rawName.slice(1))
          ?? m.exact.get(rawName.toLowerCase()))
        : undefined
      if (named) suffixZh = named
    }
    if (!suffixZh) {
      // "of A and B": try each side, else keep the proper name in parentheses
      const both = suffix.split(/\s+and\s+/)
      const keys = both.map((s) => s.startsWith('of ') ? s : `of ${s}`)
      if (keys.every((s) => SUFFIXES[s])) suffixZh = keys.map((s) => SUFFIXES[s]).join('与')
      // An unknown brand/spell name ("parchment of Volatile Blastmotes") stays
      // in its original spelling, but the noun around it is translated.
      else {
        const name = suffixRaw.replace(/^of\s+/i, '')
        if (brace && /^(?:the\s+)?[A-Z]/.test(name) && !quothName) artefactName = name
        else suffixNote = name
      }
    }
  }

  const baseWords = base.split(/\s+/).filter(Boolean)
  const baseZh = canonical || (phrase(m, baseWords) ?? (opts?.loose ? loosePhrase(m, baseWords) : null))
  if (!baseZh) return null

  // "+0" is noise in Chinese names (and every starting weapon has it).
  const enchantment = pair?.[2] ?? parts.plus
  const plus = pair || enchantment !== '+0' ? enchantment : ''
  const framing = pair ? `${pair[1] ? '被诅咒的' : ''}一双` : ''
  let out = framing + (suffixZh ? `${suffixZh}的${plus}${baseZh}` : `${plus}${baseZh}`)
  if (flightRing) out += '（飞行）'
  if (scroll) out += `（标签 ${scroll[1]}）`
  if (quothName || artefactName) out += `「${quothName || artefactName}」`
  if (!suffixZh && suffixNote) out += `（${suffixNote}）`
  const STATUS_PARENS = /^(已穿戴|未知|已束缚|被诅咒|诅咒|已装备|已取下|已持握|手持|副手|已预备|在背包中|商店中|藏匿处|已融合|未鉴定|生效中|未激活|空|禁用|无用|佩戴于颈|戴于左手|戴于右手)$/
  const parenKnown = PARENS[parts.paren.toLowerCase()]
  const parenIdentity = !!parenKnown && !STATUS_PARENS.test(parenKnown)
  if (parenIdentity) out += `（${parenKnown}）`
  if (parts.qty > 1) out += `×${parts.qty}`
  if (parts.paren) {
    const translateParenPart = (seg: string): string => {
      const trimmed = seg.trim()
      const low = trimmed.toLowerCase()
      const known = PARENS[low]
      if (known) return known
      const price = /^(\d+)\s+gold(?:\s+pieces)?$/i.exec(trimmed)
      if (price) return `${price[1]} 金币`
      const gained = /^gained\s+(\d+)$/i.exec(trimmed)
      if (gained) return `获得 ${gained[1]}`
      if (/^\d+(?:\/\d+)?$/.test(trimmed)) return trimmed
      const brand = SUFFIXES[`of ${low}`]
        ?? (!quoted && !brace && Object.hasOwn(WEAPON_EGO_LABELS, low) ? WEAPON_EGO_LABELS[low] : undefined)
        ?? m.exact.get(trimmed)
      if (brand) return brand
      const nested = /^(.*?)\s*\((worn|curse|cursed|bound|melded|quivered|in hand|offhand)\)$/i.exec(trimmed)
      if (nested) {
        const qual = PARENS[nested[2].toLowerCase()] ?? nested[2]
        return `${translateItem(m, nested[1]) ?? nested[1]}（${qual}）`
      }
      return ''
    }
    let inner = translateParenPart(parts.paren)
    if (!inner && parts.paren.includes(',')) {
      const segs = parts.paren.split(/\s*,\s*/).map(translateParenPart)
      if (segs.length > 1 && segs.every(Boolean)) inner = segs.join('，')
    }
    if (inner && !parenIdentity) out += `（${inner}）`
    else if (!parenKnown) return null
  }
  if (unknown) out += '（未知）'
  return prefix + parts.hotkey + out + propNote
}
