// Display-only localization layer.
//
// Contract (do not break it):
//   * Nothing the game parses may pass through here. Views keep raw English in
//     their models; only what is about to be written to the DOM is translated.
//   * A lookup that is not confident returns the input unchanged — half a
//     translated sentence is worse than an English one. Templates whose
//     captures stay English are rejected as a whole, and compound lines are
//     translated only when every sentence matches.
//   * Switching back to English reloads the views from the original data.

import { compileDict, fill, lookup, type Matcher } from './translate'
import { translateItem, translateScroll } from './items'
import { matchTitle } from './titles'
import { branchPlaceZh } from './branches'
import { UI_ZH } from './ui-zh'
import { SUPP_ZH } from './supp-zh'
import { ABILITY_NAMES, ITEM_NAMES, MONSTER_NAMES, featureName } from './names-zh'
import { MANUAL_NAMES } from './manual-zh'
import { previewNames } from './preview-content'
import { ACTION_NAMES } from './action-names'
import { noteMiss } from './miss-log'
import { knownMonsterTitle } from './monster-detail'
import { divineEffectMessage } from './gods'
import { xomText } from './xom'

export type Lang = 'zh' | 'en'

export const LANG_CHANGED_EVENT = 'polished-crawl:lang-changed'
const LANG_KEY = 'polished-crawl:language'

export const IS_TEST =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'test'

let lang: Lang = (() => {
  if (IS_TEST) return 'en'
  // Escape hatch for debugging: ?no-i18n=1 renders the app exactly as English.
  try {
    if (new URLSearchParams(window.location.search).has('no-i18n')) return 'en'
  } catch { /* no window */ }
  try { if (localStorage.getItem(LANG_KEY) === 'en') return 'en' } catch { /* storage unavailable */ }
  return 'zh'
})()
let matcher: Matcher | null = null
let loading: Promise<void> | null = null
let monsterLog: { quotes: Record<string, string>; actorEffects: Record<string, string>; effects: Record<string, string> } | undefined
let translationRevision = 0
const cache = new Map<string, string | null>()
const CACHE_MAX = 4000

export function getLang(): Lang {
  return lang
}

export function isZh(): boolean {
  return lang === 'zh'
}

/** Changes whenever language- or dictionary-dependent translations may change. */
export function getTranslationRevision(): number {
  return translationRevision
}

/** Load the dictionary (only when Chinese is on). Safe to call repeatedly. */
export function loadDict(): Promise<void> {
  if (matcher) return Promise.resolve()
  if (!loading) {
    loading = Promise.all([
      import('./data/zh.json'),
      import('./data/monster-log-zh.json').catch(() => undefined),
    ]).then(([mod, log]) => {
      monsterLog = log?.default
      const raw = (mod.default ?? mod) as { entries: Record<string, string> }
      // Supplements fill the gaps the engine dictionary leaves (menu category
      // words, prompt questions, common item nouns). The engine's own
      // translation always wins.
      const merged = new Map(Object.entries(SUPP_ZH))
      // Curated names the engine dictionary lacks (monster types, item bases,
      // abilities); the engine entry still wins where both exist.
      for (const table of [MONSTER_NAMES, ITEM_NAMES, ABILITY_NAMES, MANUAL_NAMES, previewNames, ACTION_NAMES]) {
        for (const [k, v] of Object.entries(table)) if (!merged.has(k)) merged.set(k, v)
      }
      const COUNT = /%[-+ 0#]*\d*(?:\.\d+)?[sdxc]/g
      for (const [k, v] of Object.entries(raw.entries)) {
        // Engine templates with three or more slots are built for the engine's
        // own argument order (actor, verb, target). Filling them from a client
        // that only sees the final sentence produces "The牦牛了gores you" —
        // unusable. Only our hand-written supplements may use three slots.
        const slots = (k.match(COUNT) ?? []).length
        if (slots > 2) continue
        merged.set(k, v)
      }
        // Gameplay wording overrides for entries whose generated catalogue uses
        // an unsuitable literal rendering in the message log.
        merged.set('You already know that spell!', '你已经掌握那个法术了！')
        merged.set('Ashenzari invites you to chain yourself with knowledge of %s.', '艾申札利邀请你以%s的知识束缚自己。')
      matcher = compileDict(merged)
      cache.clear()
      translationRevision++
    }).catch(error => {
      loading = null
      throw error
    })
  }
  return loading
}

export async function initI18n(): Promise<void> {
  if (lang === 'zh') {
    try {
      await loadDict()
    } catch (error) {
      // A stale bundle or missing dictionary must not prevent offline play.
      console.warn('Could not load Chinese localization; using English.', error)
      lang = 'en'
      translationRevision++
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    document.documentElement.translate = false
  }
}

export async function setLang(next: Lang): Promise<void> {
  if (next === lang && (next !== 'zh' || matcher)) return
  if (next === 'zh') {
    await loadDict()
  }
  lang = next
  translationRevision++
  try { localStorage.setItem(LANG_KEY, next) } catch { /* storage unavailable */ }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en'
    document.documentElement.translate = false
  }
  // Cached lookups may predate the describe table; drop them after loading.
  cache.clear()
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LANG_CHANGED_EVENT))
}

/** Translate a captured %s: names inside sentences ("You see a +0 sling."). */
const PRONOUNS: Record<string, string> = {
  you: '你', your: '你的', yours: '你的', yourself: '你自己',
  me: '我', my: '我的', 'the player': '玩家',
}

const STATUS_WORDS: Record<string, string> = {
  'asleep': '沉睡', 'heavily wounded': '重伤', 'lightly wounded': '轻伤',
  'moderately wounded': '中伤', 'severely wounded': '严重受伤', 'almost dead': '濒死',
  'constricting you': '正在缠绕你', 'slow': '迟缓', 'very slow': '极慢',
  'fast': '很快', 'strong': '强壮', 'wandering': '游荡中',
  "hasn't noticed you": '尚未发现你',
  'quivering stones': '备有石头', 'fleeing': '逃跑中', 'confused': '混乱',
  'invulnerable': '无敌', 'invisible': '隐形', 'berserk': '狂暴',
  'ally target': '盟友目标', 'summoned': '召唤物', 'friendly': '友好',
  'will become unable to see you': '将无法看见你', 'catching its breath': '正在喘息',
  'magical condensation': '魔法凝结', 'black smoke': '黑烟', 'umbra': '幽影',
  'dormant': '休眠', 'almost destroyed': '几近损毁', 'heavily damaged': '严重受损',
  'moderately damaged': '中度受损', 'lightly damaged': '轻度受损',
  'drained': '活力流失', 'heavily drained': '活力严重流失', 'silenced': '沉默',
  'salt': '盐', 'water': '水中', 'lava': '岩浆中',
}

export function translateStatusWord(word: string): string {
  const w = word.trim()
  const direct = STATUS_WORDS[w.toLowerCase()]
  if (direct) return direct
  const hit = /^(\d+)% to hit$/.exec(w)
  if (hit) return `命中率 ${hit[1]}%`
  const affect = /^chance to affect:\s*(\d+)%$/i.exec(w)
  if (affect) return `影响几率 ${affect[1]}%`
  const pacify = /^chance to pacify:\s*(\d+)%$/i.exec(w)
  if (pacify) return `安抚几率 ${pacify[1]}%`
  const space = /^empty space bonus: (\d+\/\d+)$/.exec(w)
  if (space) return `空地加成：${space[1]}`
  const constricted = /^constricted by (.+)$/.exec(w)
  if (constricted) return `被${translateCapture(constricted[1])}缠住`
  return w
}

