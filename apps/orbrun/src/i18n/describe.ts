// Phase D (light): replace the English prose block of a describe overlay with
// the Chinese description from dat/descript/zh, keyed by the English name that
// the overlay title carries. Computed lines (base armour, enchantability…) are
// kept below the prose and translated by the normal label rules.

import { getLang, setProseLookup } from './index'
import { MANUAL_PROSE } from './manual-zh'
import { EGO_PROSE, egoHeading, translateEgoProse } from './egos'
import { previewDescriptions } from './preview-content'
import { detailVariants } from './detail-variants'
import { godKey } from './gods'
import { abilityProse, abilityProseVariants } from './ability-prose'
import { MONSTER_INTROS, MONSTER_PROSE, MONSTER_STATUS_PROSE, MONSTER_PROSE_PAIRS } from './monster-prose-zh'

type DescDict = Record<string, Record<string, string>> & {
  pairs?: Record<string, string>
  monstatus?: Record<string, string>
}

let dict: DescDict | null = null
let loading: Promise<void> | null = null
let proseMap: Map<string, string> | null = null
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim()

const ORDER = ['items', 'monsters', 'spells', 'gods', 'features', 'unrand', 'ability', 'status', 'species', 'backgrounds', 'skills'] as const
const missingReferences: ReadonlyMap<string, string> = new Map([
  ['Berserk ability', '使施法者陷入狂暴状态。狂暴会暂时提升生命值、行动速度和近战伤害；狂暴结束后，施法者会感到疲惫。'],
])

const ASHENZARI_ABILITIES: Record<string, string> = {
  'Ritual of Binding ability': '束缚仪式',
  'Shatter The Chains ability': '粉碎锁链',
}
const ASHENZARI_ABILITY_PROSE: Record<string, string> = {
  'Binds a chosen equipped item to the wearer in exchange for a sliver of Ashenzari\'s knowledge. Items bound in this way can no longer be enchanted or modified by most means, and cannot be removed without shattering them.':
    '以一丝艾申札利的知识为代价，将选定的已装备物品束缚在穿戴者身上。以此方式束缚的物品不再能通过大多数方式附魔或修改，且只有将其粉碎才能取下。',
  'Destroys a chosen bound item, relieving the wearer of its weight, but lessening their favour in Ashenzari\'s eyes.':
    '摧毁选定的已束缚物品，使穿戴者摆脱其重量，但会降低其在艾申札利眼中的宠爱。',
}

