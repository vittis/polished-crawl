// Supplements for descriptions missing from the bundled Chinese catalogue.
export const abilityProse: Record<string, string> = {
  Recite: '短时间向附近怪物宣讲津的律法。宣讲结束后，短时间内无法再次宣讲。\n\n宣讲会对混沌与不洁生物造成强力的伤害性效果，对亡灵和恶魔施以较轻的惩戒，并使其他有智慧的生物陷入混乱。异端与其他神祇的祭司受到的惩罚更重。祈神技能和虔诚度会提高效果。',
  'Divine Shield': '在身前召出一面耀眼的盾牌。光辉之神托起盾牌，必定挡住接下来数次普通盾牌能够格挡的攻击。远程攻击会被反射，近战攻击者可能被闪光短暂致盲。\n\n神盾格挡一定次数后消失。祈神技能越高，可格挡的次数越多。',
  'Recall Undead Harvest': '将地牢各处的亡灵追随者召回到你身边。',
  Heroism: '暂时提高所有进攻与防御战斗技能。祈神技能越高，持续时间越长。',
  Berserk: '进入狂暴状态，暂时提高生命值、行动速度和近战伤害。脱离战斗后狂暴很快结束，连续击杀可延长狂暴。狂暴时几乎只能移动和近战。狂暴结束后，你会减速，短时间内无法再次狂暴。',
  Purification: '清除中毒、混乱、减速、石化、虚弱和疾病，并完全恢复因汲取而降低的最大生命值。',
  Pacify: '尝试安抚一名敌对生物。成功后，目标会变为中立并尽快离开本层，你会获得它的全部经验值。\n\n神圣与活体生物最容易安抚，亡灵和恶魔依次更难安抚，尤其是有智慧的个体。\n\n无心智或非生物类目标无法被安抚，睡着的怪物也无法被安抚。\n\n祈神技能越高，成功率越高，也能安抚更强的生物。',
  'Divine Alms': '抚慰受苦的友方生物，按祈神技能治疗部分伤势，并清除中毒、混乱、减速、疾病、虚弱、汲取和石化。\n\n受到治疗的召唤生物也可能在此世多停留一小段时间。',
  'Aura of Vigour': '按祈神技能大幅提高生命值和法力上限，当前生命值和法力也按比例提高。\n\n效果持续期间，附近友方生物的生命值翻倍。',
  'Depart the Abyss': '离开深渊，回到进入深渊时的位置。',
  Draw: '从神力牌组中抽一张牌。',
  Smiting: '以神力直接打击目标，伤害随祈神技能提高。\n\n在神圣试炼中，贝奥格不允许你直接对另一名使徒使用此能力。',
  'Wall of Briars': '在身边长出短命的荆棘丛。攻击荆棘的怪物会被尖刺所伤。祈神技能越高，荆棘的生命值越高。',
  'Bend Time': '尝试使所有相邻生物减速。祈神技能越高，效果越难抵抗。',
  Slimify: '在手持武器或双拳上涂抹黏液，将下一次击中的活体或有实体的亡灵变成中立史莱姆。',
  'Curse Item': '诅咒选定的已装备物品，将其束缚在穿戴者身上，直至诅咒连同物品一起被打破。被诅咒的物品无法再附魔或改造。',
  'Potion Petition': '请求戈扎格出售一组药水效果。效果会立即施加在你身上。戈扎格每次提供三组价格各异的效果供你选择。',
  'Purchase Blessing': '按市价请求戈扎格赐予治愈或强化。每次发动时会提供三组随机祝福，效果类似药水，价格各异。看到报价后，必须购买其中一组。',
  Upheaval: '召来岩浆、寒冰、狂风或碎石轰击一小片区域。你和你召出的元素生物不会受伤。祈神技能越高，伤害越大，范围越广。',
  'Draw Out Power': '引出内在力量以恢复生命和法力，并解除困网、蛛网、缠绕、石化、减速和混乱等限制。虔诚度越高，恢复量越大。',
  Stomp: '随舞步重踏地面，冲击波会伤及所有相邻生物。伤害取决于目标当前生命值和你的祈神技能。',
  'Ancestor Life: Elementalist': '将先祖追忆为元素使。元素使体质脆弱，但能从安全距离施放威力强大的破坏法术。此选择永久生效，无法撤销。',
}

// Match the transmitted prose itself so stable and trunk can coexist.
export const abilityProseVariants = new Map([
  ['Harnesses raw chaos (and tempts fate) to cast the following spell without risk of failure:', '驾驭原初混沌、挑战命运，必定成功地施放以下法术：'],
  ['Sends you to a random position one to three floors down, as if you jumped into a shaft trap. It takes some time to dig the shaft, and requires solid, dry ground beneath you. You cannot shaft yourself while standing on stairs or portals or while in watery terrain.', '如同跳入竖井陷阱，将你送到下方一至三层的随机位置。挖掘竖井需要时间，脚下必须是坚实干燥的地面。站在楼梯、传送门或有水的地形上时，无法使用此能力。'],
  ['Casts any spell from your spell library with guaranteed success. You receive a bonus to spell power based on your Invocations skill that is worth 50% more than equivalent levels of training in the relevant skills of the spell itself.', '从法术库中选择任意法术施放，必定成功。威力加成取决于祈神技能，比在该法术相关技能上投入同等等级所获的加成高 50%。'],
  ['Casts any spell from your spell library with guaranteed success. You receive a bonus to spell power based on your Spellcasting skill that is worth the same as equivalent levels of training in the relevant skills of the spell itself.', '从法术库中选择任意法术施放，必定成功。威力加成取决于施法技能，相当于在该法术的相关技能上投入同等等级。'],
  ['For a short time afterward, you may recast the same spell (using the Recast ability), at a greatly reduced piety cost.', '接下来的一小段时间内，可以用「重施」再次施放同一法术，大幅降低虔诚度消耗。'],
  ["Dramatically increases the user's regeneration of magical power for a duration that increases with Invocations skill.", '大幅加快法力恢复。祈神技能越高，持续时间越长。'],
  ["Dramatically increases the user's regeneration of magical power for a duration that increases with Spellcasting skill.", '大幅加快法力恢复。施法技能越高，持续时间越长。'],
  ['Summons huge angry allies to wreak havoc.', '召唤体型巨大的愤怒盟友，让它们大闹一场。'],
  ["The strength of the summoned allies increases with the user's experience level.", '召唤的盟友会随你的经验等级提高而变强。'],
])

export function abilityDetailLine(line: string, translate: (text: string) => string): string | null {
  const plain = line.replace(/<[^>]+>/g, '').trim()
  if (plain === 'Magic contamination') return '魔法污染'
  if (/^Using this now could inflict up to \d+% magic contamination\.$/.test(plain)) return translate(plain)
  if (plain === 'This ability costs:') return '此能力消耗：'
  if (/\bof your maximum possible piety\)/.test(plain)) return line.replace(/\bPiety:/g, '虔诚度：')
    .replace(/\(about (\d+)% of your maximum possible piety\)/, '（约占虔诚度上限的 $1%）')
    .replace(/\(less than 1% of your maximum possible piety\)/, '（不到虔诚度上限的 1%）')
  const spell = /^Recast (.+)$/.exec(plain)?.[1]
  return spell ? `重施：${translate(spell)}` : null
}