function translateCapture(raw: string): string {
  if (!matcher) return raw
  const trimmed = raw.trim()
  if (!trimmed || !/[A-Za-z]/.test(trimmed)) return raw
  const unique = knownMonsterTitle(trimmed)
  if (unique) return unique
  const pronoun = PRONOUNS[trimmed.toLowerCase()]
  if (pronoun) return pronoun
  const playerGhost = /^(.+?)['’]s ghost$/.exec(trimmed)
  if (playerGhost) return `${playerGhost[1]}的幽魂`
  // "a kobold, wielding a whip and quivering stones": quivered ammo, not a
  // sling. Translate whatever ammo noun follows "quivering".
  const andQuivering = /^(.*?)\s+and\s+quivering\s+(.+)$/i.exec(trimmed)
  if (andQuivering) {
    return `${translateCapture(andQuivering[1])}，并备有${translateCapture(andQuivering[2])}`
  }
  // "your ice beast" → 你的冰兽
  const poss = /^your\s+(.+)$/i.exec(trimmed)
  if (poss) {
    const inner = translateCapture(poss[1])
    if (inner !== poss[1]) return `你的${inner}`
  }
  // "a gnoll, wielding a +0 spear": translate the parts around the comma.
  if (trimmed.includes(', ')) {
    const pieces = trimmed.split(/,\s+/)
    return pieces.map((p) => translateCapture(p)).join('，')
  }
  const status = trimmed.toLowerCase()
  if (STATUS_WORDS[status]) return STATUS_WORDS[status]
  // "wielding a +0 dagger" with no actor in front (aim rows).
  const leadVerb = /^(wielding|wearing|carrying|quivering)\s+(.+)$/i.exec(trimmed)
  if (leadVerb) {
    const map: Record<string, string> = {
      wielding: '手持', wearing: '身穿', carrying: '携带', quivering: '备有',
    }
    const next = /^(.+?) and (.+)$/.exec(leadVerb[2])
    if (next && /^(?:wielding|wearing|carrying|quivering)\b/.test(next[2])) {
      return `${map[leadVerb[1].toLowerCase()]}${translateCapture(next[1])}，${translateCapture(next[2])}`
    }
    return `${map[leadVerb[1].toLowerCase()]}${translateCapture(leadVerb[2])}`
  }
  // "wielding a +0 dagger"
  const verb = /^(.*?)\s+(wielding|wearing|carrying|quivering)\s+(.+)$/i.exec(trimmed)
  if (verb) {
    const who = translateCapture(verb[1])
    const what = translateCapture(verb[3])
    const map: Record<string, string> = {
      wielding: '手持', wearing: '身穿', carrying: '携带', quivering: '备有',
    }
    return `${who}${map[verb[2].toLowerCase()]}${what}`
  }
  // "a goblin, X and Y" where Y starts with another verb.
  const andVerb = /^(.*?)\s+and\s+((?:wielding|wearing|carrying|quivering)\b.*)$/i.exec(trimmed)
  if (andVerb) {
    return `${translateCapture(andVerb[1])}，${translateCapture(andVerb[2])}`
  }
  // "armour, conjurations and earth magic" — a list of known skill nouns.
  if (/,\s*|\s+and\s+/.test(trimmed)) {
    const pieces = trimmed.split(/,\s*|\s+and\s+/).filter(Boolean)
    const zh = pieces.map((p) => translateCapture(p))
    if (zh.length > 1 && zh.every((z, i) => z !== pieces[i])) {
      return `${zh.slice(0, -1).join('、')}与${zh[zh.length - 1]}`
    }
  }
  const noArticle = trimmed.replace(/^(?:a|an|the|some)\s+/i, '')
  const slimeSize = /^(large|very large|enormous|titanic) slime creature$/i.exec(noArticle)
  if (slimeSize) return `${({ large: '大型', 'very large': '超大型', enormous: '庞大', titanic: '泰坦巨型' } as Record<string, string>)[slimeSize[1].toLowerCase()]}史莱姆生物`
  const pairOfWeapons = /^two ([+-]\d+ .+?)s$/.exec(noArticle)
  if (pairOfWeapons) {
    const name = translateItem(matcher, pairOfWeapons[1]) ?? translateItem(matcher, `${pairOfWeapons[1]}e`)
    if (name) return `两把${name}`
  }
  const hydra = /^(one|two|three|four|five|six|seven|eight|nine|ten|\d+)-headed hydra$/i.exec(noArticle)
  if (hydra) return `${floorNumbers.get(hydra[1].toLowerCase()) ?? hydra[1]} 头多头蛇`
  const spectral = /^spectral (.+)$/i.exec(noArticle)
  if (spectral) {
    const name = translateCapture(spectral[1])
    if (name !== spectral[1]) return `幽灵${name}`
  }
  const dancing = /^dancing (\+\d+ .+)$/i.exec(noArticle)
  if (dancing) {
    const weapon = translateItem(matcher, dancing[1])
    if (weapon && weapon !== dancing[1]) return `舞动的${weapon}`
  }
  const derivative = /^(.+?) (simulacrum|corpse|zombie|skeleton|spectre)$/i.exec(noArticle)
  if (derivative) {
    const base = translateCapture(derivative[1])
    if (base !== derivative[1]) {
      const form = derivative[2].toLowerCase()
      if (form === 'simulacrum') return `${base}的冰雕复制体`
      if (form === 'corpse') return `${base}的尸体`
      if (form === 'zombie') return `${base}僵尸`
      if (form === 'skeleton') return `${base}骷髅`
      return `${base}的幽魂`
    }
  }
  // Dungeon features ("a stone staircase leading down") have their own grammar.
  const feat = featureName(trimmed)
  if (feat && feat !== trimmed) return feat
  const cap = noArticle.charAt(0).toUpperCase() + noArticle.slice(1)
  const title = noArticle.replace(/\b[a-z]/g, (c) => c.toUpperCase())
  const lower = noArticle.toLowerCase()
  const noun = lookup(matcher, noArticle, {}) ?? lookup(matcher, cap, {})
    ?? lookup(matcher, title, {}) ?? lookup(matcher, lower, {})
  if (noun && noun.out !== noArticle) return noun.out
  const item = translateItem(matcher, noArticle) ?? translateItem(matcher, cap)
    ?? translateItem(matcher, lower)
  if (item && item !== noArticle) return item
  return raw
}

const VERB_ZH: Record<string, string> = {
  bites: '咬了', bite: '咬了', claws: '抓伤了', claw: '抓伤了',
  stings: '蜇了', sting: '蜇了', gores: '用角顶了', gore: '用角顶了',
  kicks: '踢了', kick: '踢了', headbutts: '用头撞了', headbutt: '用头撞了',
  tramples: '踩踏了', trample: '踩踏了', 'trunk-slap': '用鼻子抽打了', 'trunk-slaps': '用鼻子抽打了',
  drains: '吸取了', drain: '吸取了', constricts: '缠绕着', constrict: '缠绕着',
  grabs: '抓住了', grab: '抓住了', hits: '击中了', hit: '击中了',
  misses: '没有击中', miss: '没有击中', pecks: '啄了', peck: '啄了',
  engulfs: '吞没了', engulf: '吞没了',
  slashes: '砍了', slash: '砍了', stabs: '刺了', stab: '刺了',
  cuts: '割了', cut: '割了', chops: '劈了', chop: '劈了',
  crushes: '压碎了', crush: '压碎了', bludgeons: '重击了', bludgeon: '重击了',
  pierces: '刺穿了', pierce: '刺穿了', impales: '贯穿了', impale: '贯穿了',
  mauls: '撕咬了', maul: '撕咬了', rends: '撕扯了', rend: '撕扯了',
  tears: '撕开了', tear: '撕开了', rips: '撕裂了', rip: '撕裂了',
  smashes: '砸碎了', smash: '砸碎了', strikes: '打击了', strike: '打击了',
  punches: '揍了', punch: '揍了', zaps: '电击了', zap: '电击了',
  squeezes: '挤压了', squeeze: '挤压了', buffets: '拍打了', buffet: '拍打了',
  whips: '鞭打了', whip: '鞭打了', lashes: '抽打了', lash: '抽打了',
  butts: '顶了', butt: '顶了', gnaws: '啃咬了', gnaw: '啃咬了',
  nibbles: '轻咬了', nibble: '轻咬了', blasts: '轰击了', blast: '轰击了',
  puncture: '刺穿了', punctures: '刺穿了', bash: '猛击了', bashes: '猛击了',
  'clumsily bash': '笨拙地撞击了', 'clumsily bashes': '笨拙地撞击了',
  'tail-slap': '用尾巴拍击了', 'tail-slaps': '用尾巴拍击了',
  burn: '灼烧了', burns: '灼烧了', shock: '电击了', shocks: '电击了', melt: '熔化了', melts: '熔化了',
  poison: '使中毒了', poisons: '使中毒了', freeze: '冻伤了', freezes: '冻伤了',
  'tentacle-slap': '用触手拍击了', 'tentacle-slaps': '用触手拍击了',
  touches: '触碰了', touch: '触碰了',
  carve: '砍进了', carves: '砍进了', dice: '切碎了', dices: '切碎了',
  slice: '切割了', slices: '切割了', fracture: '击裂了', fractures: '击裂了',
  shave: '削伤了', shaves: '削伤了', thump: '捶了', thumps: '捶了',
  sock: '猛揍了', socks: '猛揍了', shatter: '击碎了', shatters: '击碎了',
  splatter: '打得飞溅', splatters: '打得飞溅', flog: '鞭打了', flogs: '鞭打了',
  flagellate: '鞭笞了', flagellates: '鞭笞了', thrash: '痛打了', thrashes: '痛打了',
  scratch: '抓伤了', scratches: '抓伤了', mangle: '撕烂了', mangles: '撕烂了',
  eviscerate: '剖开了', eviscerates: '剖开了', batter: '猛击了', batters: '猛击了',
  pummel: '连击了', pummels: '连击了', squash: '压扁了', squashes: '压扁了',
  beat: '殴打了', beats: '殴打了',
}

const explorationCopy = new Map([
  ['Your hoarfrost cannon melts away.', '你的霜冻炮融化了。'],
  ['...but it dissipates before reaching you.', '……但它还没到你身边就消散了。'],
  ['A web moves frantically as something is caught in it!', '有什么东西被蛛网缠住了，蛛网剧烈晃动！'],
  ['All waypoints deleted. Have a nice day!', '所有航点已删除。祝你愉快！'],
  ['Heavy smoke blows from the lock!', '浓烟从锁孔里喷了出来！'],
  ["In a burst of heat and light, you rocket briefly upward... but you can't rise from here.", '热浪和强光骤然迸发，你猛地向上冲了一小段……但这里无法上升。'],
  ['Mutagenic energy floods into you!', '致变能量涌入了你的身体！'],
  ['Something launches a net on you.', '有什么东西朝你射出了一张网。'],
  ['Thank you for visiting Hell. Please come again soon.', '感谢你光临地狱。欢迎下次再来。'],
  ['The gate opens wide!', '大门敞开了！'],
  ['The grapnel guides your strike.', '抓钩引导了你的攻击。'],
  ['The power of Zot is invoked against you!', '佐特之力被引来对付你！'],
  ['The strain on the space-time continuum destroys the shaft!', '时空的扭曲摧毁了竖井！'],
  ['With a burst of heat and light, you rocket upward!', '热浪和强光骤然迸发，你猛地冲上去了！'],
  ['With a soft hiss the gate opens wide!', '随着轻轻的嘶嘶声，大门敞开了！'],
  ['You announce your regal presence to all who would look upon you.', '你向所有能看到你的人宣告王者驾临。'],
  ['You are blinded by the light!', '强光刺得你暂时失明！'],
  ['You avoid being caught in a net.', '你躲开了网。'],
  ['You enter the Zot trap.', '你踏入了佐特陷阱。'],
  ['You feel stable on this floor.', '你感到这一层很稳定。'],
  ['You have escaped!', '你逃出去了！'],
  ['You have passed through the Ziggurat. Zot will hunt you nevermore.', '你闯过了通天塔。佐特再也不会追猎你了。'],
  ['You let out a blood-chilling howl!', '你发出了一声令人毛骨悚然的嚎叫！'],
  ['You raise your head to howl, but no sound comes out.', '你仰头想要嚎叫，却发不出声音。'],
  ['You trail magic in your wake.', '你在身后留下了一道魔力轨迹。'],
  ['Your body decomposes!', '你的身体开始腐烂！'],
  ['Your cacophony subsides as you depart the area.', '你离开这一带时，身边的嘈杂声逐渐平息。'],
  ['Zot already knows this place too well. Descend or flee this branch!', '佐特已经太熟悉这里了。赶快下楼，或者逃离这个分支！'],
  ["Zot's attention fixes on you again. Descend or flee this branch!", '佐特再次盯上了你。赶快下楼，或者逃离这个分支！'],
  ['Your hands begin to glow red.', '你的双手开始泛起红光。'],
  ['You hear a horrible gurgling sound!', '你听见一阵可怕的咕噜声！'],
  ['You hear an angry squeal.', '你听见一声愤怒的尖叫。'],
  ['You hear a faint skittering sound.', '你听见一阵微弱的窸窣声。'],
  ['You hear a chilling moan.', '你听见一声令人胆寒的呻吟。'],
  ['You hear a hideous shriek!', '你听见一声可怕的尖啸！'],
  ['You hear a deafening roar!', '你听见一声震耳欲聋的咆哮！'],
  ['You hear a trumpeting!', '你听见一声嘹亮的长鸣！'],
  ['You hear some strange, mumbled words.', '你听见几句奇怪而含糊的话。'],
  ['You hear the flapping of tiny wings.', '你听见细小翅膀拍打的声音。'],
  ['You feel disoriented.', '你感到晕头转向。'],
  ['You feel very sick.', '你感到很不舒服。'],
  ['You are engulfed in whirling frost.', '你被翻腾的冰霜吞没了。'],
  ['You are engulfed in poison gas.', '你被毒气吞没了。'],
  ['You are engulfed in flames.', '你被火焰吞没了。'],
  ['You are on fire!', '你身上着火了！'],
  ['You are covered in liquid fire! Move or burn!', '你浑身沾满了液态火焰！快移动，不然会继续被灼烧！'],
  ['You are knocked back by the blast.', '你被冲击波击退了。'],
  ['You are knocked back.', '你被击退了。'],
  ['You are yanked forward by the harpoon shot.', '你被射来的鱼叉猛地向前拽去。'],
  ['You conjure some foxfire!', '你召唤出几簇狐火！'],
  ['You fall into the shallow water.', '你跌入了浅水。'],
  ['You fly downwards.', '你向下飞去。'],
  ['Your life force feels restored.', '你感到生命力恢复了。'],
  ['The ice statue glitters chillingly in the dim dungeon light.', '冰雕像在地牢幽暗的光线下闪着刺骨的寒光。'],
  ['A torrent of water rises up through the elemental wellspring!', '一股激流从元素泉眼中涌出！'],
  ['You reach down and open the door.', '你俯身打开了门。'],
  ['You ignite the poison in your surroundings!', '你点燃了周围的毒素！'],
  ['You start waiting.', '你开始等待。'],
  ['You shout for attention!', '你大喊一声，引起注意！'],
  ['Your pack is full.', '你的背包已满。'],
  ['Something unseen opens the door.', '某个看不见的东西打开了门。'],
  ['Deactivating autopickup; reactivate with Ctrl-A.', '已关闭自动拾取；按 Ctrl-A 重新启用。'],
  ['You furiously retaliate!', '你愤怒地反击！'],
  ['You float gracefully downwards.', '你轻盈地飘落下来。'],
  ['You need to wait for the winds to calm down.', '你得等风势平息。'],
  ['Your extra speed is starting to run out.', '你的加速效果即将结束。'],
  ['With a horrendous wail, an alarm goes off!', '一阵刺耳的尖啸响起，警报触发了！'],
  ['You feel like you\'ve forgotten something very important...', '你仿佛忘记了一件十分重要的事……'],
  ['A great freezing vortex appears and lifts you up.', '一道巨大的冰霜漩涡出现，把你托了起来。'],
  ['You feel as though you will be weak longer.', '你感觉虚弱还会持续更久。'],
  ['You cannot issue another dragon\'s call so soon.', '你暂时不能再召唤龙群。'],
  ['A cloud of volatile blastmotes flares up around you! Run!', '一团不稳定的爆裂微粒在你周围亮起！快跑！'],
  ['(Press . to intensify the flame waves.)', '（按 . 增强火焰波。）'],
  ['(press Y on the ability menu to convert to Beogh)', '（在能力菜单按 Y 改信比欧弗。）'],
  ['The burning spray hits you.', '燃烧的液滴击中了你。'],
  ['The liquid fire burns you.', '液态火焰灼烧着你。'],
  ['A cannonade of hail descends around you!', '冰雹如炮弹般砸向你周围！'],
  ['The Council accepts your kill.', '议会认可了你的击杀。'],
  ['You have turned to stone.', '你变成了石头。'],
  ['You resist with some effort.', '你费了些力气抵抗住了。'],
  ['You turn to flesh and can act again.', '你恢复了血肉之躯，可以再次行动。'],
  ['You take on a slight green cast.', '你的身体微微泛绿。'],
  ['You feel a sudden, passing aversion to salt.', '你突然对盐产生了一阵短暂的厌恶。'],
  ['This branch contains the silver rune of Zot.', '佐特的银色符文就在这个分支。'],
  ['t - Shout!  Anything else - Cancel.', 't - 大喊！  其他键 - 取消。'],
  ['You create some ball lightning!', '你制造了几个球状闪电！'],
  ['You fly up into the air.', '你飞到了空中。'],
  ['You are in a cloud of freezing vapour!', '你身处一团冰冷的雾气中！'],
  ['You hold your ground!', '你站稳了脚跟！'],
  ['You slide downwards. The hatch slams shut behind you.', '你滑了下去。舱口在你身后砰然关闭。'],
  ['You slide downwards.', '你滑了下去。'],
  ['The hatch slams shut behind you.', '舱口在你身后砰然关闭。'],
  ['Xom makes a sudden noise!', '佐姆突然弄出一声响动！'],
  ['You hear a splashing noise.', '你听见一阵水花声。'],
  ['"We have you now!"', '“这下抓住你了！”'],
  ['Murray rattles his jaw.', '默里把下颌摇得咔咔响。'],
  ['Gastronok waves his eye-stalks in wide circles.', '加斯特罗诺克挥动眼柄，画出大圈。'],
  ['Gastronok wobbles crazily.', '加斯特罗诺克疯狂地摇晃。'],
  ['Gastronok chants a spell, wobbling all the while.', '加斯特罗诺克一边摇晃，一边吟唱法术。'],
  ['Ashenzari invites you to partake of a vision and a curse of elements and companions.', '艾申扎利邀你见证异象，并承受元素与同伴之诅咒。'],
  ['You block the .', '你挡住了攻击。'],
  ['A magical hammer augments the phalanx beetle in a flurry of sparks and slag.', '一柄魔法锤在飞溅的火花与炉渣中强化了方阵甲虫。'],
  ['The forest starts to sway and rumble!', '森林开始摇晃，发出隆隆声！'],
  ['The air gets thick with the scent of sulphur.', '空气中弥漫着浓重的硫磺味。'],
  ['The volcano roars to life, belching forth lava!', '火山轰鸣着苏醒，喷涌出熔岩！'],
  ['In the distance, the volcano erupts with a roar.', '远处的火山轰鸣着喷发了。'],
  ['Something unseen opens the large door.', '某个看不见的东西打开了大门。'],
  ['You pick your way through the web.', '你小心地穿过蛛网。'],
  ['The world spins around you as you enter the gateway.', '踏入传送门时，你感觉天旋地转。'],
  ['As you open the huge gate, it creaks loudly!', '你推开巨门，门发出响亮的嘎吱声！'],
  ['(Press . to continue winding your bee.)', '（按 . 继续给发条蜂上弦。）'],
  ['You sculpt a pair of cannons out of ice!', '你用冰塑出了两门大炮！'],
  ['You bind the heart of a blast furnace in slag iron.', '你把高炉的炉心封进了渣铁。'],
  ['You hear a skittering sound.', '你听见一阵窸窣声。'],
  ['Deactivating autopickup; reactivate with Ctrl-A.', '已关闭自动拾取。按 Ctrl-A 重新开启。'],
  ['There is an entrance to a bailey on this level. Hurry and find it before the portal closes forever!', '这一层有一处城堡外廓入口。趁传送门彻底关闭前赶紧找到它！'],
  ['You can now summon a storm of heavenly clouds to empower your attacks.', '你现在可以召来天界云雾形成风暴，强化你的攻击。'],
  ['You are engulfed in freezing vapours.', '你被冰雾吞没了。'],
  ['Lightning arcs from your hands!', '弧形闪电从你的双手迸发！'],
  ['Robin laughs in a distinctly smug fashion.', '罗宾得意地笑了起来。'],
  ['Robin roars a battlecry!', '罗宾吼出一声战斗号令！'],
  ['Geryon winds a great silver horn.', '革律翁吹响了一支巨大的银号角。'],
  ['The frost grips you!!', '严寒攫住了你！！'],
  ['Sparks of electricity dance around you!', '电火花在你周围跳跃！'],
  ['You throw a poisoned dart.', '你投出一枚淬毒飞镖。'],
  ['Your fire vortex dissipates.', '你的火焰漩涡消散了。'],
])

const combatEvents = new Map([
  ['gestures.', '做了个手势。'], ['gestures at you.', '朝你做了个手势。'], ['casts a spell at you.', '对你施放了法术。'],
  ['is severely damaged.', '严重受损。'], ['is chilled terribly!', '受到了猛烈的冰寒冲击！'],
  ['is engulfed in a cloud of scalding steam.', '被一团滚烫的蒸汽吞没了。'], ['seems to speed up.', '似乎加快了速度。'],
  ['laughs darkly.', '阴沉地笑了。'], ['looks at you with fury.', '怒视着你。'],
  ['attempts to avoid another deathblow, but is too exhausted to transform.', '试图再次躲过致命一击，却因精疲力竭而无法变身。'],
  ['attempts to avoid the deathblow, but fails!', '试图躲过致命一击，却失败了！'],
  ['avoids the killing blow by scattering into a rainbow of bats!', '化作一群虹彩蝙蝠四散飞去，躲过了致命一击！'],
  ['grins serenely.', '平静地咧嘴一笑。'],
  ['flickers, as though insubstantial.', '闪烁了一下，仿佛没有实体。'],
  ['breathes a few words.', '低声念了几句。'], ['gestures wildly.', '疯狂地打着手势。'],
  ['grins evilly.', '邪恶地咧嘴一笑。'], ['mumbles something strange.', '低声嘟囔着古怪的话。'],
  ['is no longer paralysed.', '不再麻痹了。'], ['is no longer petrified.', '解除了石化。'],
  ['is no longer weakened.', '不再虚弱了。'], ['is no longer dazed.', '不再恍惚了。'],
  ['roars deafeningly!', '发出震耳欲聋的咆哮！'], ['roars!', '咆哮起来！'], ['barks!', '吠叫起来！'], ['convulses!', '抽搐起来！'],
  ['draws vitality from your injuries!', '从你的伤口汲取生命力！'],
  ['bursts into living lightning!', '化作一道活体闪电！'],
  ['blinks!', '瞬移了！'],
  ['flickers and vanishes for a moment.', '身影一闪，暂时消失了。'],
  ['gestures wildly while chanting.', '一边吟唱，一边猛烈地挥动双手。'],
  ['gurgles horribly!', '发出可怕的咕噜声！'],
  ['falls from the air.', '从空中坠落了。'],
  ['is moderately damaged.', '受到了中等程度的损伤。'],
  ['is heavily damaged.', '受损严重。'],
  ['is smitten.', '遭到神力打击。'],
  ['is burned terribly!', '被严重灼伤了！'],
  ['is shoved backwards!', '被推得向后退去！'],
  ['is poisoned.', '中毒了。'], ['appears confused.', '看起来陷入了混乱。'],
  ['disappears in a puff of smoke!', '在一团烟雾中消失了！'],
  ['stops to sniff the ground.', '停下来嗅了嗅地面。'],
  ['resists with almost no effort.', '几乎不费力就抵抗住了。'],
  ['is engulfed in poison gas.', '被毒气吞没了。'],
  ['goes berserk!', '陷入了狂暴！'], ['bellows!', '发出一声吼叫！'], ['growls angrily.', '愤怒地低吼。'],
  ['is caught in a web!', '被蛛网缠住了！'], ['is staggered.', '被打得踉跄。'],
  ['struggles to escape constriction.', '挣扎着想要摆脱缠绕。'], ['escapes!', '挣脱了！'],
  ['pauses to sniff the ground.', '停下来嗅了嗅地面。'],
  ['disappears in a burst of colours!', '在一阵彩光中消失了！'],
  ['overflows with resentment.', '怨气冲天。'], ['is enfeebled!', '变得衰弱了！'],
  ['waves its antennae.', '挥动着触角。'], ['falls apart.', '散架了。'],
  ['is knocked back by the sudden gust.', '被突如其来的狂风击退了。'],
  ['is electrocuted!', '遭到了电击！'], ['fades away.', '逐渐消失了。'], ['quivers.', '颤动起来。'], ['leaps!', '跳了起来！'],
  ['is engulfed in freezing vapours.', '淹没在冰雾中。'], ['is engulfed in noxious fumes.', '被有毒烟雾吞没了。'],
  ['is hit by a branch!', '被树枝打中了！'], ['is struck by an arc of lightning.', '被弧形闪电击中了。'],
  ['gives a hideous shriek!', '发出一声骇人的尖啸！'], ['gives a chilling moan.', '发出一声令人胆寒的呻吟。'],
  ['shimmers and vanishes!', '身影闪烁了一下，随即消失了！'], ['dissolves into shadows!', '消融在阴影里！'],
  ['sputters.', '发出噼啪声。'], ['puffs mist at you.', '朝你喷出一团雾气。'],
  ['becomes paralysed!', '陷入了麻痹！'], ['suddenly looks paralysed!', '突然看起来动弹不得！'],
  ['is no longer paralysed.', '摆脱了麻痹。'], ['is no longer moving slowly.', '行动不再迟缓。'],
  ['seems to grow stronger.', '似乎变得更强了。'], ['flies into a frenzy!', '陷入了狂乱！'],
  ['is lightly damaged.', '轻度受损。'], ['is severely damaged.', '严重受损。'], ['is almost destroyed.', '几近损毁。'],
  ['struggles to breathe.', '艰难地喘息着。'], ['gasps for air!', '急促地喘气！'],
  ['is struck by an electric surge.', '遭到电流冲击。'], ['is struck by an electric surge!', '遭到电流冲击！'],
  ['chants while flapping its wings at you.', '一边朝你扇动翅膀，一边吟唱。'],
  ['picks up a beetle and eats it.', '捡起一只甲虫吃掉了。'],
  ['draws from the surrounding life force!', '汲取了周围的生命力！'],
  ['binds the souls of nearby monsters.', '束缚了附近怪物的灵魂。'],
  ['fires a shard of itself at you.', '朝你射出一块从身上剥落的碎片。'],
  ['sprays incendiary fluid at you.', '朝你喷出可燃液体。'],
  ['calls freezing cold from the walls.', '从墙壁中引出刺骨的寒气。'],
  ['weaves intricate patterns with the tip of its tongue.', '用舌尖编织出繁复的图案。'],
  ['gestures with its tail at you.', '朝你摆动尾巴。'],
  ['launches a sporangium.', '发射了一个孢子囊。'],
  ['pulsates with a strange energy.', '有一股奇异的能量在它身上脉动。'],
  ['spins a strand of pure energy.', '纺出一缕纯粹的能量。'],
  ['weaves a glowing orb of energy.', '织出一颗发光的能量球。'],
  ['calls out to the forest.', '向森林发出呼唤。'],
  ['is yanked forward by the harpoon shot.', '被射来的鱼叉猛地拽了过去。'],
  ['hurls a spray of splinters at you.', '朝你掷出一阵碎片。'],
  ['howls a warning cry!', '嚎叫着发出警告！'],
  ['spits lava at you.', '朝你吐出熔岩。'],
  ['fires a salvo of icy shards.', '齐射出一连串冰片。'],
  ['fires a burst of electricity at you.', '朝你射出一股电流。'],
  ['gives a loud, deep croak!', '发出一声又响又低沉的蛙鸣！'],
  ['turns neutral.', '转为中立。'],
  ['screeches an impossible riddle in a mystic tongue.', '用神秘的语言尖声念出一个无解的谜语。'],
  ['winds down and falls to the ground.', '发条松尽，掉到了地上。'],
  ['falls apart, revealing its core!', '散架了，露出了核心！'],
  ['falls apart and the last of its fire goes out.', '散架了，最后一点火光也熄灭了。'],
  ['coils itself and waves its upper body at you.', '盘起身子，朝你摆动上半身。'],
  ['finishes expelling the water from its lungs.', '终于把肺里的水全排了出来。'],
  ['forges a skittering defender to stand by its side.', '锻造出一只疾行的守卫，让它护在自己身边。'],
  ['prays to its god.', '向自己信奉的神祈祷。'],
])

const attackEffects = new Map([
  ['The great blast of fire engulfs', '猛烈的焰爆吞没了'], ['The fireball engulfs', '火球吞没了'],
  ['The fiery plasma hits', '炽热的等离子体击中了'], ['The living lightning misses', '活体闪电没能击中'],
  ['The spray of metal splinters misses', '飞溅的金属碎片没能击中'],
  ['The spray of metal splinters hits', '飞溅的金属碎片击中了'],
  ['The fiery plasma misses', '炽热的等离子体没能击中'],
  ['The concussive blast engulfs', '震荡冲击吞没了'],
  ['The hail pelts', '冰雹猛烈砸向'], ['The hail misses', '冰雹没能击中'],
  ['The zombie hands constrict', '僵尸之手紧紧缠住了'],
  ['You pounce on', '你猛扑向'], ['You lunge at', '你突进并扑向'],
  ['You swap places with', '你与以下目标交换了位置：'],
  ['The burst of rock shards engulfs', '迸射的岩石碎片吞没了'], ['The blast of rock fragments hits', '炸开的碎石击中了'],
  ['The flurry of pyrophoric scales misses', '纷飞的燃火鳞片没能击中'], ['The spray of wooden splinters hits', '飞溅的木屑击中了'],
  ['A tree reaches out and hits', '一棵树伸出枝条击中了'], ['You blow up', '你炸飞了'], ['The sign of ruin forms upon', '毁灭印记出现在：'],
  ['The air twists around and strikes', '空气扭成涡流，击中了'],
  ['The confined air twists around weakly and strikes', '受限的气流微弱地旋动，击中了'],
  ['The open air twists around violently and strikes', '开阔处的气流猛烈地旋动，击中了'],
  ['The wavering orb of destruction weakly hits', '摇曳的毁灭法球轻轻击中了'],
  ['The poisoned dart hits', '淬毒飞镖击中了'],
  ['You destroy', '你摧毁了'],
  ['Your grab misses', '你没能抓住'],
])

const projectileNames = new Map([['bolt', '弩矢'], ['arrow', '箭矢'], ['sling bullet', '投石弹'], ['slug', '弹丸']])
const projectileActions = new Map([
  ['hits', '击中了'], ['misses', '没有击中'], ['barely misses', '险些击中'], ['closely misses', '险些击中'],
  ['completely misses', '完全没能击中'], ['burns', '灼伤了'], ['freezes', '冻伤了'], ['pierces through', '贯穿了'],
])

// Only fixed engine dialogue belongs here. Never translate arbitrary text in
// quotes: it can be a player-supplied name or a user-authored message.
const monsterDialogue = new Map([
  ['Take thy face hence whilst thou art whole!', '趁你还全须全尾，赶紧从我眼前消失！'],
  ['Thy gizzard shall be my breakfast!', '我要拿你的内脏当早餐！'],
  ["What's happening?!", '怎么回事？！'],
  ['Escape, thou infectious beef-witted pissant!', '逃命吧，你这会传染的蠢货！'],
  ['Scamper away, thou erky common-kissing mammet!', '快滚吧，你这讨人嫌的下贱木偶！'],
  ['Scamper home, thou warped beetle-headed hugger-mugger!', '滚回老家吧，你这脑袋像甲虫一样歪的鬼祟家伙！'],
  ['I shall feast on thy head!', '我要拿你的脑袋饱餐一顿！'],
  ['Get thee gone, thou froward hedge-born mule!', '滚开，你这不听话的野骡子！'],
  ['Flounder, thou tasty mouthful!', '挣扎吧，你这可口的小点心！'],
  ['If I had legs, you would be dead twenty times over!', '要是我还有腿，你早就死过二十回了！'],
  ['Turn tail whilst thy luck holds!', '趁你还有点运气，夹着尾巴逃吧！'],
  ['I shall devour thy gizzard!', '我要吞掉你的内脏！'],
  ['I shall feast on thy gizzard!', '我要拿你的内脏饱餐一顿！'],
  ['Remove thy stench whilst thou can!', '趁还能走，快带着你那身臭气滚开！'],
  ['Crawl home, thou grime-gilt weather-bitten lout!', '爬回家去吧，你这满身脏污的粗汉！'],
  ["Surrender to Beogh and we'll let you live!", '向比欧弗投降，我们就饶你一命！'],
  ['Beogh offers mercy even to people such as you. Join us and be reborn!', '连你这样的人，比欧弗也愿意宽恕。加入我们，获得新生！'],
  ['O dreadful one, destroy my foe!', '可怖的主啊，消灭我的敌人！'],
  ["It's true, you are what you eat.", '果然，吃什么就会变成什么。'],
  ['Take thy face hence whilst thou art whole!', '趁你还完好无损，快从我眼前消失！'],
  ['Go! Away!', '走！开！'],
  ['Thy gizzard shall be my breakfast!', '我要拿你的内脏当早餐！'],
  ['Your kind have come here before. I understand now why. You desire death...', '你这种人以前也来过这里。我现在明白了：你一心求死……'],
  ["Now you see me, now you don't...", '现在你看得见我，下一刻就看不见了……'],
  ["Don't worry, I'll kill you fast.", '别担心，我会让你死得很快。'],
  ['You will soon forget everything.', '你很快就会忘记一切。'],
  ['Look into my eyes.', '看着我的眼睛。'],
  ["I'm your fate.", '我就是你的命运。'],
  ['Die, monster!', '死吧，怪物！'],
  ["Don't try to resist!", '别想反抗！'],
  ['Time to reap what you sow.', '该自食其果了。'],
  ['Do you like me?', '你喜欢我吗？'],
  ['You will never... NEVER!!!', '你永远不会……永远不会！！！'],
  ['You are a heretic and must be destroyed!', '你是异端，必须被消灭！'],
  ['You will make a fine sacrifice.', '你会成为上好的祭品。'],
  ['You must be punished!', '你必须受到惩罚！'],
  ['All sinners must die.', '所有罪人都必须死。'],
  ['Oblivion to the unbeliever.', '让异教徒归于湮灭。'],
  ['Right in the middle of my sermon, too.', '偏偏打断我布道的好时候。'],
  ['The wages of sin are death, you know.', '要知道，罪的报酬就是死亡。'],
  ["I'll spare you if you take my job.", '你要是接替我的工作，我就饶你一命。'],
  ['Deep inside, it\'s sometimes so empty.', '内心深处，有时真是空荡荡的。'],
  ['Taste sacred energy, fool.', '尝尝神圣能量的滋味吧，蠢货。'],
  ['Your suffering will cleanse you of your heresy.', '你的苦难会洗净你的异端思想。'],
  ["One false step and I'll kill you.", '走错一步我就杀了你。'],
  ["I'm going to kill you! Now!", '我要杀了你！现在就杀！'],
  ['You will never get the ORB!', '你永远也拿不到宝珠！'],
  ['No trespassing is allowed here.', '此处禁止擅闯。'],
  ["Drop everything you've found here and return home.", '放下你在这里找到的一切，然后回家。'],
  ['Return every stolen item!', '把所有偷走的东西都还回来！'],
  ['Intruder!', '入侵者！'],
  ["Now you've reached the end of your journey.", '你的旅途到此为止。'],
  ["It's nothing personal.", '我并非针对你个人。'],
  ["Coming here was your last mistake.", '来到这里就是你最后一个错误。'],
  ['The best offence is a good offence.', '最好的进攻就是猛烈进攻。'],
  ["Return immediately or I'll kill you!", '立刻回去，否则我就杀了你！'],
  ['A dead adventurer is a good adventurer.', '死掉的冒险者才是好冒险者。'],
  ["It's the end of the party!", '派对到此结束！'],
  ['Surrender and die!', '投降，然后受死！'],
  ["You can't withstand my power!", '你承受不住我的力量！'],
  ['You are history!', '你死定了！'],
  ['Argatax netranoch dertex.', '阿加塔克斯·内特拉诺克·德特克斯。'],
  ['Dogrw nutew berg.', '多格鲁·努特尤·贝格。'],
  ['Entram moth deg ulag!', '恩特拉姆·莫斯·德格·乌拉格！'],
  ['OK, boss!', '好的，老大！'],
  ['The Orb is all yours.', '宝珠归你了。'],
  ["Isn't this more fun with friends?", '和朋友一起不是更有趣吗？'],
  ['Uh-oh! Wait. OK.', '糟了！等等，没事了。'],
  ["You're so much nicer than my last boss.", '你可比我上一个老大好多了。'],
  ['Over here! I found it!', '我在这儿！我找到了！'],
  ['Just tell me who NOT to kill.', '只要告诉我哪些人不能杀就行。'],
  ["I'm here!", '我来了！'],
  ['You called?', '你叫我？'],
  ['Become one with my sorrow!', '与我的悲伤融为一体吧！'],
  ['Why have you forsaken me?', '你为何抛弃了我？'],
  ['My God sees all!', '我的神明洞察一切！'],
  ['Fearful master, protect me!', '可怕的主人，保护我！'],
  ['Spectres! Fight for the home you helped make!', '怨灵！为你们曾参与建造的家园而战！'],
  ['Suffer as I suffered!', '承受我曾承受的苦难吧！'],
  ['Feel what I felt!', '感受我曾感受的一切吧！'],
  ['Kneel.', '跪下。'],
  ['Help!', '救命！'], ["I'm losing control!", '我快控制不住自己了！'], ['Yeah!', '耶！'],
  ["No! I'll never do that again!", '不！我再也不那样做了！'], ['I like you, cousin!', '我喜欢你，表亲！'],
  ["Run! I'll cover you!", '快跑！我来掩护你！'], ['No mercy! Kill them all!', '不留活口！杀光他们！'],
  ["Don't worry. I'm here with you.", '别担心，我在你身边。'], ['Beware of monsters!', '小心怪物！'],
  ['No! No! YES! No!', '不！不！是的！不！'],
  ['May the fleas of a thousand camels infest your armpits.', '愿千只骆驼的跳蚤都爬进你的腋下。'],
  ['You child of a motherless goat.', '你这没娘山羊的崽子。'],
  ["No! What have I done?", '不！我做了什么？'], ['NO! What have I done?', '不！我做了什么？'],
  ['No! How DARE you!', '不！你好大的胆子！'], ['No, no!', '不，不！'], ['Yes, yes!', '是，是！'],
  ["I'm happy to see you. And I'll be happy to kill you.", '见到你我很高兴。杀了你我也会很高兴。'],
  ["Leave now, and tell all of Maggie's mercy!", '现在就走，去告诉所有人玛姬的仁慈！'],
  ['Fear not. I will immortalise you in the tale of my first kill.', '别怕，我会把你写进我首次杀人的传奇，让你永垂不朽。'],
  ["I'm a little confused.", '我有点迷糊。'], ['Where am I?', '我在哪里？'],
  ['What am I doing in here?', '我在这里做什么？'], ['Why is everything spinning?', '为什么天旋地转？'],
  ["I'll kill you anyway!", '反正我还是要杀了你！'], ['Get them off me!', '快把它们从我身上弄下去！'],
  ['My nostrils!', '我的鼻子！'], ['YES!', '没错！'], ['Who are you?', '你是谁？'],
  ["What the hell are we doing here? Hmm, I see...", '我们到底在这里做什么？嗯，我明白了……'],
  ['My head! MY HEAD!!!', '我的头！我的头！！！'],
  ["NO! I can't bear this much noise.", '不！这么吵我受不了。'], ['Cover me!', '掩护我！'],
  ["Don't forget your friends!", '别忘了你的朋友们！'], ['Please protect me!', '请保护我！'],
  ['GO AWAY!', '滚开！'], ['Oh dear! Oh dear!', '哎呀！哎呀！'],
  ['For all the tithing, I expected a more glorious afterlife than this.', '交了那么多什一税，我还以为死后的世界会更辉煌呢。'],
  ["The ORB doesn't exist.", '宝珠根本不存在。'], ['There is no future for you.', '你没有未来。'],
  ['Where the sword fails, magic succeeds!', '剑术失手之处，魔法必能得手！'],
  ["There's a certain beauty in death, don't you think?", '死亡自有一种美，不觉得吗？'],
  ['No! No!', '不！不！'], ['No! Oh no!', '不！噢，不！'], ['No! No! NO!', '不！不！不！！！'],
  ['Where magic fails, the sword succeeds!', '魔法失手之处，剑术必能得手！'],
  ['When magic and the sword combine, nothing stands against them.', '魔法与剑合二为一，便所向披靡。'],
  ["I don't care about looks, I care about technique!", '我不在乎外表，我在乎的是技巧！'],
  ['Did you see that move? Perfect!', '看见刚才那招了吗？完美！'],
  ['Need a shortcut to the ORB? Here, let me help!', '想抄近路去拿宝珠吗？来，我帮你！'],
  ["Why won't you be my friend?", '你为什么不肯做我的朋友？'],
  ["I'm not feeling very well...", '我感觉不太舒服……'],
  ['Who do you take me for, some common mercenary?', '你把我当成什么了，普通佣兵吗？'],
  ["I've lived long enough to see a hundred people like you fail.", '我活得够久，见过一百个像你这样的人失败。'],
  ['Orcish loyalty transcends such trifles as death.', '兽人的忠诚超越死亡之类的小事。'],
  ['Take it from an old woman: your time is up.', '听老太婆一句劝：你的时间到了。'],
  ["You'll be just another bloodstain on the stones of this place.", '你只会成为这里石板上的又一滩血迹。'],
  ['Appear where you are not expected.', '出现在敌人意想不到的地方。'],
  ['Ponder and deliberate before you make a move.', '行动之前，先仔细思量。'],
  ['The outcome was never in doubt.', '结果从来没有悬念。'], ['Just as planned.', '一切都在计划之中。'],
  ["I'm academy-trained, you know.", '我可是受过学院训练的。'], ['Too slow!', '太慢了！'],
  ['Join me in the dance of death.', '加入我，一同起舞赴死吧。'], ['Hah! Missed me again!', '哈！又打偏了！'],
  ["The Royal Ballet doesn't accept kobolds. That's why I went into killing people.", '皇家芭蕾舞团不收狗头人，所以我才改行杀人。'],
  ["If only old Madame Brzewit could see me now!", '要是老布热维夫人能看到现在的我就好了！'],
  ['Some dancing partner you are!', '你可真是个糟糕的舞伴！'],
  ["Someone hired me to kill you, but I'm not supposed to say who.", '有人雇我杀你，但我不能说是谁。'],
  ["Show's over.", '演出结束了。'],
  ['NO!', '不！'], ['Mercy!', '饶命！'], ['You fool!', '你这个蠢货！'],
  ['You are a heretic and must be destroyed!', '你是异端，必须被消灭！'],
  ['You will make a fine sacrifice.', '你会成为上好的祭品。'], ['You must be punished!', '你必须受到惩罚！'],
  ['All sinners must die.', '所有罪人都必须死。'], ['Oblivion to the unbeliever.', '让异教徒归于湮灭。'],
  ['Right in the middle of my sermon, too.', '偏偏打断我布道的好时候。'], ['The wages of sin are death, you know.', '要知道，罪的报酬就是死亡。'],
  ["I'll spare you if you take my job.", '你要是接替我的工作，我就饶你一命。'],
  ["Deep inside, it's sometimes so empty.", '内心深处，有时真是空荡荡的。'],
  ['Taste sacred energy, fool.', '尝尝神圣能量的滋味吧，蠢货。'], ['Your suffering will cleanse you of your heresy.', '你的苦难会洗净你的异端思想。'],
  ["One false step and I'll kill you.", '走错一步我就杀了你。'], ["I'm going to kill you! Now!", '我要杀了你！现在就杀！'],
  ['No trespassing is allowed here.', '此处禁止擅闯。'], ["Drop everything you've found here and return home.", '放下你在这里找到的一切，然后回家。'],
  ['Return every stolen item!', '把所有偷走的东西都还回来！'], ['Intruder!', '入侵者！'],
  ["Now you've reached the end of your journey.", '你的旅途到此为止。'], ["It's nothing personal.", '我并非针对你个人。'],
  ['Coming here was your last mistake.', '来到这里就是你最后一个错误。'], ['The best offence is a good offence.', '最好的进攻就是猛烈进攻。'],
  ["Return immediately or I'll kill you!", '立刻回去，否则我就杀了你！'], ['A dead adventurer is a good adventurer.', '死掉的冒险者才是好冒险者。'],
  ["It's the end of the party!", '派对到此结束！'], ['Surrender and die!', '投降，然后受死！'],
  ["You can't withstand my power!", '你承受不住我的力量！'], ['You are history!', '你死定了！'],
  ['OK, boss!', '好的，老大！'], ['The Orb is all yours.', '宝珠归你了。'], ["Isn't this more fun with friends?", '和朋友一起不是更有趣吗？'],
  ['Uh-oh! Wait. OK.', '糟了！等等，没事了。'], ["You're so much nicer than my last boss.", '你可比我上一个老大好多了。'],
  ['Over here! I found it!', '我在这儿！我找到了！'], ['Just tell me who NOT to kill.', '只要告诉我哪些人不能杀就行。'],
  ["I'm here!", '我来了！'], ['You called?', '你叫我？'], ['Become one with my sorrow!', '与我的悲伤融为一体吧！'],
  ['Why have you forsaken me?', '你为何抛弃了我？'], ['My God sees all!', '我的神明洞察一切！'], ['Fearful master, protect me!', '可怕的主人，保护我！'],
  ['Spectres! Fight for the home you helped make!', '怨灵！为你们曾参与建造的家园而战！'], ['Suffer as I suffered!', '承受我曾承受的苦难吧！'],
  ['Feel what I felt!', '感受我曾感受的一切吧！'], ['Kneel.', '跪下。'], ['No! No!', '不！不！'], ['No! Oh no!', '不！噢，不！'],
  ['No! No! NO!', '不！不！不！！！'], ["There's a certain beauty in death, don't you think?", '死亡自有一种美，不觉得吗？'],
  ['Where the sword fails, magic succeeds!', '剑术失手之处，魔法必能得手！'], ['Where magic fails, the sword succeeds!', '魔法失手之处，剑术必能得手！'],
  ['When magic and the sword combine, nothing stands against them.', '魔法与剑合二为一，便所向披靡。'],
  ["I don't care about looks, I care about technique!", '我不在乎外表，我在乎的是技巧！'], ['Did you see that move? Perfect!', '看见刚才那招了吗？完美！'],
  ['Need a shortcut to the ORB? Here, let me help!', '想抄近路去拿宝珠吗？来，我帮你！'], ["Why won't you be my friend?", '你为什么不肯做我的朋友？'],
  ["I'm not feeling very well...", '我感觉不太舒服……'], ['Who do you take me for, some common mercenary?', '你把我当成什么了，普通佣兵吗？'],
  ["I've lived long enough to see a hundred people like you fail.", '我活得够久，见过一百个像你这样的人失败。'],
  ['Orcish loyalty transcends such trifles as death.', '兽人的忠诚超越死亡之类的小事。'], ['Take it from an old woman: your time is up.', '听老太婆一句劝：你的时间到了。'],
  ["You'll be just another bloodstain on the stones of this place.", '你只会成为这里石板上的又一滩血迹。'],
  ['Appear where you are not expected.', '出现在敌人意想不到的地方。'], ['Ponder and deliberate before you make a move.', '行动之前，先仔细思量。'],
  ['The outcome was never in doubt.', '结果从来没有悬念。'], ['Just as planned.', '一切都在计划之中。'], ["I'm academy-trained, you know.", '我可是受过学院训练的。'],
  ['Too slow!', '太慢了！'], ['Join me in the dance of death.', '加入我，一同起舞赴死吧。'], ['Hah! Missed me again!', '哈！又打偏了！'],
  ["The Royal Ballet doesn't accept kobolds. That's why I went into killing people.", '皇家芭蕾舞团不收狗头人，所以我才改行杀人。'],
  ["If only old Madame Brzewit could see me now!", '要是老布热维夫人能看到现在的我就好了。'], ['Some dancing partner you are!', '你可真是个糟糕的舞伴！'],
  ["Someone hired me to kill you, but I'm not supposed to say who.", '有人雇我杀你，但我不能说是谁。'], ["Show's over.", '演出结束了。'],
  ['Where are all the doors?', '门都去哪儿了？'], ['Why is it so quiet?', '为什么这么安静？'],
  ['Skeletons give me the creeps.', '骷髅让我毛骨悚然。'], ['I hate draugr.', '我讨厌尸鬼。'], ['I hate zombies.', '我讨厌僵尸。'],
  ['I hate vampires.', '我讨厌吸血鬼。'], ['That ghoul gave me heartburn.', '那个食尸鬼害我胃灼热。'],
  ['You will soon be helpless to avoid my power.', '你很快就会无力抵挡我的力量。'],
  ['When I snap my fingers, you will think you are a chicken.', '我打个响指，你就会以为自己是只鸡。'],
  ["It's dangerous to adventure alone.", '独自冒险很危险。'],
  ["If I can't kill you now, I'll help my descendant do it later.", '如果我现在杀不了你，我会让我后代以后替我动手。'],
  ["I'll give you a battle you'll never forget!", '我会让你经历一场永生难忘的战斗！'], ["I'm committing your attacks to memory.", '我正在把你的招式记下来。'],
  ['Try to look on the bright side. Your death will help put my children through school.', '往好处想，你的死能让我的孩子上学。'],
  ["Bounty hunting has been great, but I can't wait to retire.", '赏金猎人的日子不错，但我已经迫不及待想退休了。'],
  ['My wife will appreciate not having to wash blood out of my clothes anymore.', '我妻子会很高兴再也不用洗掉我衣服上的血了。'],
  ['Nothing can help you.', '没人能救得了你。'], ['Death is my middle name!', '死亡就是我的代名词！'], ["I've slain countless dragons!", '我杀过数不清的龙！'],
  ['You will die!', '你会死的！'], ['Die, fool!', '去死吧，蠢货！'], ['Run!', '快跑！'],
  ['Stop!', '站住！'], ['Come here!', '过来！'], ['You cannot escape!', '你逃不掉的！'],
  ['You cannot hide!', '你藏不住的！'], ['I will destroy you!', '我会毁了你！'],
  ['Your end is near!', '你的末日近了！'], ['Prepare to die!', '受死吧！'],
  ['You shall not pass!', '你休想通过！'], ['Begone!', '滚开！'], ['Away with you!', '滚开！'],
  ['Flee, mortal!', '逃吧，凡人！'], ['You dare?', '你竟敢？'], ['Never!', '绝不！'],
  ['No escape!', '无路可逃！'], ['Suffer!', '受苦吧！'], ['Pathetic!', '真可悲！'],
  ['Foolish mortal!', '愚蠢的凡人！'], ['Your soul is mine!', '你的灵魂归我了！'],
  ['I hunger!', '我饿了！'], ['Fresh meat!', '新鲜的肉！'], ['Blood for the blood god!', '以鲜血献祭血神！'],
  ['What am I doing here?', '我在这里做什么？'], ['Why is the world spinning?', '为什么天旋地转？'],
  ['Help me!', '救救我！'], ['Please help me!', '请救救我！'], ['Help!', '救命！'], ['Mercy!', '饶命！'],
  ['Please!', '求求你！'], ['Please spare me!', '求你饶我一命！'], ['Please do not kill me!', '求你别杀我！'],
  ['Please do not hurt me!', '求你别伤害我！'], ['I have a lot of children!', '我有很多孩子！'],
  ['Of all the rotten luck!', '真是倒霉透顶！'], ['Damn and blast!', '该死，真糟糕！'],
  ['I like you, cousin!', '我喜欢你，表亲！'], ['It is nice to have friends.', '有朋友真好。'],
  ['It\'s nice to have friends.', '有朋友真好。'], ['You and me, we\'re family.', '你和我是一家人。'],
  ['Family always sticks together.', '一家人就该团结在一起。'], ['Run! I\'ll cover you!', '快跑！我来掩护你！'],
  ['Die, monster!', '死吧，怪物！'], ['Be careful!', '小心！'], ['I\'ll never leave you.', '我永远不会离开你。'],
  ['No mercy! Kill them all!', '不留活口！杀光他们！'], ['Don\'t worry. I\'m here with you.', '别担心，我在你身边。'],
  ['Beware of monsters!', '小心怪物！'], ['I have defeated monsters you have never seen.', '我打败过你从未见过的怪物。'],
  ['My insurmountable tactics guarantee your defeat.', '我无懈可击的战术必将确保你落败。'],
  ['Are you willing to die fighting? I was!', '你愿意战死吗？我愿意！'], ['Do you call that fighting?', '这也叫战斗？'],
  ['It\'s not the size of the blade that matters, it\'s how you use it.', '重要的不是刀刃有多长，而是你怎么用它。'],
  ['You sneer at my short blade, I will sneer at your cold corpse.', '你嘲笑我的短刃，我就嘲笑你的冰冷尸体。'],
  ['Live by the sword, die by the sword.', '以剑为生，因剑而死。'], ['I\'ll split you in two!', '我要把你劈成两半！'],
  ['They all look like pillowcases to me...', '在我看来它们都像枕套……'], ['Try not to bleed too much.', '尽量别流太多血。'],
  ['They\'ll have to sweep you off the floor after I\'m finished with you!', '等我收拾完你，他们就得把你从地上扫起来！'],
  ['Your head on a pike would complement this floor nicely.', '把你的头插在长矛上，正好能装点这地板。'],
  ['Your head would complement my pike nicely.', '你的脑袋插在我的长矛上一定很好看。'],
  ['I excel at staving off weak adventurers.', '我最擅长打发弱小的冒险者。'], ['The bigger they are, the harder they fall!', '块头越大，摔得越狠！'],
  ['You cannot hurt me!', '你伤不了我！'], ['I am invincible!', '我天下无敌！'], ['I am made of steel!', '我可是钢铁之躯！'],
  ['Missed me!', '打不中我！'], ['Too high!', '太高了！'], ['Too slow!', '太慢了！'],
  ['You can hit me, but you can\'t hurt me.', '你能打中我，却伤不了我。'], ['Only the weak need weapons.', '只有弱者才需要武器。'],
  ['I break bones and crack skulls... with my bare hands.', '我徒手就能打断骨头、敲碎头骨……'],
  ['I have spells for any situation.', '我有应对任何情况的法术。'], ['I am proof that knowledge is power.', '我就是知识即力量的证明。'],
  ['Watch and be amazed!', '看好了，惊叹吧！'], ['I practised a lot since I died.', '自从死后，我练习了很久。'],
  ['I am smarter than you!', '我比你聪明！'], ['I will blast you to bits.', '我会把你炸成碎片。'], ['Attack!', '进攻！'],
  ['Death will end your pain.', '死亡会结束你的痛苦。'], ['After I kill you, I will kill you again.', '杀了你之后，我还会再杀你一次。'],
  ['I need your bones for a spell of mine.', '我施法需要你的骨头。'], ['I love the smell of burning flesh.', '我喜欢烧焦血肉的气味。'],
  ['Would you like to be cremated?', '你想被火化吗？'], ['Don\'t worry, you\'ll be warm in a moment.', '别担心，你很快就会暖和起来。'],
  ['Resistance is futile!', '抵抗是徒劳的！'], ['All of the earth is under my command.', '大地尽在我的掌控之中。'],
  ['Go ahead. Run away.', '跑吧，尽管逃。'], ['It doesn\'t matter if you kill me. You\'ll still die.', '杀不杀我都无所谓，你反正还是会死。'],
  ['I don\'t need to breathe anymore, but you do!', '我已经不需要呼吸了，可你还需要！'], ['Bah, the gods are useless!', '呸，诸神毫无用处！'],
  ['So much for the promised afterlife.', '所谓承诺的来世，也不过如此。'], ['Form is emptiness; emptiness is form.', '色即是空，空即是色。'],
  ['Look on my works and despair!', '看着我的杰作，绝望吧！'], ['My constructs will outlast you.', '我的构装体会比你活得更久。'],
  ['Life is a curse, you will soon understand.', '生命就是诅咒，你很快就会明白。'], ['Your future is not even bleak.', '你的未来甚至称不上黯淡。'],
  ['You will be nailed to the ground forevermore.', '你将永远被钉在地上。'], ['I will read your future in your entrails.', '我要从你的内脏中读出你的未来。'],
  ['Nobody wants to follow a dead messiah!', '没人愿意追随一个死去的救世主！'], ['I used to walk on water. Now I just fly over it.', '我以前能在水上行走，现在只是在水面上飞过。'],
  ['I don\'t need an army to kill you!', '杀你不需要一支军队！'], ['What\'s the hurry? You\'ll die anyway.', '急什么？反正你都要死。'],
  ['You can run, but you can\'t hide!', '你可以逃，但藏不起来！'], ['I shall send you to the shadows!', '我将把你送入阴影！'],
  ['Just let the darkness consume you.', '就让黑暗吞噬你吧。'], ['I walk in shadow, and soon so shall you.', '我行走于阴影之中，你很快也会如此。'],
  ['In life, I might have healed you instead.', '如果还活着，我或许会治愈你。'], ['Killing is much more fun than I thought it would be.', '杀人比我想象的有趣多了。'],
  ['Why did I trust plants to save my life?', '我为什么要相信植物能救我的命？'], ['You will make such fine fertiliser.', '你会成为上好的肥料。'],
  ['You\'re as good as gold.', '你真是个宝贝。'], ['I guess you can\'t buy your way into a good afterlife.', '看来好来世不是花钱就能买到的。'],
  ['I burned twice as bright, and look where it got me...', '我曾燃烧得比别人亮两倍，看看这让我落得什么下场……'],
  ['Ashes to ashes... so for me, and next for you!', '尘归尘，土归土……我已如此，接下来轮到你！'],
  ['Still so attached to shiny items?', '你还是这么迷恋闪亮的东西吗？'], ['Foolish people, craving for loot.', '愚蠢的人啊，竟如此渴求战利品。'],
  ['I was going to become a lich, but this is almost as good.', '我本打算成为巫妖，不过这样也差不多。'],
  ['Death will always conquer life.', '死亡终将战胜生命。'], ['You would make a fine zombie.', '你会成为一具不错的僵尸。'],
  ['I wish I had corrupted all of this!', '真希望我当初把这里全都腐化了！'], ['I won\'t need demonic support against you.', '对付你，我不需要恶魔帮忙。'],
  ['I died to destroy people like you for fun.', '我死后就是为了取乐而消灭你这种人。'], ['Destruction is an occupation beyond life.', '毁灭是超越生死的事业。'],
  ['First you will suffer, then you will die.', '你先受苦，然后死去。'], ['I survived the Crucible of Flesh! I fear nothing now!', '我从血肉熔炉中活了下来！如今我无所畏惧！'],
  ['I will deal out your death!', '我将赐你一死！'], ['I was once a great warrior, and I still am!', '我曾是伟大的战士，现在依然如此！'],
  ['Ah, a second chance to prove myself in battle!', '啊，又有一次在战斗中证明自己的机会！'], ['You\'re just another problem to be solved.', '你不过是又一个待解决的问题。'],
  ['Spells? Hah! My gadgets will show what real magic is!', '法术？哈！我的小玩意会让你见识真正的魔法！'], ['A storm is coming...', '风暴就要来了……'],
  ['Let nature run its course against you!', '让自然之力来对付你吧！'], ['The earth shall destroy you!', '大地将把你毁灭！'],
  ['I sacrificed my body for ultimate power!', '我牺牲肉身，换取至高力量！'], ['I\'ll show you the great annihilating truth!', '我会让你见识彻底湮灭的真理！'],
  ['None of this matters. None of this is real!', '这一切都无关紧要，这一切都不是真的！'],
  ['Death is but another step down the path of knowledge.', '死亡不过是求知之路上的又一步。'], ['I have plenty of time to study, now.', '现在我有大把时间研究了。'],
  ['I was promised divine protection. So much for that.', '他们答应给我神佑，结果就这？'], ['In life I battled great evil. Now I just battle.', '活着时我与大恶战斗，如今我只是战斗。'],
  ['They say chivalry is dead. Well, so am I.', '人们说骑士精神已死。嗯，我也死了。'], ['I have become one of them.', '我已经成为他们的一员。'],
  ['We raided the strongholds of evil. Now I walk alone.', '我们曾突袭邪恶堡垒，如今只剩我独行。'], ['No lamp to guide me anymore...', '再也没有明灯为我指引……'],
  ['Who would have thought, even in death it is a pleasure to sever!', '谁能想到，死后斩杀也如此痛快！'],
  ['As in life, so in death: Kill! Kill!! Kill!!!', '生亦如此，死亦如此：杀！杀！！杀！！！'],
  ['It\'s your last dance!', '这是你的最后一舞！'], ['Let me show you true rhythm.', '让我为你展现真正的节奏。'],
  ['You either stomp with the beat or get stomped.', '要么踩着节拍跺脚，要么被人踩扁。'], ['Finally, a proper audience!', '终于来了像样的观众！'],
  ['I\'m fresh out of hellfire, but you will end anyway.', '我的地狱之火刚好用完，不过你还是死定了。'],
  ['The agents of utter destruction are not stopped by death.', '彻底毁灭的使者不会被死亡阻挡。'],
  ['You lack the discipline to defeat me.', '你缺乏打败我的纪律性。'], ['Let\'s see how well you move.', '让我看看你的身手如何。'],
  ['I\'m much more flexible now that I\'m not limited by flesh.', '不再受血肉束缚后，我灵活多了。'],
  ['I laugh when killing. So smile when dying. SMILE!', '杀人时我会笑，所以临死时也笑一个。笑！'],
  ['You\'re an easy kill, but not a fun one.', '杀你轻而易举，却没什么乐趣。'], ['I miss the gifts and the pranks.', '我怀念那些礼物和恶作剧。'],
  ['I had a jolly good time in life, and I have a jolly good time now!', '我活着时过得很开心，现在也一样开心！'],
  ['I need scissors! I think I chipped a nail somewhere...', '我需要剪刀！我好像在哪儿弄裂了一片指甲……'],
  ['Your soul may be of use to me.', '你的灵魂也许对我有用。'], ['First you will die, then you will suffer.', '你先死，然后再受苦。'],
  ['I died poor and in vain, but not as a freak.', '我死得贫穷又徒劳，但至少没变成怪胎。'],
  ['For all the tithing, I expected a more glorious afterlife than this.', '交了那么多什一税，我还以为死后的世界会更辉煌呢。'],
  ['There\'s no hope.', '没有希望了。'], ['They lied to you. The Dungeon just goes down and down forever.', '他们骗了你。地牢只会永远向下延伸。'],
  ['You will join me soon!', '你很快就会加入我！'], ['You must not succeed where I failed!', '你不能在我失败的地方取得成功！'],
  ['There is no future for you.', '你没有未来。'], ['I was like you once.', '我曾经也和你一样。'],
  ['Very impressive. But it won\'t help. Nothing will.', '真令人印象深刻，但这没有用，什么都没用。'],
  ['I have seen your future, and it is all used up.', '我看见了你的未来——已经消耗殆尽。'], ['Do you think the gods will protect you?', '你觉得诸神会保护你吗？'],
  ['Death is liberation.', '死亡即解脱。'], ['Death is your only future!', '死亡是你唯一的未来！'], ['Meet the emptiness of death!', '感受死亡的虚无吧！'],
  ['There is no future for me!', '我没有未来！'], ['They\'re coming for you...', '他们来找你了……'], ['Trust me. Just give in.', '相信我，放弃抵抗吧。'],
  ['To die, to sleep, no more.', '死亡，即沉睡，再无其他。'], ['Everlasting silence awaits you...', '永恒的寂静正等着你……'],
  ['Death doesn\'t hurt. What you feel is life.', '死亡并不痛苦，你感受到的是生命。'], ['You will understand me better in a moment.', '你很快就会更理解我。'],
  ['It is all a dream - a grotesque and foolish dream.', '这一切都是梦——一个荒诞愚蠢的梦。'], ['Soon you will have time, lots of time...', '很快你就有时间了，大把的时间……'],
  ['You must not fail where I succeeded!', '你不能在我成功的地方失败！'], ['Feeling sleepy?', '困了吗？'], ['I wasn\'t actually sleeping!', '我其实没有睡着！'],
  ['I\'ll haunt your nightmares!', '我会纠缠你的噩梦！'], ['Sweet dreams!', '做个好梦！'], ['Everybody has to sleep sometimes.', '每个人总有需要睡觉的时候。'],
  ['Fancy a snooze?', '想打个盹吗？'], ['They said they\'d gotten someone better!', '他们说找到了比我更好的人！'],
  ['Replaced! How does it feel to be replaced?', '被取代了！被取代是什么感觉？'],
  ['No job prospects! Who wants sleepy Aizul to guard their treasure?', '没有工作机会了！谁会想让爱睡觉的艾祖尔守护宝藏？'],
  ['You dishonour your ancestors.', '你让祖先蒙羞。'], ['I despise a dishonourable opponent.', '我鄙视不光彩的对手。'],
  ['It is my duty to kill you, but also my pleasure.', '杀你既是我的职责，也是我的乐趣。'], ['I never trained for this.', '我可没受过这种训练。'],
  ['You will find the Path of Peace easy to follow, in death.', '死后，你会发现和平之道很容易遵循。'], ['The ORB is mine by right.', '宝珠理应归我。'],
  ['I will kick you around like a rattan ball!', '我要像踢藤球一样把你踢来踢去！'], ['Have you seen my kris anywhere?', '你看见我的波刃匕首了吗？'],
  ['I could really go for a good breadfruit right now.', '我现在真想吃个好吃的面包果。'], ['May you follow the Path of Peace in your next life.', '愿你来世走上和平之道。'],
  ['Your soul will be trapped in ice for ten thousand years.', '你的灵魂将被困在冰中一万年。'], ['You think you\'re better than me?', '你觉得自己比我强吗？'],
  ['Afraid of a little sting?', '怕这小小的刺痛吗？'], ['They said I was special. Look at me now!', '他们说我很特别。看看我现在的样子！'],
  ['Demons are the only companions you can really rely on.', '恶魔才是唯一真正可靠的伙伴。'], ['Need some antivenom? Don\'t worry, you can trust me.', '要解毒剂吗？别担心，你可以相信我。'],
  ['Once I find the ORB, I\'ll be cured. I\'ll be normal again!', '只要找到宝珠，我就能治好病，恢复正常！'],
  ['Eyes close, heart stop, nighty-night for you...', '闭上双眼，心跳停止，晚安啦……'], ['Follow my lead, little ones.', '跟着我，小家伙们。'],
  ['I will not be driven out again.', '我不会再被赶走了。'], ['Come closer, little fly.', '靠近点，小飞虫。'],
  ['I\'m done suffering for art; you can suffer instead.', '我不再为艺术受苦了；换你来受苦吧。'], ['My silk is a match for both steel and spell.', '我的蛛丝足以抗衡钢铁与法术。'],
  ['I will spin a new home for us all.', '我要为我们所有人织造一个新家。'],
  ['This is my domain now; anyone trespasses at their own peril!', '这里如今是我的领地；擅闯者自担风险！'],
  ['Makhleb has given me powers of destruction.', '马科列布赐予了我毁灭之力。'], ['No maze can contain me.', '没有迷宫困得住我。'],
  ['My mother, she was a queen.', '我的母亲曾是一位女王。'],
  ['There is no escape!', '无处可逃！'], ['You cannot escape me!', '你逃不出我的手掌心！'],
  ['You shall die!', '你必死无疑！'], ['I will kill you!', '我会杀了你！'],
  ['You will pay for this!', '你会为此付出代价！'], ['This is the end!', '一切到此为止！'],
  ['I will have your head!', '我要砍下你的头！'], ['Your death is certain!', '你必死无疑！'],
  ['You are mine!', '你是我的了！'], ['You cannot stop me!', '你阻止不了我！'],
  ['Be careful!', '小心！'], ['Watch out!', '当心！'], ['Look out!', '小心！'],
  ["I'll never leave you.", '我永远不会离开你。'], ["I'll never let you go.", '我绝不会放你走。'],
  ['Did all the warriors here go to shield school or something?', '这里的战士是不是都上过盾牌学校？'],
  ['So, why is that serpent talking?', '那条蛇怎么会说话？'],
  ["What sort of name is 'naga' anyway? They're not even good at nagging.", '娜迦这名字到底是什么意思？它们又不擅长唠叨。'],
  ["At least there aren't any garudas. I hate garudas.", '至少这里没有迦楼罗。我讨厌迦楼罗。'],
  ["You'd think there'd be more pits. I haven't seen any.", '我还以为这里会有更多坑洞呢，一个都没看见。'],
  ["I'm sick of this place. Or maybe that's poison...", '我受够这个地方了。又或者是中毒了……'],
  ['I hate mutated serpents.', '我讨厌变异蛇类。'],
  ["So, nagas are stealthy? Don't make me laugh.", '娜迦很擅长潜行？别逗我笑了。'],
  ["I wish they'd hurry up and stop blocking the corridors.", '真希望他们快点让开，别再堵着走廊了。'],
  ['Man, snails must be faster than these guys.', '天哪，蜗牛肯定都比这些家伙快。'],
  ['How does a snake shoot lightning, anyway?', '蛇到底是怎么射出闪电的？'],
  ["First nagas, now salamanders. What's next, crocodiles with mirrors on their heads?", '先是娜迦，现在又是火蜥蜴。接下来是什么，头上顶着镜子的鳄鱼吗？'],
  ['The Vaults? They should\'ve called it the Dumps.', '宝库？我看叫垃圾场更合适。'],
  ["Don't bother, there's only junk at the bottom.", '别费劲了，底下只有垃圾。'],
  ['I asked the warden where the rune was. She slammed the door in my face.', '我问典狱长符文在哪儿，她竟把门摔在我脸上。'],
  ["I don't remember getting an invitation to a convocation.", '我不记得自己收到过召集令啊。'],
  ["Who designed this place? It's just a bunch of weird little rooms stuck together.", '这地方是谁设计的？简直就是一堆奇怪的小房间拼在一起。'],
  ['This is an awful lot of space just to hold some junk.', '为了放点破烂，居然占了这么大地方。'],
  ['I saw some yaktaurs earlier, but I bolted.', '我刚才看到几个半人马，但立刻就逃了。'],
  ['I saw a dragon earlier, but I didn\'t get too close - it seemed pretty mercurial.', '我刚才看到一条龙，但没敢靠近——它看起来喜怒无常。'],
  ["Why are there poltergeists guarding this place, but not the Crypt?", '为什么是骚灵守着这里，而不是守墓地？'],
  ['Zombies are pretty boring.', '僵尸真无聊。'], ['Man, I can\'t wait until I find the rune.', '我等不及要找到符文了。'],
  ['They must\'ve been making zombies for centuries to fill this place.', '他们一定花了几百年制造僵尸，才把这里填满。'],
  ['My neck hurts.', '我脖子疼。'], ['Is it cursed, or does it curse? I can never tell.', '它是被诅咒了，还是会诅咒别人？我总是分不清。'],
  ['Curse skulls, curse toes... What next?', '诅咒之颅、诅咒之趾……接下来呢？'],
  ['This isn\'t even all that spooky.', '这里也没那么吓人。'], ['This place is pretty cryptic.', '这地方真够神秘的。'],
  ['Skeletons give me the creeps.', '骷髅让我毛骨悚然。'], ['I hate skeletons.', '我讨厌骷髅。'],
  ['I hate draugr.', '我讨厌尸鬼。'], ['I hate zombies.', '我讨厌僵尸。'], ['I hate vampires.', '我讨厌吸血鬼。'],
  ['That ghoul gave me heartburn.', '那个食尸鬼害我胃灼热。'], ["What sort of name is 'necrophage', anyway?", '死灵吞噬者这名字到底是什么意思？'],
  ['Where are all the doors?', '门都去哪儿了？'], ['You know, I thought there\'d be more coffins in a crypt...', '我还以为墓穴里会有更多棺材呢……'],
  ['Have you seen a sarcophagus full of treasure around? Me neither.', '你看见附近有装满财宝的石棺吗？我也没看见。'],
  ['I just hope the loot isn\'t guarded by liches. I hate liches.', '但愿战利品不是由巫妖看守的。我讨厌巫妖。'],
  ['That mummy wasn\'t so great.', '那具木乃伊也没多厉害。'],
  ['This place has the same junk as everywhere else. I hate that.', '这里的破烂和别处一样多，我讨厌这样。'],
  ['Why is it so quiet?', '为什么这么安静？'], ['So much for the uneasy undead.', '还说什么令人不安的亡灵呢。'],
  ['They don\'t shamble much, do they? I hate that.', '它们好像不怎么蹒跚呢，真讨厌。'], ['They don\'t even play music.', '它们甚至都不放音乐。'],
  ['Some mausoleum.', '这算什么陵墓。'], ['I saw a sphinx earlier. I hate that.', '我刚才看到一只斯芬克斯，真讨厌。'],
  ['The Crypt, the Tomb, what\'s next? The Coffin?', '墓穴、陵墓，接下来是什么？棺材吗？'],
  ['All these vampires have me hopping mad!', '这些吸血鬼把我气疯了！'],
  ['I hate revenants, but I forget why! And I hate that, too!', '我讨厌亡魂，可我忘了为什么！这也让我讨厌！'],
  ['I got a splinter from a draugr. I hate that.', '我被尸鬼扎了根刺，真讨厌。'],
  ['But I don\'t want to have to go deeper!', '可我不想再往深处走了！'], ["What does 'eldritch' mean, anyway?", '“古怪恐怖”到底是什么意思？'],
  ['I keep hearing this weird shrieking in my head. I hate that.', '我脑子里一直听见奇怪的尖叫声，真讨厌。'],
  ['I\'ve never heard of a star cursing anything.', '我从没听说过星辰会诅咒什么东西。'],
  ['I\'ve never heard of a star spawning anything.', '我从没听说过星辰会孵化什么东西。'],
  ['I hate wrenching sensations.', '我讨厌那种撕扯般的感觉。'],
  ['What\'s so abyssal about tentacles and stars?', '触手和星星有什么深渊特色？'],
  ['Screaming refractions? What\'s next, yodelling boulders?', '尖叫的折射体？接下来是不是要有高歌的巨石？'],
  ['I saw a draconian who kept changing colours. Some people are so indecisive.', '我见过一条不停变颜色的龙人，有些人真是优柔寡断。'],
  ['How come everyone is wearing a cloak down here?', '为什么这里每个人都穿着斗篷？'],
  ['I offered a draconian some spare armour, but he said it didn\'t fit.', '我给一个龙人送了件多余的盔甲，可他说不合身。'],
  ['I keep feeling something staring at me. Is it you?', '我总觉得有什么东西在盯着我。是你吗？'],
  ['How do you make a golem out of electricity?', '怎么用电做出一个魔像？'], ["What's an 'Orb Guardian', anyway?", '“宝珠守卫”到底是什么？'],
  ['Orbs of fire, orbs of destruction, the Orb of Zot... what\'s with all the orbs?', '火焰法球、毁灭法球、佐特宝珠……怎么到处都是宝珠？'],
  ['I hate orbs.', '我讨厌法球。'], ['I hate clowns.', '我讨厌小丑。'], ['I hate draconians.', '我讨厌龙人。'],
  ['I hate purple.', '我讨厌紫色。'], ['Are they setting up a circus down here?', '他们是在这里开马戏团吗？'],
  ['This place probably doesn\'t see many tourists.', '这里大概没什么游客光顾。'],
  ['Oh, so that\'s what those runes are for!', '噢，原来那些符文是这么用的！'],
  ['Why do the walls change colour every floor? Did they keep running out of paint?', '为什么每层的墙都会变色？他们是不是老是把颜料用光？'],
  ['What\'s stopping the guards from just stealing the Orb themselves?', '守卫为什么不干脆自己把宝珠偷走？'],
  ['I hope I don\'t run into any orbs of ice down here!', '希望我不会在这里碰上冰之法球！'], ['Did you bring your rings of ice?', '你带冰之戒指了吗？'],
  ['The Orb of Power is here? Where are the others, then?', '力量宝珠在这里？那其他宝珠在哪儿？'],
  ['I saw some tasty-looking maize earlier, but it tried to eat me. I hate that.', '我刚才看到些看起来很好吃的玉米，可它居然想吃我，真讨厌。'],
  ['Thanks for carrying the Orb of Power for me.', '谢谢你替我拿着力量宝珠。'], ['Isn\'t that thing heavy? I could take a turn.', '那东西不重吗？我可以替你拿一会儿。'],
  ['Aren\'t you worried about radiation? You should put that down.', '你不担心辐射吗？你该把它放下。'], ['What are you going to do with that Orb?', '你打算拿那颗宝珠做什么？'],
  ['Don\'t you think the Orb of Power was down there for a reason?', '你不觉得力量宝珠被放在下面是有原因的吗？'],
  ['I heard that the world ends if you bring it to the surface.', '我听说你把它带到地面，世界就会毁灭。'], ['Someone is going to come looking for that Orb.', '会有人来找那颗宝珠的。'],
  ['Are you sure that\'s the real Orb, and not some cheap imitation?', '你确定那是真的宝珠，不是什么廉价仿品吗？'], ['You have the Orb. Was it worth it?', '你拿到宝珠了。值得吗？'],
  ['So much for spreading the word; you get punched in the face instead.', '说什么传播教义，结果反倒挨了一拳。'],
  ['This pamphlet doesn\'t say what the point to Recitation is.', '这本小册子没说宣读教义到底有什么用。'],
  ['I wanna be an adventurer, not a preacher!', '我想当冒险者，不想当传教士！'], ['What does Zin need our gold for, anyway?', '辛到底要我们的金币做什么？'],
  ['Something seems a little bit odd about a God who wants to be paid.', '一个神明居然想收钱，这听起来有点奇怪。'],
  ['I\'ve got two hundred gold pieces. Is that enough to cure these mutations?', '我有两百枚金币，够治好这些变异吗？'], ['Didn\'t you like your horns?', '你不喜欢自己的角吗？'],
  ['Wouldn\'t you get more for your money with Gozag?', '信哥萨戈的话，你的钱不是能发挥更大作用吗？'], ['I hate demons.', '我讨厌恶魔。'], ['I hate books.', '我讨厌书。'],
  ['I hate spells.', '我讨厌法术。'], ['I hate magic.', '我讨厌魔法。'], ['I hate the gods.', '我讨厌诸神。'],
  ['I hate this place.', '我讨厌这个地方。'], ['I hate you, too.', '我也讨厌你。'], ['My feet hurt.', '我的脚好疼。'],
  ['My hands hurt, too.', '我的手也疼。'], ['I hate skeletons.', '我讨厌骷髅。'], ['I hate vampires.', '我讨厌吸血鬼。'],
  ['Help!', '救命！'], ["I'm losing control!", '我快控制不住自己了！'], ['Yeah!', '耶！'],
  ['I will not fail!', '我绝不会失败！'], ['This cannot be!', '这不可能！'],
  ['Impossible!', '不可能！'], ['How dare you!', '你好大的胆子！'], ['What are you doing?', '你在做什么？'],
  ['Go away!', '滚开！'], ['Help me!', '救救我！'], ['Do not resist!', '不要反抗！'],
  ['I am the angel of ZOT!!!', '我是佐特的天使！！！'],
  ['Only death can liberate you!', '唯有死亡才能让你解脱！'],
  ["You'll know eternity soon.", '你很快就会知道什么是永恒。'],
  ["You're disturbing me! I'll have to kill you!", '你打扰到我了！看来我得杀了你！'],
  ['Why did you come here?', '你为什么要来这里？'],
  ["I'm really upset.", '我真的很生气。'],
  ['I hate your company.', '我讨厌你待在这儿。'],
  ["I don't like beings like you!", '我不喜欢你这种家伙！'],
  ["Stop bothering me, or I'll kill you!", '别再烦我，否则我就杀了你！'],
  ['You are a ghastly nuisance!', '你真是烦死人了！'],
  ['I believe in me!', '我相信我自己！'],
  ['You need a new perspective.', '你该换个角度看世界。'],
  ['You will soon be helpless to avoid my power.', '你很快就会无力抵挡我的力量。'],
  ['When I snap my fingers, you will think you are a chicken.', '我打个响指，你就会以为自己是只鸡。'],
  ["It's dangerous to adventure alone.", '独自冒险很危险。'],
  ["If I can't kill you now, I'll help my descendant do it later.", '如果我现在杀不了你，我会让我后代以后替我动手。'],
  ["I'll give you a battle you'll never forget!", '我会让你经历一场永生难忘的战斗！'],
  ["I'm committing your attacks to memory.", '我正在把你的招式记下来。'],
  ['Try to look on the bright side. Your death will help put my children through school.', '往好处想，你的死能让我的孩子上学。'],
  ["Bounty hunting has been great, but I can't wait to retire.", '赏金猎人的日子不错，但我已经迫不及待想退休了。'],
  ['My wife will appreciate not having to wash blood out of my clothes anymore.', '我妻子会很高兴再也不用洗掉我衣服上的血了。'],
  ['Nothing can help you.', '没人能救得了你。'], ['Death is my middle name!', '死亡就是我的代名词！'],
  ["I've slain countless dragons!", '我杀过数不清的龙！'],
  ['Let me show you how many colours things can be!', '让我告诉你，万物能有多少种颜色！'],
  ['Beogh has given me so many different colours to drink.', '比欧弗赐给我好多种颜色，让我喝个够。'],
  ["I was weak before I became an orc, but now I'm strong. And I'll get stronger.", '变成兽人之前我很弱，现在我很强，而且还会更强。'],
  ["Everything's been so different since that missionary gave me these suspenders.", '自从那个传教士送了我这副吊带，一切都不一样了。'],
  ['Such pretty colours everywhere...', '到处都是好漂亮的颜色……'],
  ["What are you like inside? I'll break you open and find out!", '你里面是什么样的？把你掰开就知道了！'],
  ["It's all true! You just have to believe!", '全都是真的！你只要相信就行！'],
  ['Look beyond the surface! Nothing is what it seems!', '别只看表面！没有一样东西像看起来那么简单！'],
  ["I'll make you see things how they really are!", '我要让你看清万物的真面目！'],
  ["There's so much colour in the world. Let me show it to you.", '这世界有那么多颜色，让我指给你看。'],
  ['The problem is, you see everything in terms of black and white.', '问题就在于，你看什么都只有黑和白。'],
  ['Things are no longer grey! Not since my great insight!', '一切都不再是灰色的了！自从我顿悟之后就不是了！'],
])
const dialogueVerbs = new Map([
  ['says', '说道'], ['very coldly says', '冷冷地说'], ['shouts', '大喊'], ['yells', '大叫'],
  ['roars', '咆哮'], ['screams', '尖叫'], ['snarls', '低吼'], ['gurgles', '咕噜着说'],
  ['trumpets', '高声喊道'], ['sneers', '冷笑着说'], ['asks', '问道'], ['whispers', '低语'], ['giggles', '咯咯笑着说'],
  ['mutters', '嘟囔道'], ['susurrates', '窃窃私语'], ['cries', '喊道'], ['cries out', '高喊'],
  ['calls', '喊道'], ['calls out', '高喊'], ['begs', '哀求道'], ['pleads', '恳求道'],
  ['exclaims', '喊道'], ['screeches', '尖叫道'], ['wails', '哀号道'], ['shrieks', '尖声喊道'],
  ['howls', '嚎叫道'], ['mumbles', '含糊地说'], ['supplicates', '哀求道'], ['supplicates abjectly', '卑微地哀求道'],
  ['sighs', '叹息道'], ['muses', '沉吟道'], ['rasps', '沙哑地说'], ['sings', '唱道'], ['growls', '低吼道'],
  ['wonders', '疑惑道'], ['boasts', '吹嘘道'], ['moans', '呻吟道'], ['threatens', '威胁道'],
  ['whines', '哀声说道'], ['bellows', '吼道'], ['grumbles', '抱怨道'],
  ['barks', '厉声喝道'], ['booms', '洪声说道'], ['brags', '吹嘘道'], ['breathes', '轻声说道'],
  ['cackles', '咯咯笑道'], ['caws', '嘎嘎叫道'], ['chants', '吟唱道'], ['cheerfully says', '高兴地说'],
  ['claims', '声称'], ['complains', '抱怨道'], ['cowers and screams', '缩着身子尖叫'], ['declares', '宣称'],
  ['despairs', '绝望地喊道'], ['dodges and says', '闪身说道'], ['ducks and says', '低头躲闪着说'],
  ['flexes and says', '绷起肌肉说道'], ['frowns', '皱眉说道'], ['gasps', '喘着气说道'],
  ['gibbers softly', '低声胡言乱语'], ['grins and says', '咧嘴笑着说'], ['grins wickedly and says', '坏笑着说'],
  ['grins', '咧嘴笑道'], ['groans', '呻吟道'], ['grunts', '哼道'], ['hisses', '嘶声说道'],
  ['innocently whispers', '天真地低语'], ['laughs', '笑道'], ['makes a face at you and exclaims', '冲你做了个鬼脸，喊道'],
  ['ponders', '沉思道'], ['presages', '预言道'], ['promises', '保证道'], ['proudly claims', '自豪地宣称'],
  ['queries', '问道'], ['raves', '狂言道'], ['remarks', '说道'], ['reminisces', '回忆道'], ['rumbles', '闷声说道'],
  ['says happily', '高兴地说'], ['says in a calm gravelly voice', '用平静而沙哑的声音说'],
  ['says regretfully', '遗憾地说'], ['says very slowly', '慢吞吞地说'], ['says with laughter', '笑着说'],
  ['scoffs', '嗤笑道'], ['screams in a voice full of rage', '怒不可遏地尖叫'], ['screams in joy', '高兴地尖叫'],
  ['shouts triumpantly', '得意地大喊'], ['shouts triumphantly', '得意地大喊'], ['shouts wrathfully', '愤怒地大喊'],
  ['sighs and says', '叹了口气说道'], ['sings off-key', '跑着调唱道'], ['smirks at the air and says', '对着空气得意地一笑，说道'],
  ['sobs', '抽泣道'], ['squints and says', '眯起眼睛说道'], ['squints and screams', '眯起眼睛尖叫'],
  ['squints, then shrugs and mutters', '眯了眯眼，接着耸耸肩嘟囔道'], ['states', '说道'], ['tells you', '对你说'],
  ['twaddles', '唠叨道'], ['utters an oath', '咒骂道'], ['utters', '说道'], ['warns', '警告道'], ['wonders wistfully', '怅然地问道'],
  ['points at you and yells', '指着你大叫'], ['affirms to himself', '对自己肯定地说'],
  ['whispers to himself', '对自己低语'], ['mutters to himself', '自言自语道'], ['boasts with wailing echoes', '夸耀道，声音带着哀号般的回响'],
  ['bows and submits to you', '向你鞠躬投降。'], ['squints around', '眯着眼四下张望。'],
  ['eyes you carefully', '仔细端详着你。'], ['winks at you and says', '朝你眨眨眼，说道'],
  ['frowns at you and says', '对着你皱起眉头，说道'], ['smirks', '得意地一笑。'],
  ['points at you', '指着你。'], ['looks you up and down', '上下打量着你。'], ['shudders', '打了个哆嗦。'],
  ['fumbles a card and drops it', '手一滑，掉了一张牌。'],
])
for (const pronoun of ['his', 'her', 'its', 'their']) {
  dialogueVerbs.set(`gasps with ${pronoun} dying breath`, '弥留之际喘息道')
  dialogueVerbs.set(`gasps with ${pronoun} last breath`, '用最后一口气说道')
  dialogueVerbs.set(`throws up ${pronoun} hands and says`, '举起双手说道')
  dialogueVerbs.set(`covers ${pronoun} ears`, '捂住耳朵。')
  dialogueVerbs.set(`shakes ${pronoun} head, saying`, '摇摇头说道')
  dialogueVerbs.set(`shakes ${pronoun} head sadly`, '悲伤地摇头说道')
  dialogueVerbs.set(`looks down at ${pronoun} mortal wounds and cries`, '低头看着致命伤，喊道')
  dialogueVerbs.set(`holds ${pronoun} sides and says`, '捂着肚子说道')
}

let proseRequest: Promise<void> | undefined
export function requestProseDictionary() {
  if (lang !== 'zh' || proseRequest) return
  proseRequest = import('./describe').then(({ loadDescript }) => loadDescript()).then(() => {
    translationRevision++
    cache.clear()
    if (lang === 'zh' && typeof window !== 'undefined') window.dispatchEvent(new Event(LANG_CHANGED_EVENT))
  }, error => console.warn('Could not load Chinese descriptions.', error))
}
for (const reflexive of ['herself', 'itself', 'themself', 'themselves']) {
  for (const verb of ['affirms', 'whispers', 'mutters']) {
    dialogueVerbs.set(`${verb} to ${reflexive}`, dialogueVerbs.get(`${verb} to himself`)!)
  }
}
const speechCards = new Map([
  ['Degeneration', '退化'], ['the Orb', '法球'], ['Pain', '痛苦'], ['the Storm', '风暴'], ['Vitriol', '强酸'],
  ['Wild Magic', '狂野魔法'], ['the Cloud', '云雾'], ['the Elixir', '灵药'], ['Exile', '放逐'], ['the Tomb', '坟墓'],
  ['Velocity', '速度'], ['the Dance', '舞蹈'], ['the Elements', '元素'], ['the Illusion', '幻象'], ['the Pentagram', '五芒星'],
  ['the Rangers', '游侠'], ['the Swarm', '虫群'], ['the Swine', '猪'], ['Torment', '折磨'], ['the Wraith', '怨灵'], ['Wrath', '神怒'],
])
for (const [card, zh] of speechCards) dialogueVerbs.set(`draws ${card}`, `抽出了「${zh}」牌。`)
const monsterSpeech = new RegExp(
  String.raw`^(.+?)\s+(${[...dialogueVerbs.keys()].sort((a, b) => b.length - a.length).join('|')})(\s+(?:(?:at|to) )?(?:you|the player))?[,.:]?\s+"([^"\r\n]+)"$`,
)
function monsterLogEntry(table: Record<string, string> | undefined, key: string): string | undefined {
  return table && Object.hasOwn(table, key) ? table[key] : undefined
}

/** Fixed engine dialogue requires both a known speaker and an exact quote. */
export function translateMonsterSpeech(line: string): string | null {
  if (!isZh() || !matcher) return null
  const speech = monsterSpeech.exec(line)
  if (!speech) return null
  const [, subject, verb, recipient, quote] = speech
  if (/^(?:you|it|he|she|they|something)$/i.test(subject)) return null
  const copy = monsterDialogue.get(quote) ?? monsterLogEntry(monsterLog?.quotes, quote)
  const speaker = copy && (translateCombatActor(subject) ?? (/^[A-Z][a-z]{2,24}$/.test(subject) ? subject : null))
  if (!speaker) return null
  const action = dialogueVerbs.get(verb)!
  return `${speaker}${recipient ? '对你' : ''}${action}${action.endsWith('。') ? '' : '：'}“${copy}”`
}

function translateMonsterEffect(line: string): string | null {
  const fixed = monsterLogEntry(monsterLog?.effects, line)
  if (fixed) return fixed
  if (!/[.!?]$/.test(line)) return null
  const words = line.split(' ')
  for (let i = 1; i < words.length; i++) {
    const effect = monsterLogEntry(monsterLog?.actorEffects, words.slice(i).join(' '))
    if (!effect) continue
    const actor = translateCombatActor(words.slice(0, i).join(' '))
    if (actor) return actor + effect
  }
  return null
}

function effectTarget(raw: string): string {
  const clause = /^(.*?)(?:\s+(but does no damage|terribly))?$/.exec(raw)!
  const target = translateCapture(clause[1])
  return target + (clause[2] === 'but does no damage' ? '，但没有造成伤害' : clause[2] === 'terribly' ? '，使其严重受创' : '')
}

function encounterName(raw: string): string {
  const count = /^(\d+) ([a-z][a-z -]+)$/.exec(raw)
  if (!count) return translateCapture(raw)
  const plural = count[2]
  const candidates = [plural, plural.replace(/ies$/, 'y'), plural.replace(/ves$/, 'f'), plural.replace(/es$/, ''), plural.replace(/s$/, '')]
  for (const candidate of new Set(candidates)) {
    const name = translateCapture(candidate)
    if (name !== candidate) return `${count[1]} 个${name}`
  }
  return raw
}

const floorNumbers = new Map([
  ['one', '1'], ['two', '2'], ['three', '3'], ['four', '4'], ['five', '5'],
  ['six', '6'], ['seven', '7'], ['eight', '8'], ['nine', '9'], ['ten', '10'],
])

export function floorObject(raw: string): string {
  if (!matcher) return raw
  const bare = raw.replace(/^(?:an?|the)\s+/, '')
  const raceTag = /^(.*?)\s+\(([^()]+)\)\s+(corpse|skeleton|zombie|simulacrum)$/i.exec(bare)
  if (raceTag) {
    const subject = raceTag[1]
    const form = raceTag[3].toLowerCase()
    const translated = form === 'corpse' ? '尸体' : form === 'skeleton' ? '骷髅' : form === 'zombie' ? '僵尸' : '冰雕复制体'
    if (/^(?:a|an)$/i.test(subject)) return `一具${translated}`
    return `${translateCapture(subject)}的${translated}`
  }
  // These phrases expose only an appearance or a generated label, not an ID.
  const label = /^scroll labelled (.+)$/.exec(bare)
  if (label) return `标签为「${label[1]}」的卷轴`
  const parchment = /^parchment of (.+)$/.exec(bare)
  if (parchment) return `「${translateCapture(parchment[1])}」羊皮纸`
  const parts = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten) (items?|gold pieces?|flux baubles?|(?:stone )?(?:stairs|staircases?)(?: leading (?:up|down))?)$/.exec(bare)
  if (parts) {
    const n = floorNumbers.get(parts[1]) ?? parts[1]
    if (parts[2].startsWith('item')) return `${n} 件物品`
    if (parts[2].startsWith('gold')) return `${n} 枚金币`
    if (parts[2].startsWith('flux bauble')) return `${n} 个通量饰物`
    const direction = parts[2].endsWith(' down') ? '向下的' : parts[2].endsWith(' up') ? '向上的' : ''
    return `${n} 段${direction}${parts[2].startsWith('stone ') ? '石' : ''}楼梯`
  }
  const body = /^(.+) (corpse|skeleton)$/.exec(bare)
  if (body) return `${translateCapture(body[1])}的${body[2] === 'corpse' ? '尸体' : '骸骨'}`
  const item = translateItem(matcher, raw)
  if (item && item !== raw) return item
  return translateCapture(raw)
}