// The exported database contains engine-side Lua. Use neutral Chinese prose
// for the eel's species-dependent anatomy and fall back to rendered server
// prose for templates that do not yet have a client-safe translation.
const eelDescription = '一块奇异的海化石，装饰着鲍鱼壳和珍珠。佩戴后会化出一对扭动的电鳗。攻击敌人时，电鳗有时会释放电弧，击中相连的目标。佩戴者的生命值降至危险水平时，电鳗会放出更强的电击。'
// Some item entries are rendered by engine-side Lua and cannot be imported as
// static prose. Translate the rendered variant, keeping the species conditions.
function renderedItemProse(name: string, paragraph: string): string | null {
  if (/^wellspring talisman(?:\s|$)/.test(name)) {
    if (paragraph === "A small amphora from which pours a seemingly unending quantity of water. Transforms the wearer's flesh into elemental water, allowing them to move flexibly and reach to attack from a great distance, though without the precision needed to stab from range. From time to time, they can even cause the water around them to rise up and drown their enemies.") {
      return '一只仿佛能涌出无尽水流的小型双耳瓶。它将佩戴者的血肉化为元素之水，使其能灵活移动并攻击远处的敌人，但精度不足以从远处发动偷袭。佩戴者有时还能掀起周围的水，淹没敌人。'
    }
    if (paragraph === "The malleability of this water preserves most other aspects of the wearer's physiology such as their blood and bones, and even allows them to retain the benefits of their physical mutations, but cold attacks can freeze it solid and fire may cause it to erupt with steam.") {
      return '这种水的可塑性让佩戴者保有血液、骨骼等大部分生理特征，也能保留身体突变的益处。不过，寒冷攻击能将水冻成固体，火焰则可能使它喷出蒸汽。'
    }
  }
  // The generic scroll entry is keyed as `scroll` in the engine catalogue,
  // while the title is usually `scroll labelled <random words>` or
  // `parchment of <spell>`.  Match the rendered prose as well so the random
  // label remains untouched but the explanation is localized.
  if (/^A disposable arcane formula inscribed on parchment by a professional scribe or sorcerer\. Anyone can evoke the power of the arcane formula by reading it out loud, but the nature of that power is not a priori apparent\.$/.test(paragraph)) {
    return '一张由专业抄写员或巫师在羊皮纸上书写的一次性奥术咒文。任何人都可以大声读出它，以唤起其中的奥术力量，但这股力量的性质并不会预先显现。'
  }
  const smallThrower = 'Unfortunately, it is too long and awkward for you to use.'
  if (name === 'javelin') {
    const warning = '可惜它太长，你用起来很不方便，无法投掷。'
    if (paragraph === smallThrower) return warning
    if (/^A lightweight (?:penetrating )?spear, designed for throwing\. It will pass through the targets it hits, potentially hitting all targets in its path until it reaches maximum range\.(?: Unfortunately, it is too long and awkward for you to use\.)?$/.test(paragraph)) {
      return '一根用于投掷的轻矛。它会穿透命中的目标，最远可贯穿射程内沿途的所有目标。' + (paragraph.endsWith(smallThrower) ? warning : '')
    }
  }
  const largeThrower = 'Only large creatures are capable of throwing it.'
  if (name === 'large rock' && (paragraph === 'A very large and very heavy stone.' || paragraph === `A very large and very heavy stone. ${largeThrower}`)) {
    return '一块又大又重的石头。' + (paragraph.endsWith(largeThrower) ? '只有大型生物才能投掷它。' : '')
  }
  const djinniRestriction = 'It is utterly useless to Djinn.'
  if (name === 'crystal ball of wucad mu') {
    const warning = '它对灯神毫无用处。'
    if (paragraph === djinniRestriction) return warning
    if (/^A sphere of flawless crystal, shaped by countless mantras\. When one focuses upon it, the boundaries between 'self' and 'other' sometimes seem to blur\.(?: It is utterly useless to Djinn\.)?$/.test(paragraph)) {
      return '一颗由无数咒语塑成的无瑕水晶球。凝神注视时，「自我」与「他者」的界限有时会变得模糊。' + (paragraph.endsWith(djinniRestriction) ? warning : '')
    }
  }
  if (name === 'skin of zhor') {
    const skin = /^The (smelly )?skin of some strange animal, native to cold and distant lands\. It radiates the chill of its native habitat\.$/.exec(paragraph)
    if (skin) return `一张${skin[1] ? '散发臭味的' : ''}兽皮，来自寒冷远方的某种奇异动物。它散发着故土的寒意。`
  }
  if (name === 'jade talisman' && paragraph.startsWith('Each time the wearer casts a spell from one of those four schools,')) {
    return '施放这四系中的法术时，相应晶体会充能并迸发伤害性魔力。四种晶体同时充能时，暂时提高抗性和坚韧。'
  }
  if (name === 'mist talisman' && paragraph.startsWith('However, the lack of typical mouth parts')) {
    return '由于缺少正常的口部结构，念咒困难，施法显著变慢。'
  }
  if (name === 'vision talisman' && paragraph.startsWith('This third eye even allows one to see')) {
    return paragraph.includes('already as long as possible')
      ? '第三只眼能扩大视野，但你的视野已经达到上限。'
      : '第三只眼能扩大视野，但你借它看见的生物也会察觉你。'
  }
  if (name === 'dragon-coil talisman' && paragraph.startsWith('An intricate carving, inlaid with dragon tooth and scale.')) {
    return '一件镶有龙牙和龙鳞的精巧雕饰。' + (paragraph.includes('retains their innate colour')
      ? '使佩戴者变成巨龙，保留天生的鳞色并获得毒素抗性，龙息的威力和充能速度大幅提高。'
      : '使佩戴者变成金龙，获得火焰、寒冷和毒素抗性。龙息能同时造成这三种伤害，需要获得经验才能重新充能。')
  }
  if (name === 'riddle talisman' && paragraph.startsWith('An intricate puzzlebox containing an unknowable prize.')) {
    const equipment = paragraph.includes('diminutive size') ? '这种形态本可穿戴斗篷和覆甲，但你的体型太小，无法穿戴。' : '这种形态可以穿戴斗篷和覆甲。'
    return '一只精巧的谜盒，藏着无人知晓的奖赏。使佩戴者变成爱出谜题的斯芬克斯。' + equipment + '近战攻击会掀起强风，身旁空位越多，伤害越高。你更容易施放妖术，并能无视敌人的一部分意志。'
  }
  if (name === 'riddle talisman' && paragraph.startsWith('Alas, their love of riddles')) {
    return '然而，斯芬克斯对谜题的痴迷难以克制。即使是身经百战的冒险者，也会忍不住向新遇到的敌人出谜题，哪怕这样做并不明智。'
  }
  return null
}
const bookDescriptions = new Map([
  ['book of the grave', '一本厚重的死灵法术书。触碰它的人往往会感到莫名不安，仿佛书页之间埋藏着什么不洁之物。'],
  ['book of spontaneous combustion', '一本厚重的巨著。书写用的墨水极易燃烧，连翻开书页都得小心；其中记载的咒语威力不容小觑。'],
  ['book of the wilderness', '这本书记载着从远方蛮荒之地搜集来的知识，可召唤那里的生物为读者效力。'],
])
const bookDetails: Array<[RegExp, string]> = [
  [/smells? faintly of (?:dirt|earth) and decay/i, '它的羊皮纸隐约散发出泥土和腐朽的气味。'],
  [/smell(?:s|ing)? (?:faintly of|of) sulphur|faint smell of sulphur/i, '它干燥的书页散发着淡淡的硫磺味。'],
  [/smells distressingly musty\./i, '它有股难闻的霉味。'],
]

