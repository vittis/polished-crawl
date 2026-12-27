const epithets = new Map([
  ['Ashenzari', '受缚之神'], ['Beogh', '放逐者之神'], ['Cheibriados', '缓行之神'], ['Dithmenos', '暗夜之神'],
  ['Elyvilon', '治愈者'], ['Fedhas', '生长之神'], ['Gozag', '贪婪之神'], ['Hepliaklqana', '被遗忘者'],
  ['Ignis', '将熄之火'], ['Jiyva', '无形者'], ['Kikubaaqudgha', '死灵之神'], ['Lugonu', '未成形者'],
  ['Makhleb', '毁灭者'], ['Nemelex Xobeh', '戏法之神'], ['Okawaru', '战争之神'], ['Pakellas', '发明家'],
  ['Qazlal', '风暴使者'], ['Ru', '牺牲之神'], ['Sif Muna', '学识之主'], ['the Shining One', ''],
  ['Trog', '狂怒之神'], ['Uskayaw', '狂欢者'], ['Vehumet', '毁灭魔法之神'], ['Wu Jian', ''],
  ['Xom', '混沌之神'], ['Yredelemnul', '亡者之神'], ['Zin', '律法之神'],
])

const godAliases = ([
  ['the wu jian council', 'Wu Jian'],
  ['wu jian council', 'Wu Jian'],
  ['the shining one', 'the Shining One'],
  ['shining one', 'the Shining One'],
  ['nemelex xobeh', 'Nemelex Xobeh'],
  ['nemelex', 'Nemelex Xobeh'],
  ...[...epithets.keys()]
    .filter(k => k !== 'the Shining One' && k !== 'Nemelex Xobeh')
    .map((k): [string, string] => [k.toLowerCase(), k]),
] satisfies [string, string][]).sort((a, b) => b[0].length - a[0].length)

export function matchGodPrefix(raw: string): { key: string; rest: string } | null {
  const plain = raw.replace(/<[^>]*>/g, '').trim()
  const lower = plain.toLowerCase()
  for (const [alias, key] of godAliases) {
    if (lower === alias) return { key, rest: '' }
    if (lower.startsWith(alias + ' ')) return { key, rest: plain.slice(alias.length + 1) }
  }
  return null
}

export function exactGodName(name: string, translate: (text: string) => string): string | null {
  const match = matchGodPrefix(name)
  return match && !match.rest ? translate(match.key) : null
}

export function godKey(name: string): string {
  return matchGodPrefix(name)?.key ?? name
}

export function godDisplayName(raw: string, translate: (text: string) => string): string {
  const key = godKey(raw)
  if (!epithets.has(key)) return translate(raw)
  const name = translate(key)
  if (raw.toLowerCase() === key.toLowerCase()) return name
  const generated = key === 'Jiyva' ? /^Jiyva\s+(.+?)\s+the Shapeless$/i.exec(raw)?.[1] : undefined
  const title = epithets.get(key)
  return `${name}${generated ? ` ${generated}` : ''}${title ? `，${title}` : ''}`
}

