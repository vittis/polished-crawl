// Shared by spell descriptions and the game message that reports the same
// reason when the player tries to cast or memorise. Never used for dispatch.
const reasons = new Map(Object.entries({
  "you're too confused to cast spells.": '你太混乱了，无法施法。',
  "you aren't experienced enough to cast this spell.": '你的经验等级不足，无法施放此法术。',
  'you cannot pay life while functionally dead.': '你处于濒死状态，无法消耗生命施法。',
  "you don't have enough health to cast this spell.": '你的生命值不足，无法施放此法术。',
  "you don't have enough magic to cast this spell.": '你的魔力不足，无法施放此法术。',
  'your magic and health are inextricable.': '你的魔力与生命紧密相连，无法用此法术转换。',
  'your reserves of magic are already full.': '你的魔力已满。',
  'you cannot cast such powerful magic in your current form.': '你当前的形态无法施放如此强大的法术。',
  'you cannot use spells of this school.': '你无法使用这个学派的法术。',
  'you cannot coerce anything to answer your summons.': '你无法强迫任何存在回应你的召唤。',
  'you cannot coerce anything to obey you.': '你无法强迫任何存在服从你。',
  "you can't cast spells right now.": '你现在无法施法。',
  "you can't see any hostile targets that would be affected.": '目前看不到任何会受此法术影响的敌对目标。',
  'your stasis prevents you from teleporting.': '你的静滞状态阻止了传送。',
  'you are still too unstable to blink.': '你还不够稳定，无法再次闪现。',
  'your stasis precludes magical swiftness.': '你的静滞状态使迅捷魔法无法生效。',
  'this spell is already in effect.': '这个法术仍在生效。',
  "you're already travelling as fast as you can.": '你的移动速度已达到上限。',
  "you can't move.": '你无法移动。',
  'this spell is useless without hands.': '没有手就无法使用这个法术。',
  'you need to wait for the ground to become solid again.': '你需要等地面重新变硬。',
  'you cannot be healed further.': '你已无法再获得治疗。',
  'you lack the resilience to cast this spell.': '你的生命力不足，无法施放此法术。',
  "you're too dead.": '你此刻已近乎死亡。',
  "you are already standing in death's doorway.": '你已处于死亡之门状态。',
  "you are still too close to death's doorway.": '你还未从死亡之门的影响中恢复。',
  'your ring of flames would instantly melt the ice.': '环绕你的火焰会立即融化冰层。',
  'you have no blood to sublime.': '你没有血液可供升华。',
  'you need to wait for the winds to calm down.': '你需要等风势平息。',
  'the dungeon can only cope with one malign gateway at a time.': '地牢一次只能容纳一道邪恶之门。',
  'you need more open space to create a gateway.': '你需要更开阔的空间才能打开传送门。',
  'you can only summon one forest at a time.': '你一次只能召唤一片森林。',
  'you need more open space to fit a forest.': '你需要更开阔的空间才能容纳森林。',
  "you aren't next to any passable walls.": '你身边没有可穿越的墙。',
  "you're being held away from the wall.": '你被拽住了，无法靠近墙壁。',
  'necromancy does not work on golden corpses.': '死灵法术对黄金尸体无效。',
  'you are already reaping souls!': '你已经在收割灵魂了！',
  'you are already channelling the dead.': '你已经在引导亡者了。',
  'the air is too still for clouds to form.': '空气过于平静，无法形成云雾。',
  'a magic seal in the gauntlet prevents this spell from working.': '试炼场的魔法封印使此法术无法生效。',
  "you cannot issue another dragon's call so soon.": '你还不能再次发出龙之召唤。',
  'you cannot sustain more frozen ramparts right now.': '你现在无法维持更多冰冻壁垒。',
  'you cannot sustain more bogs right now.': '你现在无法维持更多沼泽。',
  'you cannot wear body armour.': '你无法穿戴躯干护甲。',
  'you have no body armour to summon the spirit of.': '你没有躯干护甲可供召唤甲灵。',
  'you cannot redirect your momentum while unable to move.': '无法移动时，你不能改变动量的方向。',
  'your stasis prevents you from launching yourself.': '你的静滞状态使你无法弹射出去。',
  'you cannot launch yourself while unable to move.': '无法移动时，你不能弹射出去。',
  'you cannot see anything nearby that you can launch.': '附近没有你看得见且能弹射的目标。',
  'there is no room nearby to place a sigil.': '附近没有空位可以放置符印。',
  'your canine familiar is too injured to answer your call.': '你的犬类魔宠伤得太重，无法回应召唤。',
  'local gravity is still too unstable to reorient.': '此处的重力仍不稳定，无法重新定向。',
  'you are already unleashing a barrage of alchemical concoctions!': '你已经在连续发射炼金药剂了！',
  'you must wait for your last cast of this to end!': '你必须等上一次施放的效果结束！',
  'you cannot see far enough to hit anything with this spell.': '你的视野太短，此法术无法击中任何目标。',
  'you must harvest more living souls to recharge this spell.': '你必须收割更多生者的灵魂，才能为此法术充能。',
  'there are no nearby walls to construct a spike launcher in.': '附近没有可安装尖刺发射器的墙壁。',
  'there is no room to construct a sawblade.': '没有空间可以构造锯刃。',
  'you cannot be moved right now.': '你目前无法被移动。',
  'a crocodile could not survive beneath you.': '鳄鱼无法在你脚下存活。',
  'your pet crocodile is still here.': '你的宠物鳄鱼还在这里。',
  'you must imprint a weapon on your paragon first! (use the imprint weapon ability)': '你必须先用「铭刻武器」能力给你的白金典范铭刻武器！',
  'your paragon is already deployed, but not yet charged.': '你的白金典范已部署，但尚未充能。',
  'you are already charging a fortress blast.': '你已经在为堡垒爆击蓄力了。',
  'you need to wait for the hot winds to gather around you again.': '你需要等热风再次在身边聚集。',
  'you need no library to learn spells.': '你不需要法术库就能学习法术。',
  'your library has no spells.': '你的法术库里没有法术。',
  'you already know all available spells.': '你已掌握所有可用法术。',
  'you cannot currently memorise any of the available spells because you cannot use those schools of magic.': '你无法使用这些法术所属的学派，因此目前无法记忆任何可用法术。',
  'you cannot memorise any of the available spells.': '你无法记忆任何可用法术。',
  "you can't memorise any new spells for an unknown reason; please file a bug report.": '出现未知错误，无法记忆新法术；请提交错误报告。',
  'you already know that spell!': '你已经掌握那个法术了！',
  'your mind is already too full of spells!': '你记忆的法术数量已达上限！',
  "you're too inexperienced to learn that spell!": '你的经验等级不足，无法学习那个法术！',
  "you can't memorise that many levels of magic yet!": '你剩余的法术等级不够，无法记忆那个法术！',
  "you haven't found that spell!": '你还没找到那个法术！',
  'this spell is impossible to cast!': '你无法成功施放此法术！',
  "you don't know of any spells!": '你还没有发现任何法术！',
  "you don't know any spells that your servitor could cast!": '你没有掌握法术仆从能施放的法术！',
}))