export function loadDescript(): Promise<void> {
  if (dict) return Promise.resolve()
  if (!loading) {
    loading = import('./data/zh-descript.json').then((mod) => {
      const raw = (mod.default ?? mod) as unknown as DescDict
      dict = { ...raw }
      for (const [kind, entries] of Object.entries(previewDescriptions)) {
        dict[kind] = { ...raw[kind], ...Object.fromEntries(Object.entries(entries).map(([name, [, prose]]) => [kind === 'spells' ? `${name} spell` : name, prose])) }
      }
      // Whole-paragraph pairs (species/background blurbs shown verbatim on the
      // new-game screen). Whitespace is normalised on both sides because the
      // wire text is reflowed and the database keeps hard line breaks.
      const map = new Map<string, string>()
      // Status descriptions can carry colour markup (the engine resolves
      // "[[… monstatus]]" references before sending); keys are matched against
      // plain text, so drop tags on the key side only.
      for (const [en, zh] of Object.entries(raw.pairs ?? {})) {
        if (zh.includes('{{')) continue
        map.set(norm(en.replace(/<[^>]*>/g, '')), zh)
      }
      // Hand-written prose for content newer than the 0.34.1 Chinese database.
       for (const [en, zh] of Object.entries(MANUAL_PROSE)) map.set(norm(en), zh)
       for (const [en, zh] of Object.entries(ASHENZARI_ABILITY_PROSE)) map.set(norm(en), zh)
      for (const [en, zh] of Object.entries(EGO_PROSE)) map.set(norm(en), zh)
      for (const [en, zh] of Object.entries(MONSTER_PROSE_PAIRS)) map.set(norm(en), zh)
      proseMap = map
      setProseLookup((text) => map.get(norm(text)) ?? translateEgoProse(text))
    })
  }
  return loading
}

/** Whole-paragraph prose from dat/descript (quotes, species blurbs, …). */
export function lookupProse(text: string): string | null {
  if (!proseMap || !text) return null
  const plain = norm(text.replace(/<[^>]*>/g, ''))
  return plain ? proseMap.get(plain) ?? null : null
}

export function abilityName(text: string): string | null {
  if (getLang() !== 'zh') return null
  return ASHENZARI_ABILITIES[text.trim()] ?? null
}

