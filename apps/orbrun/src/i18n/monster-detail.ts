import { shapeName } from './chaos-shape'
import { stripDcss } from '../game/dcss-colors'
import type { Billboard } from '@orbrun/scene'
import { isZh, t, tExact, tItem, tTitle } from './index'
import { lookupMonsterStatus, lookupProse } from './describe'
import { translateMonsterPanelStatus } from './status'
import { matchTitle } from './titles'
import { MONSTER_QUOTE_VARIANTS } from './monster-prose-zh'
import { MONSTER_NAMES } from './names-zh'

const commonMonsterNames: Record<string, string> = {
  'nameless horror': '无名恐怖',
  'unseen horror': '无形恐怖',
  'lurking horror': '潜伏恐怖',
  'thrashing horror': '鞭笞恐怖',
  'eldritch horror': '诡异恐怖',
  'slime creature': '史莱姆生物',
  'titanic slime creature': '巨型史莱姆生物',
  'merged slime creature': '融合史莱姆',
  'azure jelly': '天蓝果冻怪',
  'star jelly': '星之果冻',
  jelly: '果冻怪',
  'royal jelly': '果冻王',
  'rockslime': '岩石史莱姆',
}

const epithets: Record<string, string> = {
  'Agnes the Wanderer': '漫游者', 'Aizul the Neglectful Guardian': '失职的守护者',
  'Amaemon the Diabolical Poisoner': '魔毒师', 'Antaeus, Guardian of Cocytus': '冰狱守护者',
  'Arachne the Outcast': '放逐者', 'Asmodeus, Prince of Gehenna': '火狱王子',
  'Asterion the Fallen King': '堕落之王', 'Azrael the Boundless Flame': '无尽之焰',
  'Bai Suzhen, Madame White Snake': '白蛇夫人', 'Boreas, Scion of the North Wind': '北风之裔',
  'Boris, Master of Life and Death': '生死大师', 'Cassandra the Doomed Oracle': '厄命先知',
  'Cerebov, Demon Lord of Fire and Steel': '火与钢的魔君', 'Chuck the Collector': '收藏家',
  'Crazy Yiuf the Enlightened': '开悟的', 'Dispater, Lord of the Iron City': '铁城之主',
  'Dissolution, High Priest of Jiyva': '吉瓦的大祭司', 'Donald the Adventurer': '冒险家',
  'Dowan, Brother of Duvessa': '杜维莎之弟', 'Duvessa, Sister of Dowan': '多万之姐',
  'Edmund the Younger': '小', 'Ereshkigal, Queen of Tartarus': '暗狱女王', 'Erica the Fiery-Tempered': '火爆脾气的',
  'Erolcha the Cunning': '狡猾的', 'Eustachio the Magnificent': '非凡的', 'Fannar the Cold-Hearted': '冷酷的',
  'Frances, Duchess of Pandemonium': '混沌魔域女公爵', 'Frederick the Flawless': '完美无瑕的',
  'Gastronok the Ponderous': '笨重的', 'Geryon, Gatekeeper of Hell': '地狱门卫',
  'Gloorx Vloq, Demon Lord of Darkness': '黑暗魔君', 'Goji, Who Cannot Be Seen': '无影的',
  'Grum the Hunter': '猎手', 'Grunn the Punished': '受罚者', 'Harold the Weathered': '饱经风霜的',
  'Ignacio, Master of Excruciating Pain': '剧痛大师', 'Ijyb the Inquisitive': '好奇的',
  'Ilsuiw, Witch of the Tides': '潮汐女巫', 'Jeremiah, Barachi Dreamer': '巴拉奇族逐梦者',
  'Jessica the Apprentice Sorceress': '见习女巫', 'Jorgrun Earthshaker': '震地者',
  'Jory the Bloodstained Count': '血染伯爵', 'Joseph, a Mercenary': '佣兵', 'Josephina the Ice-Lich': '冰巫妖',
  'Josephine the Decaying Necromancer': '腐朽的死灵法师', 'Khufu the Undying Pharaoh': '不死法老',
  'Kirke, Weaver of Myths': '神话编织者', 'Lodul the Thunderous': '雷鸣',
  'Lom Lobon, Demon Lord of Forbidden Knowledge': '禁忌知识的魔君', 'Louise the Corrupted': '堕落的',
  'Maggie the Vainglorious': '爱慕虚荣的', 'Mara, Lord of Illusions': '幻象之主', 'Margery the Dragonslayer': '屠龙者',
  'Maurice the Thief': '窃贼', 'Menkaure, Prince of Dust': '尘埃王子', 'Mennas, the Voice of Zin': '辛之声',
  'Mlioglotl, the Unformed Horror': '无形恐魔', 'Mnoleg, Demon Lord of Chaos': '混沌魔君',
  'Murray the Demonic Talking Skull': '会说话的恶魔颅骨', 'Natasha, Servant of Life and Death': '生死侍从',
  'Nellie, Star of the Show': '舞台明星', 'Nergalle, Lorekeeper of the Fallen': '亡者传说的守护人',
  'Nessos the Markscentaur': '半人马神射手', 'Nikola the Mad Inventor': '疯狂发明家',
  'Nobody, Grudge of the Unmourned': '无人悼念者的怨恨', 'Norris the Philosopher': '哲学家',
  'Parghit the Mighty': '强大的', 'Pargi the Meek': '温顺的', 'Pikel, Merchant of Souls': '灵魂商人',
  'Polyphemus the Watchful Shepherd': '警觉的牧羊人', 'Robin of the Strong Arm': '铁臂',
  'Roxanne, Geomancer Emeritus': '荣休地脉法师', 'Rupert the Wild': '狂野的', 'Saint Roka the Messiah': '救世主',
  'Sigmund the Dreaded': '可怖的', 'Snorg the Insatiable': '贪得无厌的', 'Sojobo, Queen of Tengu': '天狗女王',
  'Sonja, the Graceful Assassin': '优雅的刺客', 'Sprozz, Inventive Apiarist': '巧思养蜂师', 'Terence the Veteran': '老兵',
  'Tiamat, Avatar of the Dragonlord': '龙王化身', 'Urug the Orcish Ballista': '兽人弩炮手', 'Vashnia the Elite Marksnaga': '娜迦精英射手',
  'Vv the Exile': '流亡者', 'Wiglaf the Gunnerdwarf': '矮人枪手', "Xak'krixis, Royal Expeditionary Alchemist": '皇家远征炼金师',
  'Xtahua the Ancient': '远古之龙', 'Zenata, Seeker of Sheza': '谢扎的追寻者',
}
const extraNames: Record<string, string> = {
  Boreas: '玻瑞阿斯', Goji: '戈吉', Agnes: '阿格尼丝', Nessos: '内索斯',
  'Crazy Yiuf': '丘夫',
}
export function knownMonsterTitle(title: string): string | null {
  if (!isZh()) return null
  const form = shapeName(title)
  if (form) return form
  if (!Object.hasOwn(epithets, title)) return null
  const name = title.split(/,| the | Earthshaker$| of the /)[0]
  return `${epithets[title]}${extraNames[name] ?? t(name)}`
}