export function spellReason(text: string, name: (source: string) => string): string | null {
  const plain = text.replace(/\s+/g, ' ').trim()
  const lower = plain.toLowerCase()
  const known = reasons.get(lower)
    ?? reasons.get(lower.replace(/\bcan't\b/g, 'cannot'))
    ?? reasons.get(lower.replace(/\bcannot\b/g, "can't"))
    ?? reasons.get(lower.replace(/\bare not\b/g, "aren't"))
    ?? reasons.get(lower.replace(/\bdo not\b/g, "don't"))
    ?? reasons.get(lower.replace(/\byou are\b/g, "you're"))
  if (known) return known
  const god = /^(.+) (?:won't|will not) allow you to cast this spell\.$/.exec(plain)
  return god ? `${name(god[1])}不允许你施放此法术。` : null
}

export function spellRestriction(text: string, name: (source: string) => string): string | null {
  const plain = text.replace(/\s+/g, ' ').trim()
  const noEffect = /^This spell would have no effect right now because (.+)$/.exec(plain)
  const blocked = /^You (?:cannot|can't) (cast|memorise) (this spell|[^:\n]+): (.+)$/.exec(plain)
  const reason = spellReason(noEffect?.[1] ?? blocked?.[3] ?? plain, name)
  if (!reason) return null
  if (noEffect) return `${reason.replace(/[。！]$/, '，')}施放它不会产生效果。`
  if (blocked) {
    const verb = blocked[1] === 'cast' ? '施放' : '记忆'
    const target = blocked[2] === 'this spell' ? '此法术' : name(blocked[2])
    return `无法${verb}${target}：${reason}`
  }
  return reason
}