// These are complete messages, not a general replacement of god names in prose.
const divineEffectLines = new Map([
  ['accepts your kill.', '接受了你的击杀献祭。'], ['accepts your kill!', '接受了你的击杀献祭！'],
  ['accepts your offering.', '收下了你的献礼。'], ['accepts your prayer.', '回应了你的祈祷。'],
  ['accepts your worship.', '接纳了你的信奉。'], ['welcomes you!', '欢迎你加入！'],
  ['welcomes you back!', '欢迎你重归信仰！'], ['has abandoned you.', '已将你抛弃。'],
  ['is pleased with you.', '对你很满意。'], ['is very pleased with you.', '对你十分满意。'],
  ['is displeased with you.', '对你颇为不满。'], ['is angry with you.', '对你很生气。'],
  ['is mollified.', '的怒火已经平息。'], ['is no longer angry with you.', '已经息怒。'],
  ['forgives your inadvertent transgression.', '宽恕了你的无心之过。'],
  ['does not appreciate your attack on a friend!', '对你攻击友军的行为很不满！'],
  ['protects you from harm!', '庇护了你，使你免受伤害！'], ['protects you from harm.', '庇护了你，使你免受伤害。'],
  ['saves your life!', '救了你一命！'], ['blesses you!', '赐福于你！'],
  ['grants you a gift!', '赐予你一份礼物！'], ['grants you a gift.', '赐予你一份礼物。'],
  ['grants you divine favour.', '赐予你神恩。'], ['grants you renewed power.', '让你重获神力。'],
  ['restores your health!', '为你恢复了生命！'], ['restores your magic!', '为你恢复了魔力！'],
  ['appreciates your sacrifice.', '对你的献祭很满意。'], ['appreciates your killing of a heretic priest.', '赞许你除掉了异教祭司。'],
  ['accepts your sacrifice.', '接受了你的献祭。'], ['accepts your sacrifice!', '接受了你的献祭！'],
  ['claims a new guest.', '迎来了一位新客。'], ['roars with approval!', '发出赞许的咆哮！'],
  ['is watching you.', '正注视着你。'], ['takes note of your kill.', '注意到了你的战果。'],
  ['strikes the hour, and time shudders.', '敲响报时钟，时间随之震颤。'],
  ['rains destruction down upon you!', '降下毁灭之力惩罚你！'],
  ['sends minions to punish you.', '派来爪牙惩罚你。'],
  ['sends a minion to punish you.', '派来一名爪牙惩罚你。'],
  ['sends servants to punish you.', '派来仆从惩罚你。'],
  ['sends a servant to punish you.', '派来一名仆从惩罚你。'],
  ['binds you in chains!', '用锁链束缚了你！'],
  ['tears away your strength and self-control!', '夺去了你的力量和自制力！'],
  ['sends monsters to punish you.', '派来怪物惩罚你。'],
  ['sends a monster to punish you.', '派来一只怪物惩罚你。'],
  ['sends forces against you!', '派兵来对付你！'],
  ['draws you home!', '把你拉回了祂的领域！'],
  ['makes you draw from the deck of Punishment.', '迫使你从惩罚牌组中抽牌。'],
  ['weaves the shadows around you into monsters.', '将你周围的阴影织成了怪物。'],
  ['turns your own shadow against you.', '让你自己的影子反过来攻击你。'],
  ['tears the darkness away from you.', '从你身边扯走了黑暗。'],
  ['incites the elements against you!', '驱使元素攻击你！'],
  ['strips away your elemental protection.', '夺去了你的元素防护。'],
  ['causes a mighty clap of thunder!', '引发了一声震雷！'],
  ['burns the ground from beneath your feet!', '烧毁了你脚下的地面！'],
  ['blasts you with cleansing flame!', '以净化烈焰轰击你！'],
  ['smites you!', '降下神击惩罚你！'],
])

const divineEffectStandalone = new Map([
  ['You hear Kikubaaqudgha cackling.', '你听见了奇库巴库哈的怪笑。'],
  ["Kikubaaqudgha's malice focuses upon you.", '奇库巴库哈的恶意锁定了你。'],
  ['Mutagenic energy floods into your body!', '诱变能量涌入你的身体！'],
  ['Plants grow around you in an ominous manner.', '植物在你周围生长，透着不祥的气息。'],
  ['You feel overwhelmed by the shadows around you.', '你感到自己快要被周围的阴影吞没。'],
])