export function monsterTitle(title: string): string {
  if (!isZh()) return title
  const form = shapeName(title)
  if (form) return form
  const draugr = /^(?:An? )?(.+) draugr\.?$/i.exec(title)
  if (draugr) {
    const species = tExact(draugr[1])
    if (species !== draugr[1]) return `${species}尸鬼`
  }
  const bare = title.replace(/^(?:an?|the)\s+/i, '').replace(/\.$/, '')
  const common = commonMonsterNames[bare.toLowerCase()] ?? MONSTER_NAMES[bare.toLowerCase()]
  if (common) return common
  const slime = /^(?:small|large|titanic|very large|enormous) slime creature$/i.exec(bare)
  if (slime) {
    const size: Record<string, string> = {
      small: '小型', large: '大型', titanic: '巨型', 'very large': '超大型', enormous: '庞大',
    }
    return `${size[slime[0].replace(/ slime creature$/i, '').toLowerCase()] ?? ''}史莱姆生物`
  }
  if (/^laughing skull$/i.test(bare)) return '笑颅骨'
  const ugly = /^(red|white|green|brown|purple|cyan) ((?:very )?ugly thing)$/i.exec(bare)
  if (ugly) {
    const colours: Record<string, string> = { red: '红', white: '白', green: '绿', brown: '棕', purple: '紫', cyan: '青' }
    return `${colours[ugly[1].toLowerCase()]}色${t(ugly[2].toLowerCase())}`
  }
  const beast = /^(?:(juvenile|mature|elder) )?weirdshock beast$/i.exec(bare)
  if (beast) {
    const ages: Record<string, string> = { juvenile: '幼年', mature: '成年', elder: '老年' }
    return `${ages[beast[1]?.toLowerCase()] ?? ''}异电兽`
  }
  return knownMonsterTitle(title) ?? tTitle(title)
}

export function monsterGroupLabel(name: string, plural: string | undefined, count: number): string {
  if (!isZh()) return count === 1 ? name : `${count} ${plural || name}`
  const undead = /^(.+) (zombie|skeleton|simulacrum|spectre)$/.exec(name)
  const base = undead ? tExact(undead[1]) : ''
  const suffix = { zombie: '僵尸', skeleton: '骷髅', simulacrum: '冰像', spectre: '幽魂' }
  const derived = undead && base !== undead[1] ? base + suffix[undead[2] as keyof typeof suffix] : null
  const localized = knownMonsterTitle(name) ?? derived ?? tExact(name)
  if (count === 1) return localized
  if (localized !== name) return `${localized}×${count}`
  return `${count} ${plural || name}`
}

export function monsterInspectLabel(name: string, index: number, count: number): string {
  const position = count > 1 ? ` (${index + 1} of ${count})` : ''
  if (!isZh()) return `Inspect ${name}${position}`
  return `查看${monsterGroupLabel(name, undefined, 1)}${count > 1 ? `（${index + 1}/${count}）` : ''}`
}