export function describeAbility(title: string, body: string): string | null {
  if (getLang() !== 'zh') return null
  const rawName = title.trim().replace(/ ability$/i, '')
  const name = rawName.startsWith('Eisegesis: ') ? 'Chaos Eisegesis' : rawName
  if (name === 'Chaos Eisegesis') {
    return body.replace(/Harnesses raw chaos \(and tempts fate\) to cast the following spell without risk\s+of failure:/,
      '借用原始混沌之力施放下列法术，施法不会失败，但会积累魔法污染：')
  }
  if (!dict) return null
  const key = `${name} ability`
  const lookup = findProse(key, ['ability'])
  const supplement = Object.hasOwn(abilityProse, name) ? abilityProse[name] : null
  const cost = /(?:^|\n)[ \t]*(?:<[^>]+>)*This ability costs:/.test(body)
  if (!lookup && !supplement && !abilityName(key) && !cost && !/^Recast /.test(name)) return null
  const start = /(?:\n[ \t]*)*(?=(?:<[^>]+>)*(?:This ability costs:|SPELLSET_PLACEHOLDER))/.exec(body)?.index ?? body.length
  const intro = body.slice(0, start)
  const tail = body.slice(start)
  if (!intro.trim()) return body
  const paragraphs = intro.trim().split(/\n[ \t]*\n/)
  const variants = paragraphs.map(p => {
    const zh = abilityProseVariants.get(plainOf(p))
    if (!zh) return null
    const colour = /^(\s*<([a-z]+)>)[\s\S]*?(<\/\2>\s*)$/i.exec(p)
    return colour ? colour[1] + zh + colour[3] : zh
  })
  if (variants.some(Boolean)) {
    return variants.map((zh, i) => zh ?? lookupProse(paragraphs[i]) ?? paragraphs[i]).join('\n\n') + intro.slice(intro.trimEnd().length) + tail
  }
  const translated = lookupProse(intro) ?? supplement ?? lookup ?? paragraphs.map(p => lookupProse(p) ?? p).join('\n\n')
  return translated + intro.slice(intro.trimEnd().length) + tail
}

/** The localized "Tag: body" description from dat/descript/zh/monstatus.txt. */
export function lookupMonsterStatus(tag: string): string | null {
  const table = dict?.monstatus
  if (!table || !tag) return null
  const key = tag.trim().toLowerCase()
  return MONSTER_STATUS_PROSE[key] ?? table[key] ?? table[tag.trim()] ?? null
}

/** Strip the hotkey, article, enchantment and qualifiers from an overlay title. */
export function describeName(title: string): string {
  let s = title.replace(/<[^>]*>/g, '').trim()
  s = s.replace(/^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/, '')
  s = s.replace(/\{[^}]*\}/g, '')          // artefact property braces
  s = s.replace(/\.\s*$/, '')
  s = s.replace(/\s*\([^)]*\)\s*$/, '')
  s = s.replace(/^(?:a|an|the)\s+/i, '')
  s = s.replace(/^[+-]\d+\s+/, '')
  return s.trim()
}

function findProse(name: string, kinds?: string[], visited = new Set<string>()): string | null {
  if (!dict) return null
  const candidates = [name, name.toLowerCase()]
  // The spell database keys carry a " spell" suffix ("Magic Dart spell").
  if (dict.spells && (!kinds || kinds.includes('spells'))) candidates.push(`${name} spell`, `${name.toLowerCase()} spell`)
  // Typed pages must not resolve a shared name from another catalogue.
  const order = kinds ?? [...ORDER]
  for (const kind of order) {
    const table = dict[kind]
    if (!table) continue
    for (const cand of [...candidates, `the ${name.toLowerCase()}`]) {
      const id = `${kind}:${cand}`
      if (visited.has(id)) continue
      const hit = (kind === 'monsters' ? MONSTER_PROSE[cand] : undefined) ?? table[cand]
      if (!hit) continue
      if (kind === 'items' && cand === 'eel talisman') return eelDescription
      if (hit.includes('{{')) continue
      // The exported description database keeps upstream cross-references.
      // Resolve them in the intended catalogue instead of rendering them as tags.
      const ref = /^<([^<>]+)>$/.exec(hit.trim())?.[1] ?? /^\[\[([^\[\]]+)\]\]$/.exec(hit.trim())?.[1]
      if (!ref) return hit
      visited.add(id)
      const resolved = findProse(ref, ref.endsWith(' ability') ? ['ability'] : ref.endsWith(' spell') ? ['spells'] : [kind], visited) ?? missingReferences.get(ref)
      if (resolved) return resolved
    }
  }
  return null
}