export function divineEffectMessage(text: string, translate: (text: string) => string): string | null {
  const fee = /^Gozag exacts a cancellation fee of (\d+) gold\.$/.exec(text)
  if (fee) return `哥萨戈收取了 ${fee[1]} 枚金币的取消费。`
  const binding = /^You bind (.+) in chains and feel the brush of Ashenzari's sight against your mind\.$/.exec(text)
  if (binding) return `你用锁链束缚了${translate(binding[1])}，感到艾申扎利的目光掠过你的心灵。`
  const vigour = /^(.+) grants you and your allies divine vigour\.$/.exec(text)
  if (vigour) return `${translate(vigour[1])}赐予你和盟友神圣活力。`
  const bauble = /^You grip the centipede bauble in your (hand|hands|claw|tentacle) and it winds around your (arm|hand|tentacle) and fuses with it\.$/.exec(text)
  if (bauble) {
    const parts: Record<string, string> = { hand: '手', hands: '双手', claw: '爪子', tentacle: '触手', arm: '手臂' }
    return `你用${parts[bauble[1]]}握紧蜈蚣饰物，它缠住你的${parts[bauble[2]]}，与之融为一体。`
  }
  const standalone = divineEffectStandalone.get(text)
  if (standalone) return standalone
  const change = /^You can (now|once again|no longer) (.+?)([.!])$/.exec(text)
  if (change) {
    const verb = actions.get(change[2])
    const state = change[1] === 'no longer' ? '已无法' : change[1] === 'now' ? '现在可以' : '又可以'
    if (verb) return '你' + state + verb + (change[3] === '!' ? '！' : '。')
  }
  const matched = matchGodPrefix(text)
  if (!matched || !matched.rest) return null
  const effect = divineEffectLines.get(matched.rest)
  return effect ? `${translate(matched.key)}${effect}` : null
}