export function monsterPickerLabel(group: string): string {
  return isZh() ? `选择要查看的怪物：${group}` : `Choose a monster to inspect: ${group}`
}

const wounds: Record<NonNullable<Billboard['damage']>, [string, string]> = {
  uninjured: ['Uninjured', '未受伤'],
  lightly_damaged: ['Lightly wounded', '轻伤'],
  moderately_damaged: ['Moderately wounded', '中度受伤'],
  heavily_damaged: ['Heavily wounded', '重伤'],
  severely_damaged: ['Severely wounded', '伤势严重'],
  almost_dead: ['Almost dead', '濒死'],
}

const attitudes: Record<NonNullable<Billboard['attitude']>, [string, string]> = {
  hostile: ['Hostile', '敌对'], neutral: ['Neutral', '中立'],
  good_neutral: ['Peaceful', '和平'], friendly: ['Friendly', '友好'],
}

// Translate the common condition badges using the same terms as the describe pane.
// Ignore non-condition badges (attitude, demon tier, ground items, etc.).
const badgeStatuses: Record<string, string> = {
  TRAP_NET: 'caught', TRAP_WEB: 'webbed', SUMMONED: 'summoned', MINION: 'minion',
  POISON: 'poisoned', MORE_POISON: 'very poisoned', MAX_POISON: 'extremely poisoned',
  STICKY_FLAME: 'burning', INNER_FLAME: 'inner flame', CONSTRICTED: 'constricted',
  BERSERK: 'berserk', FRENZIED: 'frenzied', SLOWED: 'slow', HASTED: 'fast', MIGHT: 'strong',
  PETRIFYING: 'petrifying', PETRIFIED: 'petrified', PARALYSED: 'paralysed', BLIND: 'blind',
  FLEEING: 'fleeing', UNAWARE: 'unaware', CONFUSED: 'confused', STAB_BRAND: 'asleep',
  CORRODED: 'corroded', DAZED: 'dazed', ANTIMAGIC: 'magic disrupted', WEAKENED: 'weak',
  TELEPORTING: 'teleporting', REGENERATION: 'regenerating', WEAK_WILLED: 'weak-willed',
  PAIN_MIRROR: 'reflects damage', RECALL: 'chanting recall', DRAIN: 'drained', IDEALISED: 'idealised',
  BOUND_SOUL: 'soul bound', INFESTED: 'infested', SWIFT: 'swift', VILE_CLUTCH: 'clutched',
  SLOWLY_DYING: 'dying', FIRE_CHAMP: 'flame-wreathed', ANGUISH: 'anguished', CONC_VENOM: 'curare',
  PARTIALLY_CHARGED: 'charging', FULLY_CHARGED: 'charged', DEFLECT_MISSILES: 'deflects missiles',
  STILL_WINDS: 'stilling wind', WATERLOGGED: 'flooded', RESISTANCE: 'resistant', GLOW_LIGHT: 'contam',
  GLOW_HEAVY: 'heavy contam', PAIN_BOND: 'pain bonded', BULLSEYE: 'bullseye target', VITRIFIED: 'vitrified',
  CURSE_OF_AGONY: 'agonized', RETREAT: 'retreating', VENGEANCE_TARGET: 'target of vengeance',
  TOUCH_OF_BEOGH: 'divinely empowered', RIMEBLIGHT: 'rimeblight', SHADOWLESS: 'shadowless', BIND: 'bound',
  SIGN_OF_RUIN: 'sign of ruin', DOUBLED_VIGOUR: 'doubled vigour', KINETIC_GRAPNEL: 'grapneled',
  TEMPERED: 'tempered', LACED_WITH_CHAOS: 'chaos-laced', VEXED: 'vexed', MAGNETISED: 'magnetised',
  FIGMENT: 'figment', PARADOX: 'paradox', WARDING: 'warded', DIMMED: 'dim', STRONG_WILLED: 'strong-willed',
  NOBODY_MEMORY_1: '1 memory left', NOBODY_MEMORY_2: '2 memories left', NOBODY_MEMORY_3: '3 memories left',
}

export function monsterPickerDetails(monster: Billboard, iconName: (tile: number) => string | undefined): string {
  const lang = isZh() ? 1 : 0
  const details = new Set([wounds[monster.damage ?? 'uninjured'][lang], attitudes[monster.attitude ?? 'hostile'][lang]])
  for (const icon of monster.statusIcons ?? []) {
    if (icon.square) continue
    const name = iconName(icon.tile)
    const status = name && Object.hasOwn(badgeStatuses, name) ? badgeStatuses[name] : undefined
    if (status) details.add(translateMonsterPanelStatus(status))
  }
  if (details.size === 2) details.add(isZh() ? '无状态效果' : 'No status effects')
  return [...details].join(' · ')
}