/** Translate a complete server-provided god section by its database key. */
export function translateGodSection(name: string, section: 'description' | 'powers' | 'wrath' | 'extra', text: string): string {
  if (getLang() !== 'zh' || !text) return text
  const god = godKey(name)
  const key = god + (section === 'description' ? '' : ` ${section}`)
  const prose = findProse(key, ['gods'])
  if (section === 'description') {
    if (god === 'Xom') {
      const variant = godSectionVariants[key]?.find(([start]) => plainOf(text).startsWith(start))
      if (variant) return variant[1]
    }
    return prose ?? text
  }
  // The detailed panes can include live rules alongside database prose.
  // Match the database paragraph(s) in place, keeping any additional text.
  const paragraphs = text.split(/(\n[ \t]*\n)/)
  const whole = lookupProse(text)
  if (whole) return whole
  return paragraphs.map((paragraph, i) => {
    if (i % 2) return paragraph
    const plain = plainOf(paragraph)
    const variant = godSectionVariants[key]?.find(([start]) => plain.startsWith(start))
    if (variant) return variant[1] || prose || paragraph
    return lookupProse(paragraph) ?? paragraph
  }).join('')
}

// Pinned engine paragraphs whose wording differs from the bundled prose pairs.
// An empty override reuses the catalogue translation for punctuation-only changes.
const godSectionVariants: Record<string, [string, string][]> = {
  'Xom': [['Xom is a wild and unpredictable god of chaos, who seeks not worshippers but playthings with which to toy. Many choose to follow Xom in the hope of receiving fabulous rewards and mighty powers, but Xom is nothing if not capricious -', '佐姆是狂放不羁、难以捉摸的混沌之神。祂找的不是信徒，而是能拿来取乐的玩物。许多人追随祂，指望得到丰厚的赏赐与强大的力量。可佐姆最是反复无常：才把信徒救出险境，转眼就可能把他们推回去。']],
  'Xom wrath': [["Unfaithful ex-followers will find themselves suffering through Xom's bad moods", '背弃佐姆的人只要还没被祂忘掉，就得忍受祂的坏脾气。可佐姆依旧反复无常：背信者也会得赏，正如忠心的信徒也会挨罚。']],
  'Vehumet powers': [['Worshippers of Vehumet will quickly be able', '']],
  'Ashenzari wrath': [['Those who abandon Ashenzari will immediately', '']],
  'Beogh wrath': [['Blasphemers against the word of Beogh', '']],
  'Sif Muna wrath': [["Those in Sif Muna's ill graces", '']],
  'Trog wrath': [["Trog's wrath is incandescent.", '']],
  'Ashenzari powers': [['Ashenzari exhorts followers to chain themselves', '艾申扎利劝信徒像自己一样戴上枷锁，定期以洞见和知识回报分担神圣诅咒的人。将装备通过仪式绑定在身上可提升特定技能，但这些装备无法正常附魔，只能摧毁后才能卸下。绑定的装备越多，艾申扎利就会揭示越多周围地牢的信息，最终让信徒看见隐形事物、保持头脑清醒，并抵御地牢中的邪恶力量。']],
  'Fedhas powers': [['Plants and fungi will not attack', '植物与真菌不会主动攻击费德哈的信徒。信徒可以缓慢穿过它们，也能让投射物和法术穿过而不伤害它们。费德哈能暂时培育多种植物盟友，其强度和持续时间随祈祷技能提高。信徒可以培育荆棘丛和喷射菌，后者会发射伤害并迷惑活物的爆炸孢子。虔诚的信徒可以让坚实地形长满友方植物，还能召唤强大的喷酸植物。']],
  'Gozag powers': [['For Gozag, both flesh and spirit', '哥萨戈认为血肉和灵魂都不及财富，因此怪物死后会化为金币，附近的怪物可能因此分心。信徒可以购买短效祝福，也可以出资邀请商人到地牢开店。富有的信徒还能贿赂某个地牢分支的居民，让他们不再攻击自己，甚至倒戈相助。']],
  'the Shining One powers': [['Followers of the Shining One are surrounded', '光辉者的信徒身披光环，能看清敌人。击杀邪恶生物会获得力量，虔诚越高，生命力就越能得到保护。信徒能以神圣护盾防御、释放净化烈焰重创亵渎生物，并召唤强大的神圣盟友。虔诚的信徒可以请求祝福一件武器。光辉者还会不时强化和保护信徒的盟友，偶尔亲自出手挽救信徒的性命。']],
  'Gozag wrath': [['The first of Gozag\'s punishments is commercial:', '哥萨戈先从生意上惩罚背叛者：所有通过神力开设的商店永久关门，并扣除前信徒一半的金币作为解约费。神怒未消时，背叛者有时会被金币的光芒迷惑，遭遇的敌人也可能获赠祝福来对付他们。']],
  'Xom powers': [
    ['To worship Xom is to live riskily.', '信仰佐姆意味着与危险为伴。心情好时，佐姆会赐下礼物；有时也会为了找乐子把信徒置于险境。能让佐姆觉得有趣当然更好，否则祂总能找到新的玩物。'],
    ["Mortals who attract Xom's interest", '引起佐姆兴趣的信徒会获得强大的混沌祝福，以独特方式提升战斗能力，好让佐姆看得尽兴。但受宠也有代价：祂既可能送来好处，也可能为找乐子把原本安全的地方变成险境。活下来当然好，活不下来，祂总能找到新的玩物。\n\n新版机制：神名前的星标反映当前局势的紧张程度，星标越多，佐姆越可能出手，但不保证是好事。佐姆不再因无聊而发作；多数有长远影响的干预会随探索触发。混沌祝福会随经验积累定期轮换。\n\n横扫：近战可同时打到多个目标，并附带额外武器特效。混沌释经：可施放随机赐予的法术，不会施法失败，但会积累魔法污染。守卫：忠心的守卫倒下后可以复活。踏法：冲锋时会留下活体法术。\n\n傀儡剧团：击杀的敌人可化作助战傀儡。战斗多面体：近战为它充能，充满后施法可释放能量。百变血肉：受重伤时迸出一团会变形的血肉。伪装：化作不起眼的物件，趁敌人没察觉时偷袭。'],
  ],
}