// The engine adds “You can” and a full stop to the lower-case entries.
const actions = new Map(Object.entries({
  'armour yourself in flame': '披上火焰护甲', 'attempt to pacify hostile creatures': '尝试安抚敌对生物',
  'banish your foes': '放逐敌人', 'bend time to slow others': '扭曲时间，让其他生物减速',
  'bind living souls': '束缚生者的灵魂', "bribe branches to halt enemies' attacks and recruit allies": '贿赂地牢分支中的敌人，使其停手或成为盟友',
  'briefly move at supernatural speeds': '短暂地以超自然速度移动', 'bring forth the wretched and dying': '召来濒死的苦难者',
  'call a swarm of foxfires against your foes': '召唤一群狐火攻击敌人', 'call acidic ooze from nearby walls': '从附近墙壁召出酸性软泥',
  'call in reinforcements': '召来援军', 'call upon Elyvilon for divine vigour': '祈求艾利维隆赐予神圣活力',
  'call upon nature to destroy your foes': '召唤自然之力摧毁敌人', "call upon nature's wrath in a wide area around you": '在周围大范围内唤起自然之怒',
  'call upon Sif Muna for magical energy': '向西芙·穆娜祈求魔力', 'call upon Sif Muna to cast any spell from your library': '请求西芙·穆娜协助施放法术库中的任意法术',
  'call upon the Shining One for a divine shield': '向光辉者祈求神圣护盾', 'call upon Trog for regeneration and willpower': '向特洛格祈求再生和意志加护',
  'call upon Zin for vitalisation': '向辛祈求活力', 'call upon Zin to create a sanctuary': '请求辛开辟圣域',
  'call upon Zin to imprison the lawless': '请求辛囚禁不法者', 'channel blasts of cleansing flame': '引导净化烈焰爆发',
  'choose one out of three cards': '从三张牌中选一张', 'comfort your suffering allies': '抚慰受苦的盟友',
  'corrupt the fabric of space': '腐化空间的结构', 'deal four cards at a time': '一次打出四张牌',
  'depart the Abyss': '离开深渊', 'donate money to Zin': '向辛捐献金币', 'draw from decks of power': '从神力牌组中抽牌',
  'encircle yourself with summoned briar patches': '召唤荆棘丛环绕自己', "engulf your surroundings in Yredelemnul's grip": '让伊莱德莱姆努尔的枷锁笼罩四周',
  'enter into single combat with a foe': '与一名敌人决斗', 'freely open your mind to new spells': '自由遗忘法术，为新法术腾出空间',
  'fund merchants seeking to open stores in the dungeon': '资助商人在地牢开店', 'gain great but temporary skills': '暂时大幅提升技能',
  'gain health from killing': '击杀时恢复生命', 'gain magical power from killing': '击杀时恢复魔力',
  'gate yourself to the Abyss': '开启通往深渊的门', 'gather your power into a mighty leap': '聚集力量，发动强力跳跃',
  'give life to nearby clouds': '赋予附近的云团生命', 'go berserk at will': '主动进入狂暴状态',
  'grow a ballistomycete': '培育一株喷射菌', 'grow an oklob plant': '培育一株喷酸植物',
  'heal and attempt to pacify others': '治疗并尝试安抚其他生物', 'heal and protect your ancestor': '治疗并保护先祖',
  'heal your body and restore your magic': '恢复生命和魔力', 'hurl gouts of umbral torchlight': '掷出股股暗影火焰',
  'inflict damage on those overly hasty': '伤害行动过于迅速的生物', 'invoke the sign of ruin': '发动毁灭印记',
  "light the black torch and reap souls in Yredelemnul's name": '点燃黑色火炬，以伊莱德莱姆努尔之名收割灵魂',
  'lightly attack monsters by moving around them': '绕着怪物移动时对其发动轻击', 'merge with and destroy a victim': '与目标融为一体并将其摧毁',
  'mislead enemies by swapping places with your shadow': '与影子互换位置以迷惑敌人', 'pass through a line of other dancers': '穿过一列其他舞者',
  'perform airborne attacks': '发动空中攻击', 'perform damaging attacks by moving towards foes': '向敌人移动时发动突进攻击',
  'petition Gozag for potion effects': '向哥萨戈求取药水效果', 'provide healing for yourself': '治疗自己',
  'purchase blessings with gold': '用金币购买祝福', 'purify yourself': '净化自身', 'rally a vengeful horde': '集结一支复仇大军',
  'recall your ancestor': '召回先祖', 'recall your apostles': '召回使徒', 'recall your undead harvest': '召回收割来的亡灵',
  "recite Zin's Axioms of Law": '诵读辛的律法箴言', "remember your ancestor's identity": '回忆先祖的身份',
  'rocket upward and away, once': '向上冲离此处，仅限一次', 'smite your foes': '惩击敌人', 'speed up your combat': '加快战斗动作',
  'stack five cards from your decks': '从牌组中选取并排列五张牌', 'step out of the flow of time': '暂时脱离时间之流',
  'stomp with the beat': '踩着节拍跺脚', 'summon a divine warrior': '召唤神圣战士',
  'summon a storm of heavenly clouds to empower your attacks': '召来天界云暴以强化攻击', 'summon an infernal servant of Makhleb': '召唤马科列布的炼狱仆从',
  'surround yourself with impenetrable night': '以无法穿透的黑夜笼罩自己', 'swap creatures with your ancestor': '让生物与先祖互换位置',
  'transform dungeon walls and trees into plant allies': '将地牢的墙壁和树木变成植物盟友', 'turn your foes to slime': '将敌人变成软泥',
  "unleash an enemy's spells as if they were a marionette": '像操控傀儡一样驱使敌人施放法术', "unleash Makhleb's destructive might": '释放马科列布的毁灭之力',
  'walk on water': '在水面行走', 'warp the flow of time around you': '扭曲周围的时间流', 'wreak a terrible wrath on your foes': '向敌人降下可怕的神怒',
}))