/** A species quote may directly follow the monster's own quote. */
export function monsterQuotePane(raw: string): string {
  if (!isZh()) return raw
  const lines = raw.split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length;) {
    let next = i + 1
    let shown = lines[i]
    for (let end = lines.length; end > i; end--) {
      const translated = lookupProse(lines.slice(i, end).join('\n'))
      if (translated) {
        shown = translated
        next = end
        break
      }
    }
    if (shown === lines[i]) {
      // The known variant must occupy the rest of the pane (species quotes are
      // appended last), or be the entire single quote.
      const suffix = stripDcss(lines.slice(i).join('\n')).replace(/\s+/g, ' ').trim()
      const variant = MONSTER_QUOTE_VARIANTS.find(([start]) => suffix.startsWith(start))
      if (variant) { shown = variant[1]; next = lines.length }
    }
    out.push(shown)
    i = next
  }
  return out.join('\n')
}

const extraStatuses: Record<string, string> = {
  'deflecting missiles': '偏转飞弹', 'divinely shielded': '圣盾庇护', 'maybe fake': '疑似幻象',
  'out of phase': '相位偏移', stampeding: '狂奔', 'your guardian': '你的守护者',
}

/** A status heading and its prose are one engine entry, even when the body has paragraphs. */
export function monsterStatusPane(raw: string): string {
  if (!isZh()) return raw
  const headings = [...raw.matchAll(/^<(?:white|w)>([^\n:<>]+):(?:<[^>]+>)*[ \t]*$/gmi)]
  if (!headings.length) return lookupProse(raw) ?? raw
  return raw.slice(0, headings[0].index) + headings.map((heading, i) => {
    const end = headings[i + 1]?.index ?? raw.length
    const start = heading.index + heading[0].length
    const body = raw.slice(start, end)
    const title = extraStatuses[heading[1].toLowerCase()] ?? translateMonsterPanelStatus(heading[1])
    const label = title === heading[1] ? t(title) : title
    // Some statuses append a separate, blue player-specific combat note.
    const split = body.search(/<blue>/i)
    const prose = split < 0 ? body : body.slice(0, split)
    const translation = lookupProse(prose) ?? lookupMonsterStatus(heading[1])
    const note = split < 0 ? '' : body.slice(split).replace(/(<blue>)([^<]+)(?=<|$)/gi, (raw, tag: string, value: string) => {
      const text = value.replace(/\s+/g, ' ').trim()
      const translated = matchTitle(text) ?? lookupProse(text)
      return translated ? `${tag}${translated}` : raw
    })
    const original = heading[0].replace(`${heading[1]}:`, () => label === heading[1] ? `${label}:` : `${label}：`)
    return original + (translation ? `\n   ${translation.trim().replaceAll('\n', '\n   ')}\n\n` : prose) + (note ? `   ${note}` : '')
  }).join('')
}

const AUXILIARY: Record<string, string> = {
  headbutt: '头槌', kick: '踢击', bite: '撕咬', peck: '啄击', punch: '拳击',
  tail: '尾巴', 'tail-slap': '甩尾', tentacle: '触手', tentacles: '触手',
  horns: '角', claws: '利爪', hand: '手', hands: '双手', fists: '双拳', fist: '拳头',
}

function attackName(name: string): string {
  if (/^bound /.test(name)) return `${attackName(name.slice(6))}（已束缚）`
  // Bare +N often disappears in the item dictionary's exact lookup. It is
  // part of the engine's displayed weapon stats, not a translation token.
  const plus = /^([+-]\d+) (.+)$/.exec(name)
  if (plus) return `${plus[1]} ${attackName(plus[2])}`
  const translated = AUXILIARY[name] ?? t(name)
  if (translated !== name) return translated
  const aux = name.split(/,? and |, /)
  if (aux.length > 1 && aux.every(part => Object.hasOwn(AUXILIARY, part))) return aux.map(part => AUXILIARY[part]).join('、')
  const item = tItem(name)
  return item === `（${name}）` ? name : item !== name ? item : name.replace(/ \(([^()]+)\)$/, (raw, brand: string) => {
    const zh = combatTerms[brand.toLowerCase()]
    return zh ? `（${zh}）` : raw
  })
}

const hitNotes: Record<string, string> = { 'while incapacitated': '目标无法行动时', 'at present': '当前' }
const pronouns: Record<string, string> = { It: '它', He: '他', She: '她', They: '它们' }