// Which describe page type reads which database table first. Without this,
// "Foxfire" (a spell and a monster) resolves against monsters and the spell
// page shows the monster's prose.
const TYPE_KINDS: Record<string, string[]> = {
  'describe-spell': ['spells'],
  'describe-monster': ['monsters'],
  'describe-item': ['items', 'unrand'],
  'describe-god': ['gods'],
  'describe-feature': ['features'],
  'describe-skill': ['skills'],
}

/** Plain paragraph text, ignoring markup and the spellset slot marker. */
function plainOf(para: string): string {
  return norm(para.replace(/<[^>]*>/g, '').replace(/SPELLSET_PLACEHOLDER/g, ''))
}

// Remove terminal line breaks within Chinese sentences, not paragraph breaks,
// lists or live rows. The same body can be wrapped differently by WebTiles.
function flowDetail(text: string): string {
  return text.replace(/(?<=[\p{Script=Han}，、；。！？）])\n(?![火冰气土]（[东西南北]）：)(?=\p{Script=Han})/gu, '')
}

function spellPassage(source: string, fallback: string | null): string | null {
  const plain = plainOf(source)
  const variant = detailVariants.get(plain)
  if (variant) return variant
  const pair = lookupProse(plain)
  // Prefer the typed spell entry, whose paragraph breaks are still intact.
  return pair ? fallback ?? pair : null
}