const passives = new Map(Object.entries({
  'Ashenzari identifies your possessions.': '艾申扎利会鉴定你的物品。', 'Ashenzari keeps your mind clear.': '艾申扎利使你保持头脑清醒。',
  "Ashenzari protects you from the dungeon's malevolent forces.": '艾申扎利保护你免受地牢邪恶力量的侵害。',
  'Ashenzari reveals the structure of the nearby dungeon.': '艾申扎利揭示附近地牢的结构。', 'Ashenzari reveals the unseen.': '艾申扎利让你看见隐形事物。',
  'Ashenzari warns you of distant threats and treasures.': '艾申扎利会提醒你远处的危险与宝藏。', 'Ashenzari shows you where magical portals lie.': '艾申扎利会指示魔法传送门的位置。',
  'Ashenzari will no longer identify your possessions.': '艾申扎利不再鉴定你的物品。',
  'Beogh will send orc apostles to challenge you in battle as you gain piety.': '获得虔诚时，比欧弗会派兽人使徒向你发起挑战。',
  'Cheibriados slows the effects of poison on you.': '切布理亚多会减缓毒素对你的作用。', 'Dithmenos quiets all noise in your surroundings.': '迪斯姆诺会减弱你周围的一切噪音。',
  'Elyvilon prevents you from doing harm to neutral creatures.': '艾利维隆不允许你伤害中立生物。', "Gozag turns your defeated foes' bodies to gold.": '哥萨戈会把被你击败的敌人的尸体变成金币。',
  'Jiyva protects you from corrosive effects.': '吉瓦保护你免受腐蚀。', 'Jiyva will mutate your body as you gain piety.': '获得虔诚时，吉瓦会让你的身体发生变异。',
  'Kikubaaqudgha protects you from necromantic miscasts and death curses.': '奇库巴库哈保护你免受死灵术施法失误和死亡诅咒的影响。',
  'Kikubaaqudgha protects you from unholy torment.': '奇库巴库哈保护你免受邪恶折磨。',
  'Kikubaaqudgha will grant you forbidden knowledge or bloody your weapon with pain... once.': '奇库巴库哈会赐予你禁忌知识，或为武器附上痛苦之力，仅限一次。',
  'Kikubaaqudgha will grant you forbidden knowledge.': '奇库巴库哈会赐予你禁忌知识。',
  'Lugonu may banish nearby foes when other gods try to punish you.': '其他神试图惩罚你时，卢格努可能放逐附近敌人。',
  'Lugonu protects you from the effects of unwielding distortion weapons.': '卢格努保护你免受卸下扭曲武器的负面效果。',
  'Lugonu will corrupt your weapon with distortion... once.': '卢格努会为你的武器附上扭曲之力，仅限一次。',
  'Makhleb will allow you to brand your body with an infernal mark... once.': '马科列布会允许你在身上烙下炼狱印记，仅限一次。',
  'Nemelex will gift you decks of power as you gain piety.': '获得虔诚时，尼姆雷斯·索布会赐予你神力牌组。',
  'Okawaru requires that you fight alone, and prevents you from gaining allies.': '奥卡瓦鲁要求你独自战斗，不允许你获得盟友。',
  'Okawaru will gift you throwing weapons as you gain piety.': '获得虔诚时，奥卡瓦鲁会赐予你投掷武器。',
  'Okawaru will grant you a choice of armour... once.': '奥卡瓦鲁会让你选一件护甲，仅限一次。',
  'Okawaru will grant you a choice of weapons... once.': '奥卡瓦鲁会让你选一件武器，仅限一次。',
  'Qazlal grants you and your divine allies immunity to clouds.': '卡兹拉尔让你和你的神赐盟友免受云团影响。',
  'Sif Muna will gift you books as you gain piety.': '获得虔诚时，西芙·穆娜会赐予你法术书。',
  'The Shining One sometimes blesses your followers when you slay foes.': '击杀敌人时，光辉者有时会祝福你的追随者。',
  'The Shining One will bless your weapon with holy wrath... once.': '光辉者会为你的武器附上神圣之怒，仅限一次。',
  'The storm surrounding you is powerful enough to repel missiles.': '环绕你的风暴已足以偏转飞射物。',
  'Trog will gift you melee weapons as you gain piety.': '获得虔诚时，特洛格会赐予你近战武器。',
  'Uskayaw will force your foes to helplessly watch your dance.': '乌斯卡亚会迫使敌人只能眼看着你跳舞，无法行动。',
  'Uskayaw will force your foes to share their pain.': '乌斯卡亚会迫使敌人分担彼此受到的伤害。',
  'Vehumet aids your destructive spells.': '维胡梅特会协助你施放毁灭法术。', 'Vehumet extends the range of your destructive spells.': '维胡梅特会延长毁灭法术的射程。',
  'You and your allies can gain power from killing the unholy and evil.': '你和盟友可以通过击杀邪恶或亵渎的生物获得力量。',
  'You can gain power from killing the unholy and evil.': '你可以通过击杀邪恶或亵渎的生物获得力量。',
  'You are resistant to fire.': '你拥有火焰抗性。', 'You are surrounded by a storm.': '你被风暴环绕。', 'You can walk through plants and fire through allied plants.': '你可以穿过植物，也可以隔着友方植物射击。',
  'You drain nearby creatures when transferring your ancestor.': '转移先祖时，你会汲取附近生物的生命力。',
  'You may expel jellies when seriously injured.': '重伤时，你可能排出果冻怪。', 'You now exude an aura of power that intimidates your foes.': '你散发出的力量光环会震慑敌人。',
  'Your ancestor manifests to aid you.': '你的先祖会现身帮助你。', 'Your aura of power can strike those that harm you.': '你的力量光环可能反击伤害你的生物。',
  'Your summoned allies will not expire while fighting evil.': '你召唤的盟友与邪恶生物战斗时，不会因持续时间结束而消失。',
  'Yredelemnul will gift you temporary undead servants when you light the torch.': '点燃火炬时，伊莱德莱姆努尔会赐予你临时的亡灵仆从。',
  'Zin will cleanse your potions of mutation.': '辛会净化你的变异药水。',
  'Orcs frequently recognise you as Beogh\'s chosen one.': '兽人经常认出你是比欧弗的选民。',
  'Orcs sometimes recognise you as one of their own.': '兽人有时会把你视为自己人。',
  'The Shining One prevents you from stabbing unaware foes.': '光辉者不允许你偷袭毫无察觉的敌人。',
  'Foes that die within your umbra may be raised as undead servants.': '死在你暗影范围内的敌人可能成为亡灵仆从。',
  'Your Destruction will be augmented by one of the Four Hells.': '四大地狱之一将强化你的毁灭神力。',
  'Jiyva will unlock the Slime Pits vaults.': '吉瓦会开启史莱姆洞窟的宝库。', 'None.': '无。',
}))

export function grantedPower(plain: string, translate: (text: string) => string): string | undefined {
  const exact = passives.get(plain)
  if (exact) return exact
  const action = /^You can (.+)\.$/.exec(plain)
  const verb = action && actions.get(action[1])
  if (verb) return `你可以${verb}。`
  const protection = /^(.+?) (carefully|often|sometimes|occasionally|always|rarely|completely|mostly|partially) (guards your life|shields you from chaos|shields you from Hell|shields you from negative energy)\.$/.exec(plain)
  if (protection && epithets.has(godKey(protection[1]))) {
    const degree = { carefully: '尽心', often: '经常', sometimes: '有时', occasionally: '偶尔', always: '始终', rarely: '很少', completely: '完全', mostly: '在很大程度上', partially: '部分' }
    const effect = { 'guards your life': '保护你的性命', 'shields you from chaos': '保护你免受混沌影响', 'shields you from Hell': '保护你免受地狱影响', 'shields you from negative energy': '保护你免受负能量伤害' }
    return `${translate(godKey(protection[1]))}${degree[protection[2] as keyof typeof degree]}${effect[protection[3] as keyof typeof effect]}。`
  }
  return undefined
}