const combatTerms: Record<string, string> = {
  hit: '击打', shoot: '射击', throw: '投掷', touch: '触碰', sting: '蜇刺', engulf: '吞没',
  claw: '抓击', slash: '斩击', trample: '践踏', constrict: '缠绕', trunk: '象鼻攻击',
  gore: '角撞', butt: '头撞', spore: '孢子攻击', snap: '啮咬', slap: '拍击', grab: '抓取',
  splat: '喷溅', maul: '猛击', squeeze: '挤压', tail: '尾击', 'tail slap': '甩尾',
  pounce: '扑击', splash: '溅击', 'snap closed': '猛然夹合',
  brand: '特效', base: '基础', pain: '痛击', flame: '火焰', flaming: '火焰', freezing: '冰冻',
  freeze: '冰冻', fire: '火焰', cold: '寒冷', electricity: '电击', draining: '吸取生命',
  'holy wrath': '神圣愤怒', electrocution: '电击', distortion: '扭曲', concussion: '震荡',
  'foul flame': '污秽烈焰', acid: '酸', corrosion: '腐蚀', steam: '蒸汽', damnation: '炼狱之火',
  miasma: '瘴气', torment: '折磨', drowning: '溺水', blinding: '致盲', 'clouds of all kinds': '各类云雾',
  silver: '银质', zin: '辛', venom: '毒素', poison: '中毒', chaos: '混沌', antimagic: '反魔法',
  valour: '英勇', entangling: '缠绕', curare: '箭毒', 'strong poison': '强效中毒',
  'acid damage': '酸液伤害', 'cold damage': '寒冷伤害', 'fire damage': '火焰伤害', 'electric damage': '电击伤害',
  'blink self': '自身闪现', 'blink together with the defender': '与目标一同闪现', 'cause confusion': '造成混乱',
  'drain life': '吸取生命', 'drain health from the living': '吸取活物生命', 'drain speed': '削弱速度', 'drain magic': '吸取魔力',
  'drain speed and health': '削弱速度并吸取生命', 'remove fire resistance': '消除火焰抗性',
  'and momentary paralysis': '并短暂麻痹', 'and paralysis/slowing': '并麻痹或减速',
  'drive defenders berserk': '使目标狂暴', 'steal items': '偷窃物品', 'begin ongoing constriction': '开始持续缠绕',
  'extra damage to undead/demons': '对亡灵和恶魔造成额外伤害', 'extra pain damage to the living': '对活物造成额外痛击伤害',
  'ensnare with webbing': '用网束缚', "flood the defender's lungs": '使目标肺部进水', 'reduce willpower': '降低意志',
  'increased damage when unseen': '未被看见时伤害提高', 'drowning damage': '溺水伤害',
  'spread contamination & shallow water': '散布魔法污染和浅水', 'cause corrosion': '造成腐蚀', 'knock back the defender': '击退目标',
  'cause weakness': '使目标虚弱', 'embed barbs': '扎入倒刺', 'summon a spider': '召唤蜘蛛',
  'become enraged on drawing blood': '造成流血后激怒自身', 'induce sleep': '使目标入睡',
  'swoops behind the defender beforehand': '攻击前俯冲至目标身后', 'slips behind the defender beforehand': '攻击前绕到目标身后',
  'drag the defender backwards': '将目标向后拖拽', 'extra damage, especially to the good': '额外伤害，对善良生物尤其有效',
  'summon demonic beasts': '召唤恶魔野兽', 'summon more of itself': '召唤同类', 'vent poison clouds': '喷出毒云',
  'deploy bomblets': '布置小炸弹', 'open air damage': '开阔地带伤害', 'drain, daze, or confuse': '吸取、晕眩或混乱',
  'random ugly thing damage': '随机丑怪伤害', 'inflict doom': '施加厄运', 'slowly slimify the target': '逐步将目标变成史莱姆',
  "diminish the target's spells": '削弱目标的法术', 'grow burstshrooms behind the defender': '在目标背后长出爆裂菇',
  'ensnare in a net': '用网束缚', 'poison and slowing': '中毒并减速', 'blinding and confusion': '致盲并混乱',
  'drive defenders into a frenzy': '使目标陷入狂乱', 'blink the defender away': '使目标闪现离开',
  'blink the defender repeatedly': '使目标反复闪现',
}

function translateCombatPhrase(value: string): string {
  const trimmed = value.trimEnd()
  const key = trimmed.toLowerCase()
  const trail = value.slice(trimmed.length)
  if (Object.hasOwn(combatTerms, key)) return combatTerms[key] + trail
  if (trimmed.includes(',')) {
    const parts = trimmed.split(/(\s*,\s*)/)
    let changed = false
    const mapped = parts.map((part, idx) => {
      if (idx % 2) return part
      const sub = translateCombatPhrase(part)
      if (sub !== part) changed = true
      return sub
    })
    if (changed) return mapped.map((p, idx) => (idx % 2 ? '，' : p)).join('') + trail
  }
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/')
    const mapped = parts.map((p) => {
      const k = p.trim().toLowerCase()
      return Object.hasOwn(combatTerms, k) ? combatTerms[k] : p
    })
    if (mapped.some((p, idx) => p !== parts[idx])) return mapped.join('/') + trail
  }
  return value
}