export function zhDescribe(title: string, body: string, type?: string): string | null {
  if (getLang() !== 'zh' || !dict || !body) return null
  const paras = body.split(/\n[ \t]*\n/)
  const idx = paras.findIndex((p) => p.replace(/<[^>]*>/g, '').trim() !== '')
  if (idx < 0) return null
  const out = paras.slice()
  let changed = false
  const kinds = TYPE_KINDS[type ?? '']
  const name = describeName(title)
  let matchedItem = false
  if (type === 'describe-item') {
    // Match the entire database entry first, so a multi-paragraph translation
    // replaces exactly the paragraphs that it describes.
    for (let end = Math.min(paras.length, idx + 8); end >= idx + 2; end--) {
      const source = paras.slice(idx, end).join('\n\n')
      if (/SPELLSET_PLACEHOLDER|(?:^|\n)\s*(?:<[^>]+>)*_{5,}/.test(source)) continue
      const translated = detailVariants.get(plainOf(source)) ?? lookupProse(source)
      if (translated) {
        out.splice(idx, end - idx, flowDetail(translated))
        matchedItem = changed = true
        break
      }
    }
  }
  const ability = abilityName(name)
  if (ability) {
    const translated = lookupProse(plainOf(paras[idx]))
    if (translated) return [...paras.slice(0, idx), translated, ...paras.slice(idx + 1)].join('\n\n')
  }
  if (type === 'describe-monster') {
    // Match whole catalogue entries before individual paragraphs. The engine
    // may use an epithet as the title, or append another paragraph of live data.
    for (let end = Math.min(paras.length, idx + 8); end > idx; end--) {
      const head = paras.slice(idx, end).join('\n\n')
      if (head.includes('SPELLSET_PLACEHOLDER')) continue
      const entry = lookupProse(head)
      if (entry) {
        // Catalogue prose can carry hard wraps inherited from the terminal.
        const prose = entry.replace(/(?<=\p{Script=Han})\n(?=\p{Script=Han})/gu, '')
        return [...paras.slice(0, idx), prose, ...paras.slice(end)].join('\n\n')
      }
    }
    const intro = MONSTER_INTROS.find(([start]) => plainOf(paras[idx]).startsWith(start))
    if (intro) {
      const runtime = paras.findIndex((part, i) => i > idx && (part.includes('Max HP:') || part.includes('SPELLSET_PLACEHOLDER')))
      const end = Math.min(idx + intro[1], runtime < 0 ? paras.length : runtime)
      return [...paras.slice(0, idx), intro[2], ...paras.slice(end)].join('\n\n')
    }
  }
  let prose = !matchedItem && title ? findProse(name, kinds) : null
  if (type === 'describe-item' && !matchedItem) {
    // Runtime properties and separators can follow the opening directly.
    // A catalogue match by item name must not replace those live lines.
    const runtimeLine = /^(?:_{5,}|It is an ancient artefact\.|(?:[^:\n]{1,40}:\s+)?It affects your |Stash search prefixes: |Menu\/colouring prefixes: )/
    const openingLines = paras[idx].split('\n')
    const runtimeAt = openingLines.findIndex(line => {
      const plain = plainOf(line)
      const label = /^([^:]+):\s/.exec(plain)?.[1]
      return runtimeLine.test(plain) || (label !== undefined && egoHeading(label) !== undefined)
    })
    const opening = runtimeAt < 0 ? paras[idx] : openingLines.slice(0, runtimeAt).join('\n')
    const next = paras[idx + 1] ?? ''
    const hasProseTail = /^[A-Za-z(]/.test(plainOf(next)) && !/^(?:[\w /-]+:|You |If you |It (?:can|cannot) be )/.test(plainOf(next))
    prose = !opening ? null : detailVariants.get(plainOf(opening)) ?? renderedItemProse(name.toLowerCase(), plainOf(opening)) ?? lookupProse(opening) ?? (hasProseTail ? prose?.split(/\n[ \t]*\n/)[0] : prose) ?? null
    if (prose) prose = flowDetail(prose)
    if (prose && runtimeAt > 0) prose += '\n' + openingLines.slice(runtimeAt).join('\n')
  }
  if (type === 'describe-monster' && /(?:^|\n)\s*(?:<[^>]+>)*\s*(?:Max HP:|Attack\s+Max Damage|SPELLSET_PLACEHOLDER|You have about)/.test(paras[idx])) prose = null
  const book = type === 'describe-item' && bookDescriptions.get(name.toLowerCase())
  if (book) prose = book + (bookDetails.find(([pattern]) => pattern.test(plainOf(paras[idx])))?.[1] ?? '')
  // Pages without a usable title (describe-god carries the name only in the
  // body) still match by their opening paragraph, which is the database text.
  if (!prose && (!type || type === 'describe-god') && proseMap) {
    prose = proseMap.get(plainOf(paras[idx])) ?? null
  }
  if (type === 'describe-spell') {
      // Both spell panels append runtime text after the entire database
      // entry. The monster panel has no Level/School heading.
      const stats = /\n+(?=[ \t]*(?:Level: \d+[ \t]+Schools?:|Range\s*:|Defences\s*:|Resists\s*:|[^\n]+ creates living [^\n]+ spells\.|If you are struck by this,|You currently have no enchantments that could be removed by this\.|<magenta>(?:This spell cannot be performed|When cast) via Aphotic Marionette|[^\n]+ can sustain at most [^\n]+ summoned by this spell\.|Chance to defeat your Will:|You cannot be affected by this spell right now\.|_{5,}\s*(?:\n|$)))/.exec(body)
    const source = stats ? body.slice(0, stats.index) : body
    const tail = stats ? body.slice(stats.index + stats[0].length) : ''
    const parts = source.split(/\n[ \t]*\n/)
    // Match longest first: an opening paragraph may itself be a catalogue hit.
    // Keep unknown notes after a known passage, even on pages without stats.
    for (let end = Math.min(parts.length, idx + 8); end > idx; end--) {
      const passage = parts.slice(idx, end).join('\n\n')
      if (passage.includes('SPELLSET_PLACEHOLDER')) continue
      const entry = spellPassage(passage, prose)
      if (entry) return [flowDetail(entry), ...parts.slice(end), localizeSpellQuotes(tail)].filter(Boolean).join('\n\n')
    }
    if (stats && prose && source.trim()) return flowDetail(prose) + '\n\n' + localizeSpellQuotes(tail)
  }
  if (prose) {
    // Keep the spellset slot marker (it is replaced by the real list later).
    const slot = /(?:<[^>]*>)?SPELLSET_PLACEHOLDER/.exec(paras[idx])?.[0] ?? ''
    out[idx] = prose + slot
    changed = true
  }
  // Every other paragraph that is a database quote (the Quote: section of a
  // monster/item page) also gets its localized twin.
  if (proseMap) {
    for (let i = 0; i < out.length; i++) {
      if (i === idx && (prose || matchedItem)) continue
      const rule = type === 'describe-item' ? /\n(?=(?:<[^>]+>)*_{5,})/.exec(out[i]) : null
      const plain = plainOf(rule ? out[i].slice(0, rule.index) : out[i])
      const scent = book && bookDetails.find(([pattern]) => pattern.test(plain))
      if (scent) {
        out[i] = scent[1] + (/(?:<[^>]*>)?SPELLSET_PLACEHOLDER/.exec(out[i])?.[0] ?? '')
        changed = true
        continue
      }
      if (plain.length < 20) continue
      const pair = proseMap.get(plain) ?? (type === 'describe-item' ? renderedItemProse(name.toLowerCase(), plain) : null)
      if (pair) {
        const slot = /(?:<[^>]*>)?SPELLSET_PLACEHOLDER/.exec(out[i])?.[0] ?? ''
        out[i] = pair + (rule ? out[i].slice(rule.index) : slot)
        changed = true
      }
    }
  }
  return changed ? out.join('\n\n') : null
}

function localizeSpellQuotes(tail: string): string {
  return tail.replace(/(\n_{5,}\s*)(?:(<([a-z]+)>)([\s\S]*?)(<\/\3>|(?=<[a-z]+>)|\s*$)|([^<\n][\s\S]*?)(?=\n[ \t]*\n|\s*$))/i,
    (all, rule, open, _tag, taggedQuote, close, plainQuote) => {
      const quote = taggedQuote ?? plainQuote
      const translated = lookupProse(quote)
      if (!translated) return all
      return open ? rule + open + translated + close : rule + translated
    })
}