const combatVerbs = Object.keys(VERB_ZH).sort((a, b) => b.length - a.length).join('|')
// Consume the article first so "The zap hits …" uses "zap" as the subject.
const combatLine = new RegExp(
  `^((?:(?:[Tt]he|[Aa]n?)\\s+)?\\S.*?)\\s+(?:(barely|closely|completely)\\s+)?(${combatVerbs})\\s+(.+?)(,?\\s+but (?:does|do) no damage)?([.!]+)$`,
)

export function translateCombatActor(raw: string): string | null {
  if (/^(?:the )?zombie hands$/i.test(raw)) return '僵尸之手'
  if (/^your grab$/i.test(raw)) return '你的擒抱'
  const translated = translateCapture(raw)
  return /\p{Script=Han}/u.test(translated) && (
    /^.+['’]s ghost$/.test(raw) || !/[A-Za-z]/.test(translated.replace(/「[^」]*」/g, ''))
  ) ? translated : null
}

/** Match only when both actors and any named weapon can be resolved. */
function translateCombat(plain: string): string | null {
  if (splitSentences(plain).length > 1) return null
  const match = combatLine.exec(plain.replace(/\n[ \t]*/g, ' '))
  if (!match) return null
  const [, subject, adverb, verb, targetClause, noDamage, punctuation] = match
  const actor = translateCombatActor(subject)
  const resolved = (name: string): boolean =>
    /[\u3400-\u9fff]/.test(name) && !/[A-Za-z]/.test(name.replace(/「[^」]*」/g, ''))
  // An engine-generated ally name can be opaque. Allow a single proper name
  // for an unarmed hit/miss when the other actor is recognized.
  const armed = /^(.+?) with (?:(?:its|their|his|her|your) )?(.+)$/.exec(targetClause)
  const namedActor = !armed && /^(?:hits|misses)$/.test(verb) && /^[A-Z][a-z]+$/.test(subject) ? subject : null
  const attacker = actor ?? namedActor
  const defender = translateCombatActor(armed?.[1] ?? targetClause)
  if (!attacker || !defender) return null
  if (!armed) return combatBody(attacker, defender, verb, adverb, !!noDamage, punctuation)
  if (!matcher) return null
  const weapon = translateItem(matcher, armed[2])
  if (!weapon || !resolved(weapon)) return null
  return combatBody(`${attacker}用${weapon}`, defender, verb, adverb, !!noDamage, punctuation)
}

function combatBody(actor: string, target: string, verb: string, adverb: string | undefined,
  noDamage: boolean, punct: string): string {
  let body: string
  if (verb.startsWith('miss')) {
    body = adverb === 'barely' ? `${actor}险些击中${target}`
      : adverb === 'closely' ? `${actor}差一点就击中${target}`
        : adverb === 'completely' ? `${actor}完全没有击中${target}`
          : `${actor}没有击中${target}`
  } else {
    const manner = adverb === 'barely' ? '勉强' : adverb === 'completely' ? '完全' : ''
    body = `${actor}${manner}${VERB_ZH[verb] ?? verb}${target}`
  }
  if (noDamage) body += '，但没有造成伤害'
  return body + punct.replace(/!/g, '！').replace(/\./g, '。')
}

/** "Aim: a goblin, wielding a +0 dagger (moderately wounded, 100% to hit)". */
export function translateAimLine(plain: string): string | null {
  const m = /^(Aim|Confirm quaff):\s*(.+)$/.exec(plain)
  if (!m) return null
  let core = m[2].trim()
  let status: string[] = []
  const paren = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(core)
  if (paren) {
    core = paren[1]
    status = paren[2].split(',').map((s) => s.trim()).filter(Boolean)
  }
  const parts = core.split(/,\s*/)
  const head = translateCapture(parts[0])
  const extras = parts.slice(1).map((p) => translateCapture(p))
  let out = `${m[1] === 'Aim' ? '瞄准' : '确认饮用'}：${head}${extras.length ? '，' + extras.join('，') : ''}`
  const st = status.map(translateStatusWord)
  if (st.length) out += `（${st.join('，')}）`
  return out
}

/** "Dungeon:1" → "地牢:1"; numbers and already-Chinese values pass through. */
export function translatePlaceValue(tail: string): string {
  if (!isZh()) return tail
  const branch = branchPlaceZh(tail)
  if (branch) return branch
  if (!matcher) return tail
  const m = /^([A-Za-z][A-Za-z' -]*?)((?::\d+)+)?$/.exec(tail.trim())
  if (!m) return tail
  const name = m[1].trim()
  const depth = m[2] ?? ''
  const hit = matcher.exact.get(name) ?? matcher.exact.get(name.replace(/^(?:the|a|an) /i, ''))
  return hit ? hit + depth : tail
}

/** Long English prose that maps 1:1 to a database entry (species blurbs). */
let proseLookup: ((text: string) => string | null) | null = null

export function setProseLookup(fn: (text: string) => string | null): void {
  proseLookup = fn
  cache.clear()
  translationRevision++
}

function splitSentences(text: string): string[] {
  // Hard-wrapped log lines arrive with embedded newlines; treat them as spaces
  // so a sentence split across two lines is still translated as one unit.
  const flat = text.replace(/\n/g, ' ')
  const out: string[] = []
  const re = /[.!?]\s+(?=[<A-Z0-9"“'])|\sx\d+;\s+(?=[A-Z])/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(flat))) {
    // Keep the whitespace that follows the punctuation so joining untouched
    // English sentences cannot glue them together ("A.B").
    const end = m.index + m[0].length
    out.push(m[0].startsWith(' x') ? flat.slice(last, flat.indexOf(';', m.index)) : flat.slice(last, end))
    last = end
  }
  out.push(flat.slice(last))
  return out.filter((p) => p.length > 0)
}

const OUTER_COLOR_TAG = /^((?:<(?:bg:)?[a-z]+>)+)([^<>]+)((?:<\/?(?:bg:)?[a-z]+>)*)$/i

/** One attempt, no cache: used for a whole line and for each of its sentences. */
function translateOne(text: string): string | null {
  const raw = text.trim()
  const ashenzari = /^Ashenzari invites you to chain yourself with knowledge of ([\s\S]+)\.$/.exec(raw.replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, ''))
  if (ashenzari) {
    const skills = ashenzari[1].split(/,\s*|\s+and\s+/).map(skill => {
      if (skill === 'Melee Combat') return '近战战斗'
      if (skill === 'Fighting') return '格斗'
      if (skill === 'Spellcasting') return '施法'
      const translated = matcher!.exact.get(skill)
      if (translated && translated !== skill) return translated
      const capability = matcher!.exact.get(`${skill} skill`)
      return capability && capability !== `${skill} skill` ? capability.replace(/能力$/, '') : skill
    })
    if (skills.every(skill => !/[A-Za-z]/.test(skill))) {
      const joined = skills.length > 1 ? `${skills.slice(0, -1).join('、')}与${skills.at(-1)}` : skills[0]
      return `艾申札利邀请你以${joined}的知识束缚自己。`
    }
  }
  const outer = OUTER_COLOR_TAG.exec(raw)
  if (outer) {
    const exactTagged = matcher?.exact.get(raw)
    if (exactTagged) return exactTagged
    const inner = translateOnePlain(outer[2])
    if (inner != null) return `${outer[1]}${inner}${outer[3]}`
    return null
  }
  return translateOnePlain(raw)
}

function translateOnePlain(text: string): string | null {
  const line = text.trim()
  if (line === `"Hmm... If I were the Orb of Zot, I'd be down here."` || line === `Hmm... If I were the Orb of Zot, I'd be down here.`) return '“唔……如果我是佐特宝珠，我也会待在这下面。”'
  const iceThorns = /^(Thorns of ice sprout around|The ice thorns skewer) (.+?)( but do no damage)?([.!])$/.exec(line)
  if (iceThorns) {
    const target = translateCombatActor(iceThorns[2])
    if (!target) return null
    const effect = iceThorns[1] === 'Thorns of ice sprout around' ? `${target}周围长出了冰棘` : `冰棘刺中了${target}`
    return effect + (iceThorns[3] ? '，但没有造成伤害' : '') + (iceThorns[4] === '!' ? '！' : '。')
  }
  if (/^The air around you briefly surges with heat, but it (?:quickly )?dissipates\.$/.test(line)) {
    return `你周围的空气骤然一热，但热浪${line.includes('quickly') ? '很快' : ''}消散了。`
  }
  const speech = translateMonsterSpeech(line)
  if (speech) return speech
  const dismount = /^You dismount your ([^.!?]+)\.([!?]?)$/i.exec(line)
  if (dismount) return `你从${translateCapture(`your ${dismount[1]}`)}身上下来。`.replace(/。。$/, '。').replace(/。([!?])$/, '！')
  const petCombat = /^(Your [^.!?]+?)\s+(?:(barely|closely|completely)\s+)?(bites|hits|misses|claws|pecks|stings|poisons|burns|freezes)\s+((?:the|an?|your)\s+[^.!?]+?)(,?\s+but (?:does|do) no damage)?([.!]+)$/i.exec(line)
  if (petCombat) {
    const actor = translateCombatActor(petCombat[1])
    const target = translateCombatActor(petCombat[4])
    if (actor && target) {
      return combatBody(actor, target, petCombat[3].toLowerCase(), petCombat[2]?.toLowerCase(), !!petCombat[5], petCombat[6])
    }
  }
  const waterSplash = /^([^.!?]+) splashes around in the water([.!]+)$/i.exec(line)
  if (waterSplash) return `${translateCapture(waterSplash[1])}在水中扑腾。`.replace(/。+$/, waterSplash[2].includes('!') ? '！' : '。')
  const partlyExplored = /^Partly explored, (.+)\.$/.exec(line)
  if (partlyExplored) {
    const reasons: Record<string, string> = {
      "can't reach some places": '有些地方无法到达',
      'cannot reach some places': '有些地方无法到达',
      'unopened door': '有未打开的门',
      'unopened doors': '有未打开的门',
      items: '有物品未拾取', monsters: '还有怪物',
    }
    const clauses = partlyExplored[1].split(/,\s*/)
    if (clauses.every(clause => reasons[clause])) return `探索未完成：${clauses.map(clause => reasons[clause]).join('，')}。`
  }
  const seed = /^Game seed: (\d+)(?: \((custom seed|classic levelgen)\))?$/.exec(line)
  if (seed) {
    const mode = seed[2] === 'custom seed' ? '（自定义种子）' : seed[2] === 'classic levelgen' ? '（经典地图生成）' : ''
    return `游戏种子：${seed[1]}${mode}`
  }
  const exact = explorationCopy.get(line)
  if (exact) return exact
  const sewerPortal = /^There is an entrance to a sewer on this level\. Hurry and find it before the portal rusts away!$/.exec(line)
  if (sewerPortal) return '本层有一处下水道入口。趁传送门消失前赶快找到它！'
  const stairs = /^You (fly|slide|climb) (up|down)wards\.$/.exec(line)
  if (stairs) return `你向${stairs[2] === 'up' ? '上' : '下'}${stairs[1] === 'fly' ? '飞去' : stairs[1] === 'slide' ? '滑去' : '攀爬'}。`
  const gate = /^You (fly|go) (up|down) through the gate\.$/.exec(line)
  if (gate) return `你向${gate[2] === 'up' ? '上' : '下'}${gate[1] === 'fly' ? '飞越' : '穿过'}大门。`
  const stumble = /^In your confused state, you trip and fall (back )?(down the stairs|through the gate)\.$/.exec(line)
  if (stumble) {
    const destination = stumble[2] === 'down the stairs'
      ? (stumble[1] ? '摔回了楼下' : '摔下了楼梯')
      : (stumble[1] ? '摔回了门的另一边' : '跌过了大门')
    return `你在混乱中绊了一跤，${destination}。`
  }
  const shaft = /^You (fall|are sucked) into a shaft and drop (\d+) floors?!$/.exec(line)
  if (shaft) return `你${shaft[1] === 'fall' ? '掉进' : '被吸进'}竖井，坠落了 ${shaft[2]} 层！`
  const waypoint = /^Waypoint (\d+) (assigned to|re-assigned to|re-assigned from) (.+)\.$/.exec(line)
  if (waypoint) {
    if (waypoint[2] !== 're-assigned from') return `航点 ${waypoint[1]} 已${waypoint[2] === 're-assigned to' ? '重新' : ''}设在${translatePlaceValue(waypoint[3])}。`
    const ends = /^(.*?) to (.+)$/.exec(waypoint[3])
    if (ends) return `航点 ${waypoint[1]} 已从${translatePlaceValue(ends[1])}移至${translatePlaceValue(ends[2])}。`
  }
  if (line === 'Your wave of flame reaches its maximum intensity and dissipates.') return '你的火焰波达到最强后消散了。'
  const funeral = /^You hear the lone wailing of a (very )?distant funeral chant\.$/.exec(line)
  if (funeral) return `你听见${funeral[1] ? '极远处' : '远处'}传来孤零零的丧歌哀声。`
  const branchWelcome = /^Welcome (back )?to (?:the )?([^.!?]+)!$/.exec(line)
  if (branchWelcome) {
    const place = translatePlaceValue(branchWelcome[2])
    if (place !== branchWelcome[2] && /\p{Script=Han}/u.test(place)) return `欢迎${branchWelcome[1] ? '回到' : '来到'}${place}！`
  }
  const thrown = /^Throw: (\d+) darts? \((poison|curare|atropa|datura)\)$/.exec(line)
  if (thrown) {
    const coatings: Record<string, string> = { poison: '淬毒', curare: '箭毒', atropa: '颠茄', datura: '曼陀罗' }
    return `投掷：${coatings[thrown[2]]}飞镖 ×${thrown[1]}`
  }
  const batReturn = /^The (bat shimmers|bats swarm back together) and (.+) reappears in a puff of iridescent mist\.$/.exec(line)
  if (batReturn) {
    const subject = translateCapture(batReturn[2])
    if (subject !== batReturn[2]) return `${batReturn[1] === 'bat shimmers' ? '蝙蝠闪烁了一下' : '蝙蝠群重新聚在一起'}，${subject}在一团虹彩雾气中重新出现。`
  }
  const begins = /^(.+?) begins (.+)\.$/.exec(line)
  if (begins) {
    const actor = translateCapture(begins[1])
    const actions: Record<string, string> = {
      'carving another notch in his scythe': '开始在他的镰刀上再刻一道记号',
      'carving another notch in her scythe': '开始在她的镰刀上再刻一道记号',
    }
    if (actions[begins[2]]) return `${actor}${actions[begins[2]]}。`
  }
  const miscast = /^You miscast ([^.!?]+)\.$/.exec(line)
  if (miscast) return `你施放${translateCapture(miscast[1])}失败了。`
  const sporeRelease = /^([^.!?]+) releases? spores? (?:at|around|near) ([^.!?]+)\.?$/i.exec(line)
  if (sporeRelease) return `${translateCapture(sporeRelease[1])}向${translateCapture(sporeRelease[2])}释放了孢子。`
  const sporeCloud = /^([^.!?]+) is engulfed in a cloud of (?:dizzying|sleep-inducing|soporific) spores?\.?$/i.exec(line)
  if (sporeCloud) return `${translateCapture(sporeCloud[1])}被一团令人眩晕的孢子吞没了。`
  const sleepEffect = /^([^.!?]+) (?:falls|is sent) into a deep sleep\.?$/i.exec(line)
  if (sleepEffect) return `${translateCapture(sleepEffect[1])}陷入了沉睡。`
  const bloodyFeature = /^There is (.+?), spattered with blood here\.$/.exec(line)
  if (bloodyFeature) {
    const feature = featureName(bloodyFeature[1])
    if (feature) return `这里有${feature}，上面溅着血。`
  }
  const robinThrow = /^Robin throws (the (?:hob)?goblin) at you!$/.exec(line)
  if (robinThrow) return `罗宾把${translateCapture(robinThrow[1])}朝你扔了过来！`
  const skitter = /^([^.!?]+)'s many legs skitter( faintly)?\.$/.exec(line)
  if (skitter) return `${translateCapture(skitter[1])}的许多条腿快速移动，发出${skitter[2] ? '轻微的' : ''}窸窣声。`
  const curse = /^([^.!?]+) mutters an ancient curse at ([^.!?]+)\.$/.exec(line)
  if (curse) return `${translateCapture(curse[1])}低声念起古老的咒语，诅咒${translateCapture(curse[2])}。`
  const rangedHit = /^([^.!?]+) hits ([^.!?]+) from afar with (a [+-]\d+ [^.!?]+)\.$/.exec(line)
  if (rangedHit) return `${translateCapture(rangedHit[1])}用${floorObject(rangedHit[3])}从远处击中了${translateCapture(rangedHit[2])}。`
  const armour = /^(The .+?) is intact enough to wear\.$/.exec(line)
  if (armour) return `${floorObject(armour[1])}保存得足够完好，可以穿戴。`
  const magic = /^A flurry of magic pours from ([^.!?]+)'s injured body!$/.exec(line)
  if (magic) return `一股魔力从${translateCapture(magic[1])}受伤的身体里涌出！`
  const wings = /^([^.!?]+)'s wings beat fiercely\.$/.exec(line)
  if (wings) return `${translateCapture(wings[1])}猛烈地扇动翅膀。`
  const soul = /^([^.!?]+)'s soul is no longer bound\.$/.exec(line)
  if (soul) return `${translateCapture(soul[1])}的灵魂不再受束缚。`
  const reflect = /^You block ([^.!?]+) with your ([^.!?]+)\.\.\. and reflect it back!$/.exec(line)
  if (reflect) return `你用${floorObject(reflect[2])}挡住了${floorObject(reflect[1])}……并将其反射回去！`
  const shield = /^Your (\+\d+ [^.!?]+shield[^.!?]*) blocks ([^.!?]+)\.\.\. and reflects it back!$/.exec(line)
  if (shield) {
    const missile = shield[2] === 'the spray of wooden splinters' ? '飞溅的木屑' : floorObject(shield[2])
    return `你的${floorObject(shield[1])}挡住了${missile}……并将其反射回去！`
  }
  const divineAid = /^([^.!?]+) invokes the aid of its god against ([^.!?]+)\.$/.exec(line)
  if (divineAid) return `${translateCapture(divineAid[1])}祈求所信奉的神出手对付${translateCapture(divineAid[2])}。`
  const sensed = /^You sensed (\d+) shops\/portals\.$/.exec(line)
  if (sensed) return `你感知到 ${sensed[1]} 处商店或传送门。`
  const charges = /^([a-zA-Z] - )(an? wand of .+?) \((\d+)\) \(gained (\d+) charges?\)$/.exec(line)
  if (charges) return `${charges[1]}${floorObject(charges[2])}（${charges[3]} 次）（增加 ${charges[4]} 次充能）`
  const reassigned = /^([a-zA-Z] -> [a-zA-Z] - )(.+)$/.exec(line)
  if (reassigned) {
    const item = floorObject(reassigned[2])
    if (item !== reassigned[2]) return reassigned[1] + item
  }
  const namedState = /^([A-Z][a-z]+) (?:is (moderately wounded|heavily wounded|knocked back by the sudden gust)\.|(fires a harpoon shot at you)\.)$/.exec(line)
  if (namedState) {
    const states = new Map([['moderately wounded', '受了中伤。'], ['heavily wounded', '受了重伤。'], ['knocked back by the sudden gust', '被突如其来的狂风击退了。'], ['fires a harpoon shot at you', '朝你射出一支鱼叉。']])
    return translateCapture(namedState[1]) + states.get(namedState[2] ?? namedState[3])
  }
  const rootStrike = /^A root smacks ([^.!?]+) from below!$/.exec(line)
  if (rootStrike) return `一条树根从下方抽中了${translateCapture(rootStrike[1])}！`
  const golemCore = /^Your blazeheart golem's core (grows cold and it stops moving|flares to life once more)\.$/.exec(line)
  if (golemCore) return `${translateCapture('your blazeheart golem')}的核心${golemCore[1].startsWith('grows') ? '冷却了，它停止了动作' : '重新燃烧起来'}。`
  const beeAim = /^Your clockwork bee locks its sights upon ([^.!?]+)\.$/.exec(line)
  if (beeAim) return `${translateCapture('your clockwork bee')}锁定了${translateCapture(beeAim[1])}。`
  const flooded = /^Water floods into ([^.!?]+)'s lungs!$/.exec(line)
  if (flooded) return `水涌入了${translateCapture(flooded[1])}的肺里！`
  const wrath = /^([^.!?]+) calls down the wrath of (Makhleb|Beogh) upon you\.$/.exec(line)
  if (wrath) {
    const god = wrath[2] === 'Makhleb' ? '马科列布' : '比欧弗'
    return `${translateCapture(wrath[1])}召来${god}的怒火惩罚你。`
  }
  const prayer = /^([^.!?]+) (prays to|utters an invocation to|mumbles some strange prayers to) (Makhleb|Beogh)( against you)?\.$/.exec(line)
  if (prayer) {
    const god = prayer[3] === 'Makhleb' ? '马科列布' : '比欧弗'
    const subject = translateCapture(prayer[1])
    if (prayer[2] === 'mumbles some strange prayers to') {
      return `${subject}低声向${god}念起古怪的祷词${prayer[4] ? '来对付你' : ''}。`
    }
    return `${subject}向${god}${prayer[2] === 'prays to' ? '祈祷' : '发出祈请'}。`
  }
  const spire = /^Your lightning spire shoots out a bolt of lightning at ([^.!?]+)!$/.exec(line)
  if (spire) return `你的闪电塔朝${translateCapture(spire[1])}射出一道闪电！`
  const convulsions = /^([A-Z][a-z]+) convulses([.!]+)$/.exec(line)
  if (convulsions) return `${translateCapture(convulsions[1])}抽搐起来${convulsions[2].replace(/!/g, '！').replace(/\./g, '。')}`
  const spines = /^([^.!?]+) is struck by ([^.!?]+)'s spines\.$/.exec(line)
  if (spines) return `${translateCapture(spines[1])}被${translateCapture(spines[2])}的尖刺击中了。`
  const vigour = /^([^.!?]+) drains (your(?: [^.!?]+)?)(?:'s)? vigour!$/.exec(line)
  if (vigour) {
    const actor = vigour[1] === 'Something' ? '某个东西' : translateCapture(vigour[1])
    const target = vigour[2] === 'your' ? '你' : translateCapture(vigour[2].replace(/'s$/, ''))
    return `${actor}汲取了${target}的活力！`
  }
  const unravel = /^([^.!?]+)'s magical effects unravel!$/.exec(line)
  if (unravel) return `${translateCapture(unravel[1])}身上的魔法效果消散了！`
  const wearItem = /^You (start putting on|continue putting on|finish putting on|start taking off|continue taking off|finish taking off|continue removing|remove) (?:your|the|a|an) ([^.!?]+)\.$/.exec(line)
  if (wearItem) {
    const verb: Record<string, string> = {
      'start putting on': '开始穿',
      'continue putting on': '继续穿',
      'finish putting on': '穿戴好了',
      'start taking off': '开始脱下',
      'continue taking off': '继续脱下',
      'finish taking off': '脱下了',
      'continue removing': '继续脱',
      remove: '脱下了',
    }
    return `你${verb[wearItem[1]]}${floorObject(wearItem[2])}。`
  }
  const readScroll = /^As you read the (scroll (?:of|labelled) [^.!?]+), it crumbles to dust\.$/.exec(line)
  if (readScroll) return `你读完${floorObject(readScroll[1])}，它随即碎成了粉尘。`
  const smokeCorpse = /^([^.!?]+)'s corpse disappears in a puff of smoke!$/.exec(line)
  if (smokeCorpse) return `${translateCapture(smokeCorpse[1])}的尸体在一团烟雾中消失了！`
  const burned = /^You (burn|melt) ([^.!?]+) terribly([.!]+)$/.exec(line)
  if (burned) return `你${burned[1] === 'burn' ? '严重灼伤了' : '猛烈地熔化了'}${translateCapture(burned[2])}${burned[3].replace(/!/g, '！').replace(/\./g, '。')}`
  const comparison = /^You (?:open|hammer|flatten|pound) ([^.!?]+) like (?:a (pillowcase|gong|pancake)|an (anvil))(!+)$/.exec(line)
  if (comparison) {
    const target = translateCapture(comparison[1])
    const copies: Record<string, string> = { pillowcase: `你像扯开枕套一样撕开了${target}`, gong: `你像敲锣一样猛锤${target}`, pancake: `你把${target}拍得像煎饼一样扁`, anvil: `你像敲铁砧一样猛砸${target}` }
    return copies[comparison[2] ?? comparison[3]] + '！'.repeat(comparison[4].length)
  }
  const pounce = /^(.+?) pounces on ([^.!?]+)([.!]+)$/.exec(line)
  if (pounce && splitSentences(line).length === 1) return `${translateCapture(pounce[1])}猛扑向${translateCapture(pounce[2])}${pounce[3].replace(/!/g, '！').replace(/\./g, '。')}`
  const apparition = /^An? (\S+-headed hydra) appears\.$/.exec(line)
  if (apparition) return `${translateCapture(apparition[1])}出现了。`
  const dissipates = /^([^,.!?]+) dissipates\.$/.exec(line)
  const dissipating = dissipates && translateCombatActor(dissipates[1])
  if (dissipating) return `${dissipating}消散了。`
  for (const [suffix, zh] of combatEvents) {
    if (!line.endsWith(` ${suffix}`)) continue
    const name = line.slice(0, -suffix.length - 1)
    const subject = translateCapture(name)
    if (subject !== name) return subject + zh
  }
  if (/[.!]+$/.test(line) && splitSentences(line).length === 1) {
    for (const [prefix, zh] of attackEffects) {
      if (!line.startsWith(`${prefix} `)) continue
      const [, target, punctuation] = /^(.+?)([.!]+)$/.exec(line.slice(prefix.length + 1)) ?? []
      if (target) {
        return zh + effectTarget(target) + punctuation.replace(/!/g, '！').replace(/\./g, '。')
      }
    }
  }
  const steamCloud = /^(You are|You get) (engulfed in|in) a cloud of (scalding steam|steam)([.!])$/i.exec(line)
  if (steamCloud) {
    const punctuation = steamCloud[4] === '!' ? '！' : '。'
    return steamCloud[2].toLowerCase() === 'in'
      ? (steamCloud[3].toLowerCase() === 'steam' ? `你身处一团蒸汽中${punctuation}` : `你身处一团滚烫的蒸汽中${punctuation}`)
      : (steamCloud[3].toLowerCase() === 'steam' ? `你被一团蒸汽吞没了${punctuation}` : `你被一团滚烫的蒸汽吞没了${punctuation}`)
  }
  const breath = /^([^.!?]+) breathes (fire|flames|steam|metal splinters|dispelling energy|cold|poison|negative energy|lightning|frost) at ([^.!?]+)([.!]+)$/.exec(line)
  if (breath) {
    const effect: Record<string, string> = { fire: '火焰', flames: '火焰', steam: '蒸汽', 'metal splinters': '金属碎片', 'dispelling energy': '驱散能量', cold: '寒气', poison: '毒雾', 'negative energy': '负能量', lightning: '闪电', frost: '冰霜' }
    return `${translateCapture(breath[1])}朝${translateCapture(breath[3])}喷出${effect[breath[2]]}${breath[4].replace(/!/g, '！').replace(/\./g, '。')}`
  }
  const lightning = /^Lightning courses through (.+?)(!+)$/.exec(text.trim())
  if (lightning) return `闪电窜过${translateCapture(lightning[1])}${'！'.repeat(lightning[2].length)}`
  const reaction = /^(.+?) (vaporises!|looks drowsy\.\.\.|looks even sicker\.|looks more healthy\.|looks weaker\.)$/.exec(text.trim())
  if (reaction) {
    const subject = translateCapture(reaction[1])
    const reactions: Record<string, string> = { 'vaporises!': '蒸发了！', 'looks drowsy...': '看起来昏昏欲睡……', 'looks even sicker.': '看起来更虚弱了。', 'looks more healthy.': '看起来好些了。', 'looks weaker.': '看起来更弱了。' }
    if (subject !== reaction[1]) return subject + reactions[reaction[2]]
  }
  const burns = /^(.+?)[’']s fire resistance burns away\.$/.exec(text.trim())
  if (burns) return `${translateCapture(burns[1])}的火焰抗性被烧尽了。`
  const block = /^You block (.+?)[’']s attack\.$/.exec(text.trim())
  if (block) return `你挡住了${translateCapture(block[1])}的攻击。`
  const stab = /^You (skewer|spit|perforate) (.+?) like a (kebab|pig|sieve)(!+)$/.exec(text.trim())
  if (stab) {
    const target = translateCapture(stab[2])
    const line = stab[3] === 'kebab' ? `你像串烤肉一样串穿了${target}` : stab[3] === 'pig' ? `你像扎烤猪一样刺穿了${target}` : `你把${target}刺得像筛子一样满是洞`
    return line + '！'.repeat(stab[4].length)
  }
  const shot = /^You shoot an? (bolt|arrow|sling bullet|slug)\.$/.exec(line)
  if (shot) return `你射出一枚${projectileNames.get(shot[1])}。`
  const projectile = /^The (bolt|arrow|sling bullet|slug|javelin) ((?:(?:barely|closely|completely) )?misses|hits|burns|freezes|pierces through) (.+?)([.!]+)$/.exec(line)
  if (projectile && splitSentences(line).length === 1) {
    const target = effectTarget(projectile[3])
    const name = projectileNames.get(projectile[1]) ?? '标枪'
    return `${name}${projectileActions.get(projectile[2])}${target}${projectile[4].replace(/!/g, '！').replace(/\./g, '。')}`
  }
  const repeat = /^(.+[.!?]) x(\d+)$/.exec(text.trim())
  if (repeat) {
    const message = translateOne(repeat[1])
    if (message) return `${message} ×${repeat[2]}`
  }
  if (proseLookup) {
    // Log lines carry colour tags; the pairs are plain text.
    const plainForProse = text.replace(/<[^>]*>/g, '').trim()
    if (plainForProse.length > 8) {
      const prose = proseLookup(plainForProse)
      if (prose) return prose
    }
  }
  const plainText = text.replace(/<[^>]*>/g, '').trim()
  const chaos = xomText(plainText, t)
  if (chaos) return chaos
  const divine = divineEffectMessage(plainText, t)
  if (divine) return divine
  const recast = /^Recast (.+?)(?: ability)?$/.exec(plainText)
  if (recast) return `重施：${tExact(recast[1])}`
  const optionsRead = /^Options read from "([^"\r\n]+)"\.$/.exec(plainText)
  if (optionsRead) return `已从「${optionsRead[1]}」读取设置。`
  const optionsUnreadable = /^Options file "([^"\r\n]+)" is not readable; using defaults\.$/.exec(plainText)
  if (optionsUnreadable) return `无法读取设置文件「${optionsUnreadable[1]}」；已使用默认设置。`
  if (plainText === 'Options file not found; using defaults.') return '未找到设置文件；已使用默认设置。'
  const shopEntrance = /^There is an entrance to (.+)['’]s (.+) here\.$/.exec(plainText)
  if (shopEntrance) return `这里是 ${shopEntrance[1]} 的${shopKind(shopEntrance[2])}入口。`
  const encounter = /^You encounter ([^.!?]+)\.$/.exec(plainText)
  if (encounter) {
    const unique = knownMonsterTitle(encounter[1])
    if (unique) return `你遭遇了${unique}。`
    const names = encounter[1].split(/,\s+(?:and\s+)?|\s+and\s+/)
    return `你遭遇了${names.map(encounterName).join('、')}。`
  }
  const unsafe = /^Marking area around (.+?) as unsafe for travelling\.$/.exec(plainText)
  if (unsafe) return `已将${encounterName(unsafe[1])}周围标记为自动旅行禁区。`
  const screech = /^(.+?) screech(?:es)?(?: (loudly))?!$/.exec(plainText)
  if (screech) {
    const name = translateCapture(screech[1])
    if (name !== screech[1]) return `${name}发出${screech[2] ? '响亮的' : '一声'}尖啸！`
  }
  const kill = /^You kill ([^.!?]+)([!.])$/.exec(plainText)
  if (kill) {
    const name = translateCapture(kill[1])
    if (name !== kill[1]) return `你杀死了${name}${kill[2] === '!' ? '！' : '。'}`
  }
  const monsterState = /^The (.+?) is (hurt|wounded|severely wounded|almost dead|near death|unhurt|dead)\.$/i.exec(plainText)
  if (monsterState) {
    const name = translateCapture(monsterState[1])
    const states: Record<string, string> = {
      hurt: '受了伤', wounded: '受了伤', 'severely wounded': '受了重伤',
      'almost dead': '奄奄一息', 'near death': '濒临死亡', unhurt: '毫发无伤', dead: '死了',
    }
    if (name !== monsterState[1]) return `${name}${states[monsterState[2].toLowerCase()] ?? ''}。`
  }
  const itemHere = /^You see here ([^.!?]+)\.$/.exec(plainText)
  if (itemHere) {
    return `你在这里看到${floorObject(itemHere[1])}。`
  }
  const foundFeature = /^Found ([^.!?]+)\.$/.exec(plainText)
  if (foundFeature) {
    const source = foundFeature[1]
    const stockShop = /^(.+?)['’]s (.+)$/.exec(source)
    if (stockShop && shopKind(stockShop[2]) !== stockShop[2]) return `发现了 ${stockShop[1]} 的${shopKind(stockShop[2])}。`
    const objects = source.split(/,\s+(?:and\s+)?|\s+and\s+(?=(?:an?|the|\d+)\s)/)
    if (objects.every(name => /^(?:an?|the|some|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s/.test(name))) {
      return `发现了${objects.map(floorObject).join('、')}。`
    }
  }
  const gold = /^You now have (\d+) gold pieces? \(gained (\d+)\)\.$/.exec(plainText)
  if (gold) return `你现在有 ${gold[1]} 枚金币（获得 ${gold[2]} 枚）。`
  const noTarget = /^(No target in view|No reachable target in view)!$/.exec(plainText)
  if (noTarget) return noTarget[1] === 'No target in view' ? '视线内没有目标！' : '视线内没有可到达的目标！'
  if (/^Magic restored[.!]$/.test(plainText)) return '魔力已恢复。'
  // Aim rows are a structured line with equipment and status data; the generic
  // dictionary would match "Aim: %s" and leave the rest half-translated.
  if (/^(?:Aim|Confirm quaff): /.test(plainText)) {
    const aim = translateAimLine(plainText)
    if (aim) return aim
  }
  const searchPrompt = /^Search for what \[Enter for "([^"]*)", or \? for help\]\?\s*(.*)$/.exec(plainText)
  if (searchPrompt) return `搜索什么［回车沿用“${searchPrompt[1]}”，按 ? 查看帮助］？${searchPrompt[2]}`
  const goodbye = /^Goodbye, (.+)\.$/.exec(plainText)
  if (goodbye) return `再见，${goodbye[1]}。`
  const drinkNoEffect = /^Drinking this right now will have no effect: (.+)\.$/.exec(plainText)
  if (drinkNoEffect) {
    const reason: Record<string, string> = {
      'your magic is already full': '你的魔力已经全满',
      'you are already healthy enough': '你的伤势已经基本痊愈',
      'you are already hasted': '你已经处于加速状态',
    }
    const zh = reason[drinkNoEffect[1].toLowerCase()]
    if (zh) return `现在饮用不会产生效果：${zh}。`
  }
  // Rules whose subject is a monster/item name: the name needs the capture
  // translator, so they live here rather than in the static table.
  const NAMED_RULES: Array<[RegExp, (n: string) => string]> = [
    [/^(.+?) is destroyed!$/, (n) => `${translateCapture(n)}被摧毁了！`],
    [/^The (.+?) gazes fiercely through you!$/, (n) => `${translateCapture(n)}凶狠地凝视着你！`],
    [/^The (.+?) is no longer moving slowly\.$/, (n) => `${translateCapture(n)}不再缓慢移动。`],
    [/^You unwield your (.+)\.$/, (n) => `你收起了${translateCapture(n)}。`],
    [/^It is currently targeted by (.+)\.$/, (n) => `它正被${translateCapture(n)}锁定。`],
  ]
  // Spell names in prompts are proper nouns from the dictionary: translate them
  // when known, keep the English name otherwise (never guess).
  const castLine = /^(Casting|Aiming):\s*(.+?)\s*\((.+?);\s*(\d+)% risk of failure\)$/.exec(plainText)
  if (castLine) {
    const q: Record<string, string> = {
      safe: '安全', 'mildly dangerous': '稍有危险', dangerous: '危险',
      'quite dangerous': '相当危险', 'extremely dangerous': '极度危险',
    }
    const verb = castLine[1] === 'Casting' ? '施法' : '瞄准'
    return `${verb}：${translateCapture(castLine[2])}（${q[castLine[3].toLowerCase()] ?? castLine[3]}；失败率 ${castLine[4]}%）`
  }
  // Monster encounter details are emitted as a second log row, e.g.
  // "She is wielding a +5 dagger of holy wrath and carrying a wand of flame."
  // Translate each complete item name rather than relying on a static sentence
  // template whose captures vary with monster gender and equipment.
  const listedGear = /^(He|She|It|They) (?:is|are) ((?:wielding|wearing|carrying|quivering) .+)\.$/.exec(plainText)
  if (listedGear) {
    const gear = listedGear[2].split(/,\s+(?:and\s+)?|\s+and\s+(?=(?:wielding|wearing|carrying|quivering) )/)
    const verbs: Record<string, string> = { wielding: '手持', wearing: '装备着', carrying: '携带', quivering: '备有' }
    const subject: Record<string, string> = { He: '他', She: '她', It: '它', They: '它们' }
    const localized = gear.map(field => {
      const part = /^(wielding|wearing|carrying|quivering) (.+)$/.exec(field)
      return part ? verbs[part[1]] + floorObject(part[2]) : null
    })
    if (localized.every(part => part !== null)) return `${subject[listedGear[1]]}${localized.join('，')}。`
  }
  const encounterGear = /^([^.!?]+?) (?:is|are) (wielding|wearing|carrying|quivering) (.+?)(?: and (wielding|wearing|carrying|quivering) (.+?))?\.$/.exec(plainText)
  if (encounterGear) {
    const pronouns: Record<string, string> = { He: '他', She: '她', It: '它', They: '它们' }
    const subject = pronouns[encounterGear[1]] ?? translateCapture(encounterGear[1])
    const verbs: Record<string, string> = { wielding: '手持', wearing: '装备着', carrying: '携带', quivering: '备有' }
    const first = floorObject(encounterGear[3])
    const second = encounterGear[5] ? floorObject(encounterGear[5]) : ''
    if (subject !== encounterGear[1] && first && (!encounterGear[5] || second)) {
      return `${subject}${verbs[encounterGear[2]]}${first}${second ? `，${verbs[encounterGear[4]]}${second}` : ''}。`
    }
  }
  // Wand activity names the monster but not the wand's item text.
  const zap = /^(.+?) zaps a wand\.$/.exec(plainText)
  if (zap) {
    const actor = translateCapture(zap[1])
    if (actor !== zap[1]) return `${actor}挥动了一根魔杖。`
  }
  // A few named monster taunts are quoted verbatim by the game engine.
  const taunt = /^(.+?) screams, [\"“]Me am play god![\"”]$/.exec(plainText)
  if (taunt) {
    const actor = translateCapture(taunt[1])
    if (actor !== taunt[1]) return `${actor}尖叫道：“我就是神！”`
  }
  const memorise = /^Memorise (.+?), consuming (\d+) spell levels? and leaving (\d+)\?$/.exec(plainText)
  if (memorise) {
    return `记忆${translateCapture(memorise[1])}，消耗 ${memorise[2]} 个法术等级，剩余 ${memorise[3]}？`
  }
  const addSpells = /^You add the spells (.+?) to your library\.$/.exec(plainText)
  if (addSpells) return `你把法术${translateCapture(addSpells[1])}加入了法术库。`
  // "Fragment what (e.g. wall or brittle monster)?: an ice beast (almost dead, …)"
  const fragment = /^Fragment what \(e\.g\. wall or brittle monster\)\?:\s*(.+)$/.exec(plainText)
  if (fragment) {
    const core = fragment[1].trim()
    const paren = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(core)
    if (paren) {
      const st = paren[2].split(',').map((s) => translateStatusWord(s.trim())).filter(Boolean)
      return `要碎裂什么（例如墙或脆弱怪物）？：${translateCapture(paren[1])}（${st.join('，')}）`
    }
    return `要碎裂什么（例如墙或脆弱怪物）？：${translateCapture(core)}`
  }
  // "Hit: +0 hand axe  11" — two captures, so it has its own branch.
  const hitRow = /^Hit: (.+?)\s{2,}(.+)$/.exec(plainText)
  if (hitRow) return `命中：${translateCapture(hitRow[1])}  ${hitRow[2]}`
  // Spell-panel lines whose skill name needs the capture translator.
  const spellTrain = /^With your current stats and equipment, training (.+?) to ([\d.]+) would reduce (?:your|the) failure rate to (\d+)%\. This would take about ([\d.]+) XLs?\.?$/.exec(plainText)
  if (spellTrain) {
    return `以你当前的属性和装备，把${translateCapture(spellTrain[1])}训练到 ${spellTrain[2]} 可将失败率降到 ${spellTrain[3]}%。这大约需要 ${spellTrain[4]} 个等级。`
  }
  const found = /^You found it on level (.+) of the (.+)\.$/.exec(plainText)
  if (found) return `你在${translateCapture(found[2])}第 ${found[1]} 层找到了它。`
  const taken = /^You took it off (.+) on level (\d+) of the (.+)\.$/.exec(plainText)
  if (taken) return `你在${translateCapture(taken[3])}第 ${taken[2]} 层从${translateCapture(taken[1])}身上取下了它。`
  const pray = /^You pray to (.+)\.$/.exec(plainText)
  if (pray) return `你向${translateCapture(pray[1])}祈祷。`
  // "The kobold is quivering stones." — quivered ammo, not the stone item.
  const quiver = /^(.+?) is quivering (.+)\.$/.exec(plainText)
  if (quiver) {
    const who = translateCapture(quiver[1])
    const ammo = translateCapture(quiver[2])
    if (who !== quiver[1] && ammo !== quiver[2]) return `${who}正备有${ammo}。`
  }
  const itemPower = /^At your current (.+) skills, it has a (\d+)% chance to deal up to (\d+) additional (.+) damage\.$/.exec(plainText)
  if (itemPower) {
    const dmg: Record<string, string> = {
      cold: '寒冷', fire: '火焰', poison: '毒素', acid: '酸', negative: '负能量',
      electricity: '电击', corrosion: '腐蚀',
    }
    return `以你当前的${translateCapture(itemPower[1])}技能，它有 ${itemPower[2]}% 几率造成最多 ${itemPower[3]} 点额外${dmg[itemPower[4].toLowerCase()] ?? itemPower[4]}伤害。`
  }
  const sustain = /^You can sustain at most (.+?) creatures? summoned by this spell\.$/.exec(plainText)
  if (sustain) {
    const NUMWORD: Record<string, string> = {
      one: '1', two: '2', three: '3', four: '4', five: '5',
      six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
    }
    const n = NUMWORD[sustain[1].toLowerCase()] ?? sustain[1]
    return `你最多只能维持 ${n} 个由此法术召唤的生物。`
  }
  for (const [re, make] of NAMED_RULES) {
    const m = re.exec(plainText)
    if (m) return make(m[1])
  }
  // Generic "The yak gores your ice beast but does no damage." shape.
  const combat = translateCombat(plainText)
  if (combat) return combat
  // "Welcome, <name> the <race> <class>." / "Welcome back, …": the player name
  // is data and stays verbatim; race and class are translated word by word.
  const welcome = /^Welcome( back)?, (\S+?)(?: the ([^.]+))?\.(?:\s+(.*))?$/.exec(plainText)
  if (welcome) {
    const name = welcome[2]
    const raceClass = welcome[3]
    let label = ''
    if (raceClass) {
      const words = raceClass.split(/\s+/)
      const zh = words.map((w) => translateCapture(w))
      if (zh.every((z, i) => z !== words[i])) label = `（${zh.join('')}）`
    }
    let tail = ''
    const rest = welcome[4] ?? ''
    const known = /^Please select your (species|background)\.$/.exec(rest)
    if (known) tail = known[1] === 'species' ? '请选择你的种族。' : '请选择你的职业。'
    else if (rest) {
      const zh = t(rest)
      if (zh !== rest) tail = zh
    }
    return `${welcome[1] ? '欢迎回来' : '欢迎'}，${name}${label}。${tail}`
  }
  // A handful of narrow, high-value rules (weapon panel, monster stats, spell
  // prompts) win over the dictionary: they read the numbers and keep the order.
  const shopPrice = /^(\d+)\s+gold(?:\s+pieces)?\s+(.+)$/i.exec(plainText)
  if (shopPrice) {
    const unknown = /\s+\(unknown\)$/i.test(shopPrice[2])
    const item = translateItem(matcher!, shopPrice[2].replace(/\s+\(unknown\)$/i, ''), { loose: true })
    if (item) return `${item}${unknown ? '（未知）' : ''}（${shopPrice[1]} 金币）`
  }
  const ruled = matchTitle(plainText)
  if (ruled) return ruled
  // "A stone wall" / "A stone staircase leading down" — dungeon features.
  const feat = featureName(plainText)
  if (feat) return feat
  // "2 goblins" / "3 ball pythons" — monster count rows.
  const count = /^(\d+)\s+([A-Za-z][A-Za-z' -]+)$/.exec(plainText)
  if (count) {
    const noun = translateCapture(count[2].replace(/s$/, ''))
    if (noun !== count[2].replace(/s$/, '')) return `${count[1]} 个${noun}`
  }
  // Generic labels must not swallow subsequent events as an untranslated tail.
  // Let t() translate each complete sentence instead.
  if (splitSentences(plainText).length > 1) return translateMonsterEffect(plainText)
  let r = lookup(matcher!, text, { allowLabels: true })
  if (r && r.args && r.tmpl) {
    // A capture that swallowed whole clauses means a generic template matched
    // ("You feel %s." against "You feel a surge of power! A chill wind …").
    // Reject it and let the sentence splitter try.
    if (r.args.some((a) => /[!?]|\w\.\s/.test(a))) r = null
  }
  if (r && r.args && r.tmpl) {
    // Rebuild with translated captures so "You see a +0 sling." does not come
    // out as "你看到 a +0 sling。". A capture that is still English (three or
    // more Latin letters) means the template cannot be completed: drop the hit
    // and keep the original line rather than print half a sentence.
    const args = r.args.map(translateCapture)
    // A capture that is still English (three or more Latin letters) means the
    // template cannot be completed. Exception: a known noun with an unknown
    // qualifier quarantined in parentheses ("（wobbling）小装置") — the sentence
    // stays Chinese and the unknown word is visibly isolated.
    const foreign = (a: string): boolean => {
      if (!/[A-Za-z]{3,}/.test(a)) return false
      const stripped = a.replace(/（[^）]*）/g, '').replace(/「[^」]*」/g, '')
      return /[A-Za-z]{3,}/.test(stripped)
    }
    if (args.some(foreign)) r = null
    else r = { out: fill(r.tmpl, args), key: r.key }
  } else if (r && r.labelTail !== undefined) {
    const translated = translatePlaceValue(r.labelTail)
    if (translated !== r.labelTail) r = { out: r.out.replace(r.labelTail, translated), key: r.key }
  }
  if (!r) {
    // Dynamic titles ("Gear: 1/52", "Casting: …") and item lists the engine
    // prints into the log ("g - a potion of magic").
    const plain = text.replace(/<[^>]*>/g, '').trim()
    const shopPrice = /^(\d+)\s+gold(?:\s+pieces)?\s+(.+)$/i.exec(plain)
    if (shopPrice) {
      const unknown = /\s+\(unknown\)$/i.test(shopPrice[2])
      const item = translateItem(matcher!, shopPrice[2].replace(/\s+\(unknown\)$/i, ''), { loose: true })
      if (item) r = { out: `${item}${unknown ? '（未知）' : ''}（${shopPrice[1]} 金币）`, key: 'shop' }
    }
    const aim = translateAimLine(plain)
    if (aim) r = { out: aim, key: 'aim' }
    const title = aim ? null : matchTitle(plain)
    if (title) r = { out: title, key: 'title' }
    else if (!r && /^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/.test(plain)) {
      const item = translateItem(matcher!, plain, { loose: true })
      if (item) r = { out: item, key: 'item' }
    }
  }
  if (!r && !/^The\s/i.test(plainText)) {
    // 0.35 dropped the leading article on a few messages ("Acid dripping from
    // the walls corrodes you." vs the 0.34 key "The acid dripping…"). Exact
    // keys only: a template match would see the whole line as its noun slot.
    const withThe = lookup(matcher!, `The ${plainText}`, {})
    if (withThe && !withThe.args && withThe.labelTail === undefined) r = withThe
  }
  if (!r && text.includes('\n') && text.split('\n').length <= 8) {
    // Multi-line titles/headers: translate line by line, keep the rest.
    let changed = false
    const joined = text
      .split('\n')
      .map((line) => {
        if (!line.trim()) return line
        const one = lookup(matcher!, line, { allowLabels: true })
        if (!one) return line
        changed = true
        return one.out
      })
      .join('\n')
    if (changed) r = { out: joined, key: 'lines' }
  }
  return r ? r.out : translateMonsterEffect(line)
}

function translateWithExclamation(sentence: string): string | null {
  const binding = /^You bind (.+) in chains and feel the brush of Ashenzari's sight against your mind\.$/.exec(sentence.trim())
  if (binding) return `你以锁链束缚了${tItem(binding[1])}，感到艾申札利的视界拂过你的心灵。`
  const direct = translateOne(sentence)
  if (direct != null) return direct
  const trimmed = sentence.trim()
  const outer = OUTER_COLOR_TAG.exec(trimmed)
  if (outer && /!+$/.test(outer[2].trimEnd())) {
    const alt = translateOnePlain(outer[2].trimEnd().replace(/!+$/, '.'))
    if (alt != null) return `${outer[1]}${alt.replace(/。$/, '！')}${outer[3]}`
  }
  if (/!+$/.test(trimmed)) {
    const alt = translateOne(trimmed.replace(/!+$/, '.'))
    if (alt != null) return alt.replace(/。$/, '！')
  }
  return null
}

/** Whole-string translation of a game line (message log, menu row, title). */
export function t(text: string): string {
  if (lang !== 'zh' || !matcher || !text) return text
  if (!/[A-Za-z]/.test(text)) return text
  const hit = cache.get(text)
  if (hit !== undefined) {
    // Count every occurrence of a miss, not just the first computation.
    if (hit == null) noteMiss(text)
    return hit ?? text
  }

  let out = translateWithExclamation(text)
  if (out == null) {
    // Compound messages ("The rat squeaks loudly. You hear a shout!") arrive as
    // one string. Translate all sentences or none: a partial line would be
    // half English, which the display contract forbids.
    const outer = OUTER_COLOR_TAG.exec(text.trim())
    const inner = outer ? outer[2] : text
    const parts = splitSentences(inner)
    if (parts.length > 1) {
      const translated = parts.map((p) => translateWithExclamation(p))
      if (translated.every((one) => one != null)) {
        out = outer ? `${outer[1]}${translated.join('')}${outer[3]}` : translated.join('')
      }
    }
  }

  cache.set(text, out ?? null)
  if (out == null) noteMiss(text)
  if (cache.size > CACHE_MAX) {
    // Cheap eviction: drop the oldest quarter (Map preserves insertion order).
    let n = CACHE_MAX / 4
    for (const k of cache.keys()) {
      cache.delete(k)
      if (--n <= 0) break
    }
  }
  return out ?? text
}

/** Exact dictionary lookup for display adapters that must not alter markup or template structure. */
export function tExact(text: string): string {
  if (lang !== 'zh' || !matcher || !text) return text
  return matcher.exact.get(text) ?? text
}

/** Action names are standalone labels, not message templates. */
export function actionName(text: string): string {
  if (lang === 'zh' && text.startsWith('Eisegesis: ')) return xomText(text, t) ?? text
  const exact = tExact(text)
  if (exact !== text) return exact
  const lower = text.toLowerCase()
  const translated = tExact(lower)
  return translated === lower ? text : translated
}

/**
 * The item grammar's "quarantine the unknown qualifier" fallback is only safe
 * for names. A sentence that happens to end in a known noun ("… a target for
 * Shapeshifting.") would otherwise be shredded into "（to）（set）…变形术", and
 * the plural rule turns the article "as" into "a" → 一阵. Keep the fallback to
 * a single short, punctuation-free name-shaped string.
 */
function looksLikeItemName(s: string): boolean {
  if (!s || s.length > 80) return false
  if (/[;:,.!?]/.test(s)) return false
  const words = s.trim().split(/\s+/)
  return words.length >= 2 && words.length <= 8
}

/** Item/monster names: tries the item grammar after the plain lookup. */
export function tItem(text: string): string {
  if (lang !== 'zh' || !matcher || !text) return text
  if (!/[A-Za-z]/.test(text)) return text
  const key = `item:${text}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit ?? text
  let out: string | null = null
  const plainText = text.replace(/<[^>]*>/g, '').trim()
  const scroll = /\bscrolls?\b/i.test(plainText) ? translateScroll(matcher, plainText) : null
  if (scroll) {
    cache.set(key, scroll)
    return scroll
  }
  // Acquirement gold row: "a - 500 gold pieces (you have 123 gold)"
  const acqGold = /^(\S\s*[-+#$]\s+)?(\d+)\s+gold(?:\s+pieces)?\s+\(you have (\d+) gold\)$/i.exec(plainText)
  if (acqGold) {
    out = `${acqGold[1] ?? ''}${acqGold[2]} 枚金币（你现有 ${acqGold[3]} 金币）`
  }
  if (!out) {
    const priceRow = /^(\S\s*[-+#$]\s+)?(\d+)\s+gold(?:\s+pieces)?\s+(.+)$/i.exec(plainText)
    if (priceRow) {
      const unknown = /\s+\(unknown\)$/i.test(priceRow[3])
      const item = translateItem(matcher, priceRow[3].replace(/\s+\(unknown\)$/i, ''), { loose: true })
      if (item) out = `${priceRow[1] ?? ''}${item}${unknown ? '（未知）' : ''}（${priceRow[2]} 金币）`
    }
  }
  // Inventory category rows: "Potions        (go to first with !)".
  if (!out) {
    const cat = /^(.+?)\s{2,}\(go to first with (.+)\)$/.exec(plainText)
    if (cat) {
      const head = matcher.exact.get(cat[1])
      if (head) out = `${head}（${cat[2]} 跳到第一项）`
    }
  }
  // A row with a hotkey prefix ("g - a potion") must go through the grammar,
  // which re-attaches the prefix; the plain lookup would drop it.
  if (!out && (/^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/.test(plainText) ||
    /^(?:(?:an?|the|cursed|[+-]\d+)\s+)*(?:pair of\s|(?:ring|amulet|wand) (?:of |\())/i.test(plainText))) {
    out = translateItem(matcher, plainText, { loose: true })
  }
  if (!out) {
    const plain = lookup(matcher, text, {})
    out = plain ? plain.out : null
  }
  const labelledScroll = /^(?:(?:an?|the|\d+)\s+)?scrolls?\s+labell?ed\s+\S/i.test(plainText)
  if (!out && (labelledScroll || looksLikeItemName(plainText) || /\{[^{}]+\}(?:\s+\([^()]+\))?[.。]?$/.test(plainText))) {
    out = translateItem(matcher, plainText, { loose: looksLikeItemName(plainText) })
  }
  if (!out) out = matchTitle(plainText)
  cache.set(key, out)
  return out ?? text
}

/** PocketZot's own UI strings (exact match only). */
export function tLabel(text: string): string {
  if (lang !== 'zh' || !text) return text
  const trimmed = text.trim()
  const action = ({
    'Attack new target': '攻击新目标', 'Stop attacking': '停止攻击', 'Retreat!': '撤退！',
    'Guard the area': '守住此处', 'Follow me': '跟我来', 'Shout!': '大喊！',
    'Join religion': '信奉此神', 'likes it when you explore': '喜欢你探索世界',
    'Next section': '下一节', 'Previous section': '上一节', 'Page down': '下一页', 'Page up': '上一页',
  } as Record<string, string>)[trimmed]
  if (action) return action
  // Dynamic own-UI labels that a static dictionary cannot key.
  const del = /^Delete in (\d+)$/.exec(trimmed)
  if (del) return text.replace(trimmed, `再按 ${del[1]} 次删除`)
  const actions = /^Actions for (.+)$/.exec(trimmed)
  if (actions) return text.replace(trimmed, `${actions[1]} 的操作`)
  const hit = UI_ZH[trimmed]
  if (!hit) return text
  // Keep the surrounding whitespace so inline layouts don't collapse.
  return text.replace(trimmed, hit)
}

/**
 * True when the UI table owns this exact string — even if the mapped value is
 * identical ("English" stays "English"). Without this the game dictionary
 * would translate it ("English" → 中文, a language-menu entry).
 */
export function hasUiLabel(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(UI_ZH, text.trim())
}

/** Menu-footer nav keyhelp: a closed vocabulary, applied word-wise. */
const SHOP_SORT_ZH: Record<string, string> = { type: '类型', price: '价格', name: '名称', default: '默认' }
const SPELL_MODE_ZH: Record<string, string> = {
  cast: '施法', memorise: '记忆', describe: '描述', hide: '隐藏', show: '显示', imbue: '灌注', adjust: '调整',
}
const SPELL_HEAD_ZH: Record<string, string> = {
  Type: '学派', Failure: '失败率', Level: '等级', Power: '威力', Damage: '伤害', Range: '射程', Noise: '噪音',
}
const MORE_WORDS: Array<[RegExp, string]> = [
  [/\baccept\s*\((\d+) chosen\)/gi, '确认（已选 $1 项）'],
  [/\bletters toggle\b/gi, '字母键切换'],
  [/\bput on\b/gi, '戴上'],
  [/\btake off\b/gi, '脱下'],
  [/\bunequip\b/gi, '卸下'],
  [/\bequip\b/gi, '装备'],
  [/\bunwield\b/gi, '收起'],
  [/\bwield\b/gi, '持握'],
  [/\bwear\b/gi, '穿戴'],
  [/\bremove\b/gi, '摘下'],
  [/\bChoose to examine item\b/gi, '选择要查看的物品'],
  [/\bchoose item\b/gi, '选择物品'],
  [/\bdescribe selected\b/gi, '查看所选项'],
  [/\bmark item for purchase\b/gi, '标记购买'],
  [/\bput item on shopping list\b/gi, '加入购物清单'],
  [/\bselect all\b(?! with)/gi, '全选'],
  [/\bdeselect all\b/gi, '取消全选'],
  [/\bdelete\b/gi, '删除'],
  [/\bquaff\b/gi, '饮用'],
  [/\bread\b/gi, '阅读'],
  [/\bevoke\b/gi, '发动'],
  [/\bmemorize\b/gi, '记忆'],
  [/\bbuy marked items\b/gi, '购买已标记物品'],
  [/\bbuy shopping list\b/gi, '购买购物清单'],
  [/\bselect gizmo to assemble\b/gi, '选择要组装的小装置'],
  [/\bselect item for acquirement\b/gi, '选择要获取的物品'],
  [/\bexamine gizmo\b/gi, '查看小装置'],
  [/\bexamine items?\b/gi, '查看物品'],
  [/\bexamine\b/gi, '查看'],
  [/\bassemble\b/gi, '组装'],
  [/\bacquire\b/gi, '获取'],
  [/\bgizmo\b/gi, '小装置'],
  [/\btoggle spell headers\b/gi, '切换法术栏标题'],
  [/\bSelect a spell to describe\b/gi, '选择法术查看描述'],
  [/\bSelect a spell to cast\b(?! with Divine Exegesis)/gi, '选择要施放的法术'],
  [/\bMemorise\b/gi, '记忆'],
  [/\bImbue\b/gi, '灌注'],
  [/\bCast(?=\s*\||\s*$)/gi, '施法'],
  [/\bDescribe\b/gi, '描述'],
  [/\bHide\b/gi, '隐藏'],
  [/\bShow\b/gi, '显示'],
  [/\bspell levels left\b/gi, '个法术等级可用'],
  [/\bpage down\b/gi, '下翻页'],
  [/\bpage up\b/gi, '上翻页'],
  [/\bselect all with\b/gi, '全选：'],
  [/\btoggle selected\b/gi, '切换选择'],
  [/\bselect\b/gi, '选择'],
  [/\bdescribe\b/gi, '描述'],
  [/\bsearch\b/gi, '搜索'],
  [/\bexit\b/gi, '退出'],
  [/\bclose\b/gi, '关闭'],
  [/\bhelp\b/gi, '帮助'],
  [/\btravel\b/gi, '前往'],
  [/\bmove target\b/gi, '移动目标'],
  [/\bget item\b/gi, '拾取物品'],
  [/\bbuy\b/gi, '购买'],
  [/\bsell\b/gi, '出售'],
  [/\btoggle\b/gi, '切换'],
  [/\bsort\b/gi, '排序'],
  [/\bgold\b/gi, '金币'],
  [/\bitems\b/gi, '物品'],
  [/\bitem\b/gi, '物品'],
]

export function tMore(text: string, tag?: string): string {
  if (lang !== 'zh' || !text) return text
  // Work on visible runs only. Hotkey labels in brackets and tag names are not prose.
  return text.split('\n').map(line => {
    // Spell search prints the player's query as the final field on its line.
    const matches = line.indexOf('Matches: ')
    const source = matches < 0 ? line : line.slice(0, matches)
    const query = matches < 0 ? '' : '匹配：' + line.slice(matches + 'Matches: '.length)
    return source.split(/(<\/?(?:bg:)?[a-z]+>|\[[^\]\n]{1,12}\])/i).map((run, i) => {
      if (i % 2) return run === '[top]' ? '[顶部]' : run === '[bot]' ? '[底部]' : run
      if (tag === 'actions') return run.replace(/\b(inventory|all spells|all abilities|focus mode|off|on)\b/g, word => QUIVER_HELP_ZH[word])
      return localizeMoreRun(run)
    }).join('') + query
  }).join('\n')
}

const QUIVER_HELP_ZH: Record<string, string> = {
  inventory: '背包', 'all spells': '全部法术', 'all abilities': '全部能力',
  'focus mode': '专注模式', off: '关', on: '开',
}

function localizeMoreRun(text: string): string {
  const plain = text.replace(/<[^>]*>/g, '').trim()
  if (plain === '--more--') return text.replace('--more--', '--继续--')
  if (plain === '[Y]es or [N]o only, please.') {
    return text.replace('[Y]es or [N]o only, please.', '请只回答是 [Y] 或否 [N]。')
  }
  let out = text
    .replace(/\bacquire\s*\|\s*examine items?\b/gi, '获取 | 查看物品')
    .replace(/\bselect item for\s+acquirement\b/gi, '选择要获取的物品')
    .replace(/\btoggle between ability selection and description\./gi, '在选择能力与查看说明之间切换。')
    .replace(/\b(Acquire|Assemble)\s+([^?]+)\?\s*\(([yY]\/N)\)/g, (_all, verb: string, item: string, yn: string) => {
      const zhItem = verb === 'Acquire' ? floorObject(item.trim()) : tItem(item.trim())
      return `${verb === 'Assemble' ? '组装' : '获取'}${zhItem}？（${yn}）`
    })
    .replace(/\bHit any key to exit\b/gi, '按任意键退出')
    .replace(/\bPress any key to continue\b/gi, '按任意键继续')
    .replace(/\bsort \((type|price|name|default)\)/gi, (_all, order: string) => `排序（${SHOP_SORT_ZH[order.toLowerCase()]}）`)
    .replace(/\bPurchase items( in shopping list)? for (\d+) gold\?( This will use your shop voucher\.)?/g,
      (_all, list, gold, voucher) => `花费 ${gold} 金币购买${list ? '购物清单中的' : '所选'}物品吗？${voucher ? '这将使用购物券。' : ''}`)
    .replace(/You don't have enough money\./g, '你的金币不足。')
    .replace(/\b(\d+) spells? hidden\b/gi, '已隐藏 $1 个法术')
    .replace(/\bclear(?=\s*$)/g, '清除')
    .replace(/\bSearch for what\? \(regex\)/g, '搜索什么？（正则表达式）')
    .replace(/\b(?:Casting|Select a spell to cast) with Divine Exegesis: (\d+) MP available\b/g, '神圣释经：可用 $1 点法力')
    .replace(/\bSelect a spell to imbue your Spellspark Servitor with:/g, '选择要灌注给法术仆从的法术：')
    .replace(/\bI'll put (it|them|some of them) outside for you\./g, (_all, items: string) =>
      `我会把${items === 'it' ? '它' : items === 'them' ? '它们' : '其中一些'}放在外面。`)
    .replace(/\bYou have (\d+) gold pieces?( and a voucher)?(\.|(?=\s*$))/gi,
      (_all, gold, voucher) => `你现有 ${gold} 枚金币${voucher ? '和一张购物券' : ''}。`)
    .replace(/\bAfter the purchase, you will have (\d+) gold pieces?\./gi, '购买后还剩 $1 枚金币。')
    .replace(/\bYou are short (\d+) gold pieces? for the purchase\./gi, '你还差 $1 枚金币才能购买。')
    .replace(/\bPurchasing will use your shop voucher and (\d+) gold pieces?\./gi, '购买将使用你的购物券和 $1 枚金币。')
  for (const [re, zh] of MORE_WORDS) out = out.replace(re, zh)
  // Page's spell-menu status line is a count, not a generic footer keyword.
  out = out.replace(/\b(\d+)\s+spell levels? left\b/i, '$1 个法术等级可用')
  return out
}

function shopKind(kind: string): string {
  if (kind === 'Tiny Tomes') return '小小书坊'
  const kinds: Record<string, string> = { 'General Store': '杂货店', Weapon: '武器店', Armour: '护甲店', Jewellery: '首饰店', Wand: '魔杖店', Book: '书店', Food: '食品店', 'Removed Food': '食品店', Potion: '药水店', Scroll: '卷轴店', 'Magic Scroll': '卷轴店', 'Antique Weapon': '古董武器店', 'Antique Armour': '古董护甲店', 'Assorted Antiques': '古董杂货店', Distillery: '药水店', Gadget: '道具店' }
  return kinds[kind] ?? kinds[kind.replace(/ (?:Shoppe|Boutique|Emporium|Shop)$/, '')] ?? t(kind)
}

function translateRole(role: string): string {
  const direct = t(role)
  if (direct !== role) return direct
  // "Minotaur Berserker" / "Deep Elf Fire Elementalist" -> split into species + background.
  const words = role.split(/\s+/)
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(' ')
    const right = words.slice(i).join(' ')
    const zl = t(left)
    const zr = t(right)
    if (zl !== left && zr !== right) return `${zl}${zr}`
  }
  return role
}

const NEWGAME_PROMPTS_ZH: Record<string, string> = {
  'Please select your species.': '请选择你的种族。',
  'Please select your background.': '请选择你的职业。',
  'Please select your weapon.': '请选择你的武器。',
  'You have a choice of weapons.': '你可以选择一把初始武器。',
  'You have a choice of spells.': '你可以选择初始法术。',
  'Please select a map.': '请选择一张地图。',
  'Select a game seed': '选择游戏种子',
  'Choose a custom seed for your game.': '为你的游戏选择自定义种子。',
}

function translateNewgamePrompt(plain: string): string {
  const hit = NEWGAME_PROMPTS_ZH[plain]
  if (hit) return hit
  const direct = t(plain)
  return direct !== plain ? direct : plain
}

/** Dynamic titles (gear slots, casting, prompts) that have no dictionary key. */
export function tTitle(text: string): string {
  if (lang !== 'zh') return text
  const plain = text.replace(/<[^>]*>/g, '').trim()
  const chaos = xomText(plain, t)
  if (chaos) return chaos
  const dangerEquip = /^Spend multiple turns changing equipment while (?:an?|the) (.+?) is nearby\?$/i.exec(plain)
  if (dangerEquip) {
    const nearby = translateCapture(dangerEquip[1])
    return `更换装备期间附近有${nearby}，要消耗多个回合吗？`
  }
  const nearbyTurns = /^Spend (multiple|several) turns (.+?) while (?:an?|the) (.+?) is nearby\?$/i.exec(plain)
  if (nearbyTurns) {
    const number = nearbyTurns[1].toLowerCase() === 'multiple' ? '多个' : '好几个'
    const activity = ({ changing: '更换', identifying: '鉴定', enchanting: '附魔', dropping: '丢下', picking: '拾取' } as Record<string, string>)[nearbyTurns[2].split(/\s+/)[0].toLowerCase()]
    const noun = ({ equipment: '装备', items: '物品', gear: '装备' } as Record<string, string>)[nearbyTurns[2].split(/\s+/).at(-1)!.toLowerCase()]
    const actor = translateCapture(nearbyTurns[3])
    if (activity && noun) return `附近有${actor}，${activity}${noun}要消耗${number}回合，确定继续吗？`
  }
  const ability = plain.match(/^(.+?) ability$/i)
  if (ability) {
    const known = tExact(ability[1])
    if (known !== ability[1]) return known
  }
  const spellHeader = /^(Your )?Spells \((cast|memorise|describe|hide|show|imbue|adjust)\)((?: {2,}(?:Type|Failure|Level|Power|Damage|Range|Noise))*)$/i.exec(plain)
  if (spellHeader) {
    const columns = spellHeader[3].replace(/\w+/g, key => SPELL_HEAD_ZH[key] ?? key)
    return `${spellHeader[1] ? '你的' : ''}法术（${SPELL_MODE_ZH[spellHeader[2].toLowerCase()]}）${columns}`
  }
  const spellTrain = /^With your current stats and equipment, training (.+?) to ([\d.]+) would reduce (?:your|the) failure rate to (\d+)%\. This would take about ([\d.]+) XLs?\.?$/.exec(plain)
  if (spellTrain) {
    const skill = t(spellTrain[1])
    if (skill !== spellTrain[1]) return `以你当前的属性和装备，把${skill}训练到 ${spellTrain[2]} 可将失败率降到 ${spellTrain[3]}%。这大约需要 ${spellTrain[4]} 个等级。`
  }
  // "A six-headed hydra." — a count-word prefix + monster noun.
  const NUM: Record<string, string> = {
    one: '一', two: '二', three: '三', four: '四', five: '五',
    six: '六', seven: '七', eight: '八', nine: '九', ten: '十',
  }
  const hydra = /^(?:a|an|the)\s+(one|two|three|four|five|six|seven|eight|nine|ten)-headed hydra\.?$/i.exec(plain)
  if (hydra) return `${NUM[hydra[1].toLowerCase()]}头九头蛇`
  const feat = featureName(plain)
  if (feat) return feat
  const shop = /^Welcome to (.+?)[’']s (.+?)!(?: What would you like(?: to do)?\?)?$/i.exec(plain)
  if (shop) {
    return `欢迎光临${shop[1]}的${shopKind(shop[2])}！想买点什么？`
  }
  const namedShop = /^Welcome to (.+)! What would you like(?: to do)?\?$/i.exec(plain)
  if (namedShop) return `欢迎光临 ${namedShop[1]}！你想做什么？`
  const shoppingList = /^Shopping list: (\d+) items?, total cost (\d+) gold pieces?$/i.exec(plain)
  if (shoppingList) return `购物清单：${shoppingList[1]} 件物品，共 ${shoppingList[2]} 金币`
  // "Welcome, crawler the Minotaur. Please select your background."
  const welcome = /^Welcome, (\S+)(?: the ([^.]+))?\.(?:\s+(.+))?$/.exec(plain)
  if (welcome) {
    const role = welcome[2] ? translateRole(welcome[2]) : ''
    const head = role ? `欢迎，${welcome[1]}（${role}）。` : `欢迎，${welcome[1]}。`
    if (!welcome[3]) return head
    const tail = translateNewgamePrompt(welcome[3])
    return `${head}${tail}`
  }
  // "You are a Naga Reaver." (newgame-random-combo prompt)
  const youAre = /^You are an? ([^.]+)\.$/.exec(plain)
  if (youAre) {
    const role = translateRole(youAre[1])
    if (role !== youAre[1]) return `你是一名${role}。`
  }
  if (NEWGAME_PROMPTS_ZH[plain]) return NEWGAME_PROMPTS_ZH[plain]
  // New-game subchoices use the combined role name as their tab label
  // ("Deep Elf Conjurer"), while the dictionary stores species and background
  // separately. Translate both halves without changing the original key.
  const roleParts = plain.match(/^(.+?)\s+(Berserker|Conjurer|Fighter|Gladiator|Hunter|Monk|Reaver|Warper|Wizard|Fire Elementalist|Ice Elementalist|Air Elementalist|Earth Elementalist|Venom Mage|Summoner|Necromancer|Enchanter|Hedge Wizard)$/)
  if (roleParts) {
    const species = t(roleParts[1])
    const background = t(roleParts[2])
    if (species !== roleParts[1] || background !== roleParts[2]) return `${species}${background}`
  }
  const out = matchTitle(plain)
  if (out) return out
  // Menu-style title with the hotkey baked in: "a - a +0 robe (worn)."
  const noHot = plain.replace(/^\s*(?:\([^)]\)|[A-Za-z0-9*!?])\s+[-+#$]\s+/, '')
  const asItem = matcher && (noHot !== plain || /^(?:a|an|the) [+-]\d+ /i.test(plain))
    ? translateItem(matcher, noHot) : null
  if (asItem) return asItem
  const direct = t(plain)
  if (direct !== plain) return direct
  // "A sky beast." / "an endoplasm" — the article is engine framing, not part
  // of the name.
  const bare = plain.replace(/^(?:a|an|the)\s+/i, '').replace(/\.\s*$/, '').trim()
  if (bare && bare !== plain) {
    const hit = t(bare)
    if (hit !== bare) return hit
  }
  return t(text)
}

export function __resetForTests(): void {
  matcher = null
  loading = null
  cache.clear()
  lang = 'en'
  translationRevision++
}