function combatValue(text: string): string {
  return text.split(/(<\/?(?:bg:)?[a-z]+>)/i).map((seg, i) => {
    if (i % 2) return seg
    return seg.replace(/\(base (\d+)\)/g, '（基础 $1）').replace(/\(max (\d+)( each| damage)?\)/g,
      (_, value, unit) => `（${unit === ' each' ? '每次' : ''}最多 ${value}${unit === ' damage' ? ' 点伤害' : ''}）`)
      .replace(/\((\d+-\d+) dam\)/g, '（$1 点伤害）').replace(/\(if damage dealt\)/g, '（造成伤害时）')
      .replace(/per (\d+) attacks/g, '每 $1 次攻击').replace(/\b each\b/g, '（每次）')
      .replace(/[a-z][a-z'&/, -]*/gi, translateCombatPhrase)
  }).join('')
}

function translateAttackCell(cell: string): string | null {
  const plain = stripDcss(cell)
  const row = /^(?:(\d+)x )?([^:]+)(?:: (.*))?$/.exec(plain)
  if (!row) return null
  const type = row[2].toLowerCase()
  const name = combatTerms[type] ?? AUXILIARY[type] ?? t(row[2])
  const weapon = row[3] ? attackName(row[3]) : ''
  const rendered = `${row[1] ? `${row[1]}× ` : ''}${name}${weapon ? `：${weapon}` : ''}`
  if (!cell.includes('<')) return rendered
  const outer = /^((?:<[a-z]+>)+)([^<>]+)((?:<\/[a-z]+>)+)$/i.exec(cell)
  if (outer) return `${outer[1]}${rendered}${outer[3]}`
  const openOnly = /^((?:<[a-z]+>)+)([^<>]+)$/i.exec(cell)
  if (openOnly) return `${openOnly[1]}${rendered}`
  // Inline tags inside the weapon part (e.g. "Hit: <cyan>+2 dagger</cyan>").
  const taggedWeapon = /^((?:<[^>]+>)*(?:\d+x )?)([^:<]+)((?:<\/[^>]+>)*: )(.*)$/.exec(cell)
  if (taggedWeapon) {
    const [, lead, rawType, sep, rawWeapon] = taggedWeapon
    const zhType = combatTerms[rawType.trim().toLowerCase()] ?? AUXILIARY[rawType.trim().toLowerCase()] ?? t(rawType.trim())
    const zhWeapon = rawWeapon.replace(/([^<>]+)/g, (seg) => (/[A-Za-z]/.test(seg) ? attackName(seg) : seg))
    return `${lead.replace(/(\d+)x /, '$1× ')}${zhType}${sep.replace(': ', '：')}${zhWeapon}`
  }
  return rendered
}

export function monsterAttackTable(body: string): string {
  const lines = body.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const plainHeader = stripDcss(lines[i])
    const header = /^(Attacks?)\s{2,}Max Damage(?:(\s{2,})Range)?(?:\s{2,}(Bonus|After Damaging Hits))?\s*$/.exec(plainHeader)
    if (!header) continue
    const zhHeader = '攻击    最大伤害' + (header[2] ? '    射程' : '') + (header[3] ? `    ${header[3] === 'Bonus' ? '附加效果' : '造成伤害后'}` : '')
    const headerOuter = /^((?:<[a-z]+>)+)[^<>]+((?:<\/[a-z]+>)+)\s*$/i.exec(lines[i])
    lines[i] = headerOuter ? `${headerOuter[1]}${zhHeader}${headerOuter[2]}` : zhHeader
    while (i + 1 < lines.length) {
      const cells = lines[i + 1].trimEnd().split(/ {2,}/)
      if (cells.length < 2 || !/^\d/.test(stripDcss(cells[1])) || cells.length > 4) break
      const first = translateAttackCell(cells[0])
      if (!first) break
      lines[++i] = [first, ...cells.slice(1).map(combatValue)].join('    ')
    }
  }
  return lines.join('\n')
}

const statLabels: Record<string, string> = { 'Max HP': '最大生命', Will: '意志', AC: '护甲', EV: '闪避', SH: '格挡',
    rF: '火抗', rC: '寒抗', rPois: '毒抗', rNeg: '负能抗性', rElec: '电抗', Threat: '威胁', Class: '类别', Size: '体型', Int: '智力', Regen: '再生' }
const statValues: Record<string, string> = {
  'V. Small': '极小', 'V. Large': '极大', Nonliv: '非生命', Insect: '昆虫', Plant: '植物', Animal: '动物',
  Demon: '恶魔', Holy: '神圣', Construct: '构装体',
  Tiny: '微小', Small: '小', Medium: '中', Large: '大', Big: '巨大', Huge: '庞大', Giant: '巨型',
  Trivial: '微不足道', Easy: '简单', Low: '低', High: '高', 'Very Low': '极低', 'Very High': '极高',
  Dangerous: '危险', Nasty: '棘手', 'Extremely Dangerous': '极度危险', Lethal: '致命',
  Natural: '自然', Human: '人类', Normal: '普通', Average: '一般',
  Minor: '轻微', Undead: '亡灵', Mindless: '无心智', None: '无', none: '无',
}
const statKey = Object.keys(statLabels).join('|')
const statStart = new RegExp(`^(?:${statKey}):`)
const statField = new RegExp(`\\b(${statKey}):([ \\t]*(?:<[^>]+>[ \\t]*)*)((?:(?!\\b(?:${statKey}):)[^<])+)?`, 'g')

function targetName(name: string): string {
  const ally = /^your (.+)$/.exec(name)
  if (!ally) return name
  const localized = ally[1] === 'inugami' ? '犬灵' : tExact(ally[1])
  return `你的${localized}`
}

export function monsterDetailLine(raw: string): string | null {
  const line = stripDcss(raw).trim()
  if (statStart.test(line)) return raw.replace(statField, (_, label: string, gap: string, field: string | undefined) => {
    const value = field?.trimEnd() ?? ''
    const translated = value ? statValues[value] ?? tExact(value).replace('/turn', '/回合') : ''
    return `${statLabels[label]}：${gap}${translated}${field?.slice(value.length) ?? ''}`
  })
  if (/^(?:攻击 {4}最大伤害|\S.* {4}\d)/.test(line) && /\p{Script=Han}/u.test(line)) return raw
  if (/^\s{2,}your /.test(stripDcss(raw))) return raw.replace(/your ([^<>\n]+?)(?=\s*$|<)/, name => targetName(name))
  const speed = /^Speed: (\d+%)(.*)$/.exec(line)
  if (speed) {
    const labels: Record<string, string> = { attack: '攻击', shoot: '射击', travel: '移动', swim: '游泳', pray: '祈祷', magic: '施法' }
    return `速度：${speed[1]}${speed[2].replace(/\b(attack|shoot|travel|swim|pray|magic): /g, (_, key) => `${labels[key]}：`)
      .replace(/\(normally travels (faster|slower) than you\)/g, (_, pace) => `（通常比你${pace === 'faster' ? '快' : '慢'}）`)
      .replace('(but often pauses)', '（但经常停顿）').replace(/\s*\(([^)]+)\)/g, '（$1）')}`
  }
  const hit = /^You have about (\d+)% to hit with (?:your |the |an? )?(.+?)(?: and (\d+)% to hit with (?:your |the |an? )?(.+?))?((?: \([^()]+\))*)\.$/.exec(line)
  if (hit) {
    const notes = [...hit[5].matchAll(/ \(([^()]+)\)/g)].map(([, note]) => {
      const distance = /^while you are blinded and from distance (\d+)$/.exec(note)
      return `（${distance ? `你失明且相距 ${distance[1]} 格时` : hitNotes[note] ?? note}）`
    }).join('')
    return `你用${attackName(hit[2])}命中目标的概率约为 ${hit[1]}%${hit[3] ? `，用${attackName(hit[4])}命中目标的概率为 ${hit[3]}%` : ''}${notes}。`
  }
  const subject = /^(It|He|She|They) (.+)$/.exec(line)
  if (subject) {
    const who = pronouns[subject[1]]
    const detail = subject[2].replace(/^(?:is|are) /, '')
    if (/^(?:has|have) mastered the following spells, which are affected by silence and antimagic:$/.test(detail))
      return `${who}已掌握以下法术（受沉默与反魔法影响）：`
    const ability = /^possess(?:es)? the following (natural|magical|divine|wand) (abilities|spells)(?:, which are affected by (silence and antimagic|silence|antimagic \(but not silence\)))?:$/.exec(detail)
    if (ability) {
      const kinds: Record<string, string> = { natural: '天生', magical: '魔法', divine: '神圣', wand: '魔杖' }
      const effects: Record<string, string> = { silence: '受沉默影响', 'silence and antimagic': '受沉默与反魔法影响', 'antimagic (but not silence)': '受反魔法影响，但不受沉默影响' }
      return `${who}拥有以下${kinds[ability[1]]}${ability[2] === 'spells' ? '法术' : '能力'}${ability[3] ? `（${effects[ability[3]]}）` : ''}：`
    }
    const accuracy = /^(?:has|have) about (\d+)% to hit you\.$/.exec(detail)
    if (accuracy) return `${who}命中你的概率约为 ${accuracy[1]}%。`
    const notice = /^(?:has|have) a (\d+)% chance to notice you each turn\.$/.exec(detail)
    if (notice) return `${who}每回合有 ${notice[1]}% 的概率注意到你。`
    const curse = /^will inflict a (powerful )?necromantic curse on (?:its|his|her|their) foe when destroyed\.$/.exec(detail)
    if (curse) return `${who}被摧毁时会给敌人施加${curse[1] ? '强力' : ''}死灵诅咒。`
    const acid = /^inflicts? (\d+d\d+) acid damage when struck in melee\.$/.exec(detail)
    if (acid) return `${who}被近战击中时会造成 ${acid[1]} 点酸液伤害。`
    const damage = /^deals (\d+d\d+)( fire)? damage( when destroyed)?\.$/.exec(detail)
    if (damage) return `${who}${damage[3] ? '被摧毁时' : ''}造成 ${damage[1]} 点${damage[2] ? '火焰' : ''}伤害。`
    const target = /^(currently targeted by|currently targeting) (.+)\.$/.exec(detail)
    if (target) return target[1] === 'currently targeted by' ? `${who}正被${targetName(target[2])}锁定。` : `${who}正锁定${targetName(target[2])}。`
    if (detail === 'currently targeted by:') return `${who}正被以下盟友锁定：`
    if (/^currently invisible to you and /.test(detail)) {
      if (detail.includes('was last observed here.')) return `${who}目前对你隐形；你不知道确切位置，这里是最后一次看见${who}的地方。`
      if (detail.includes('you have merely inferred')) return `${who}目前对你隐形；你只能推测${who}的位置，无法得知其生命值和状态。你对${who}的命中率，以及抵御其攻击的防御能力，都会降低。`
    }
    const unusual = /^(?:has|have) an unusual item: (.+)\.$/.exec(detail)
    if (unusual) return `${who}持有特殊物品：${unusual[1].split(/,? and |, /).map(attackName).join('、')}。`
    const resist = /^((?:immune to|very resistant to|resistant to|susceptible to) .+)\.$/.exec(detail)
    if (resist) return `${who}${resist[1].split(/; (?:and )?/).map(clause => {
      const m = /^(immune to|very resistant to|resistant to|susceptible to) (.+)$/.exec(clause)
      const labels: Record<string, string> = { 'immune to': '免疫', 'very resistant to': '高度抵抗', 'resistant to': '抵抗', 'susceptible to': '易受影响：' }
      return m ? labels[m[1]] + m[2].split(/,? and |, /).map(part => combatTerms[part] ?? t(part)).join('、') : clause
    }).join('；')}。`
    const fixed: Record<string, string> = {
      'covered with eyes and tentacles, and it flickers and crackles with electricity.': '它长满了眼睛和触手，周身电光闪烁，噼啪作响。',
      'mature, stronger than a juvenile but weaker than its elders.': '它已成年，比幼兽强壮，但不及年长的同类。',
      'incapable of using stairs.': '无法使用楼梯。', 'can fly.': '能飞行。', 'an unusual item.': '本身是一件特殊物品。',
      'can burrow through diggable terrain.': '能掘穿可挖掘的地形。',
      'can use ranged and thrown weapons in melee range.': '能在近战距离使用远程武器和投掷武器。',
      'cold-blooded and may be slowed by cold attacks.': '是冷血生物，可能被寒冷攻击减速。',
      'insubstantial and immune to ensnarement.': '没有实体，免疫束缚。', 'amorphous and immune to ensnarement.': '没有固定形态，免疫束缚。',
      'vulnerable to silver and hated by Zin.': '惧怕银质攻击，并被辛所憎恶。', 'cannot move.': '无法移动。',
      'can travel through water.': '能在水中移动。', 'can eat doors.': '能吃掉门。',
      'can walk on water.': '能在水面行走。', 'can travel through lava.': '能在熔岩中移动。',
      'can crash through doors.': '能撞破门。', 'can open doors.': '能打开门。',
      'quickly melting away.': '正在迅速融化。', 'quickly crumbling away.': '正在迅速崩解。', 'quickly withering away.': '正在迅速枯萎。',
      'will release varied jellies when damaged or killed, with the number of jellies proportional to the amount of damage.': '受到伤害或被杀死时会释放多种软泥怪，数量与所受伤害成正比。',
      'will release all of its jellies when polymorphed.': '被变形时会释放体内所有软泥怪。',
      'cannot be affected by reciting Zin\'s laws.': '不会受到诵读辛之律法的影响。',
      'too strong to be affected by reciting Zin\'s laws.': '过于强大，不会受到诵读辛之律法的影响。',
      'can be affected by reciting Zin\'s laws.': '会受到诵读辛之律法的影响。',
    }
    if (Object.hasOwn(fixed, detail)) return who + fixed[detail]
  }
  if (/^Despite (?:its|his|her|their) appearance, (?:it|he|she|they) can open doors\.$/.test(line)) return '别看它长成这样，它能打开门。'
  const summoned = /^This monster has been (temporarily summoned to this location|created by magic and is temporary)\. (If angered .+? will immediately vanish, yielding|Killing .+? yields) no experience or items(; (?:it|he|she|they) (?:is|are) incapable of using stairs)?\.$/.exec(line)
  if (summoned) return `这只怪物${summoned[1].startsWith('created') ? '由魔法创造，只会暂时存在' : '被临时召唤到这里'}。${summoned[2].startsWith('If angered') ? '激怒它会使它立刻消失，且不会留下' : '击杀它不会获得'}经验或物品${summoned[3] ? '；它无法使用楼梯' : ''}。`
  if (/^If (?:it|he|she|they) (?:is|are) slain, it may be possible to recover (?:its|his|her|their) hide, which can be used as armour\.$/.test(line)) return '击杀它后可能可以剥取它的皮，用作护甲。'
  if (line === 'You have .') return '当前持有的物品不能用于攻击。'
  const spells = /^To read a description, press the key listed above\. \(AdB\) indicates damage \(the sum of A B-sided dice\), \(x%\) indicates the chance to defeat your Will, and \(y\) indicates the spell range(; shown in red if you are in range)?\.$/.exec(line)
  if (spells) return `按上方对应按键查看法术详情。（AdB）为伤害（A 个 B 面骰的点数之和），（x%）为突破你意志的概率，（y）为法术射程${spells[1] ? '；你在射程内时以红色显示' : ''}。`
  return null
}
