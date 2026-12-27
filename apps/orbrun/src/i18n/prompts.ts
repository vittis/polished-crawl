import { isZh, t, tItem, tTitle, tMore } from './index'
import { branchPlaceZh } from './branches'
import { godDisplayName } from './gods'
import { spellReason } from './spell-reasons'

const labels = new Map([
  ['Yes', '是'], ['No', '否'], ['Always', '总是'], ['Cancel', '取消'], ['Confirm', '确认'],
  ['Shout!', '大喊！'], ['Attack new target', '攻击新目标'], ['Retreat!', '撤退！'],
  ['Stop attacking', '停止攻击'], ['Guard the area', '守住此处'], ['Follow me', '跟我来'],
  ['(S)trength', '(S) 力量'], ['(I)ntelligence', '(I) 智力'], ['(D)exterity', '(D) 敏捷'],
  ['Are you sure you want to leave the Dungeon?', '确定要离开地牢吗？'],
  ['Are you sure you want to abandon this character and quit the game?', '确定要放弃当前角色并退出游戏吗？'],
  ['Please answer Yes or No.', '请选择「是」或「否」。'],
  ['Really attack?', '确定要攻击吗？'],
  ['Really target yourself?', '确定要以自己为目标吗？'],
  ['Are you sure?', '确定继续吗？'],
  ['Really renounce your faith, foregoing its fabulous benefits?', '确定要放弃信仰，以及它带来的丰厚恩惠吗？'],
  ['Really repeat movement command while danger is nearby?', '危险就在附近。确定要重复移动指令吗？'],
  ['You will be unable to climb back up again until you either destroy or join the power ruling this place. Continue?', '在消灭或加入统治此地的势力之前，你将无法再爬上来。继续吗？'],
  ['You cannot see any enemies that you can affect. Speak a word of chaos anyway?', '视野内没有可受影响的敌人。仍要念出混沌之语吗？'],
  ['Keep equipping yourself?', '继续穿戴装备吗？'],
  ['Keep transforming yourself?', '继续变形吗？'],
  ['Keep imbuing your servitor?', '继续给你的仆从注魔吗？'],
  ['If you enter this portal you might not be able to return immediately. Continue?', '进入这扇传送门后，你可能无法立即返回。继续吗？'],
  ['If you enter this portal, the magical contamination on the other side will temporarily mutate you thrice. Continue?', '进入这扇传送门后，另一侧的魔法污染会让你暂时获得三次变异。继续吗？'],
  ['This entrance appears to skip some branches and may be quite dangerous. Continue anyway?', '这个入口似乎会跳过某些分支，可能相当危险。仍要继续吗？'],
  ['Enter transporter anyway?', '仍要进入传送装置吗？'],
  ['Enter next level anyway?', '仍要进入下一层吗？'],
  ['Are you sure you want to leave this ziggurat?', '确定要离开这座金字塔吗？'],
  ['Are you sure you want to leave this trove?', '确定要离开这座宝藏室吗？'],
  ['Really leave the ziggurat figurine behind?', '确定要丢下金字塔雕像吗？'],
  ['Really leave the Orb behind?', '确定要丢下宝珠吗？'],
  ['Really go through this one-way escape hatch?', '确定要穿过这个单向逃生口吗？'],
  ['Really dive through this shaft in the floor?', '确定要跳进地板上的竖井吗？'],
  ['Are you sure you want to shaft yourself?', '确定要让自己坠入竖井吗？'],
  ['Are you sure you want to pick up this pile of gold now?', '确定要现在拾取这堆金币吗？'],
  ['Casting this now could dangerously contaminate you. Continue?', '现在施放这个法术可能让你遭受危险程度的魔法污染。继续吗？'],
  ['You might harm nearby allies! Ignite poison anyway?', '你可能伤到附近的盟友！仍要点燃毒素吗？'],
  ["You can't see anything there. Cast anyway?", '你看不见那里有什么。仍要施法吗？'],
  ["You can't see a target there. Cast anyway?", '你看不见那里的目标。仍要施法吗？'],
  ['The unravelling is likely to hit you. Continue anyway?', '这次瓦解很可能波及你。仍要继续吗？'],
  ["You can't see anything, release a tremorstone anyway?", '你什么也看不见。仍要释放震石吗？'],
  ["You can't see anything. Try to condense clouds anyway?", '你什么也看不见。仍要尝试凝聚云雾吗？'],
  ['Really abort (and waste the scroll)?', '确定要中止并浪费这张卷轴吗？'],
  ['Really abort (and waste the card)?', '确定要中止并浪费这张卡牌吗？'],
  ['Replace your current stack?', '要替换当前的牌叠吗？'],
  ['You have fewer than five cards, stack them anyway?', '你的卡牌不足五张。仍要叠牌吗？'],
  ["There's fewer than three cards, still triple draw?", '剩下的卡牌不足三张。仍要三连抽吗？'],
  ['There are no victims visible. Siphon anyway?', '视野内没有可汲取的目标。仍要汲取吗？'],
  ['Do you wish to donate half of your money?', '要捐出一半的钱吗？'],
  ['Are you sure you wish to flee a divine trial? This will place you under penance!', '确定要逃离神明的试炼吗？你将因此受到神罚！'],
  ['Your vengeful prayer will end if you leave here. Continue?', '离开这里会结束你的复仇祷告。继续吗？'],
  ['There are friendlies around; are you sure you want to hurt them?', '附近有友方单位。确定要伤害他们吗？'],
  ['There are friendlies around, are you sure you want to hurt them?', '附近有友方单位。确定要伤害他们吗？'],
  ['There are no visible enemies. Unleash your apocalypse anyway?', '视野内没有敌人。仍要释放末日吗？'],
  ['Do you really want to make this sacrifice?', '确定要作出这项牺牲吗？'],
  ['Do you really want to reject the sacrifices Ru is offering?', '确定要拒绝鲁提出的牺牲选项吗？'],
  ['Still begin transforming?', '仍要开始变形吗？'],
  ['This transformation would significantly lower your maximum hit points. Transform anyway?', '这次变形会大幅降低你的生命上限。仍要变形吗？'],
  ["Becoming undead will pull you out of death's doorway! Transform anyway?", '变成亡灵会结束你的死亡之门状态！仍要变形吗？'],
  ['Leaving this form will destroy all of your potions of mist! Transform anyway?', '解除当前形态会摧毁你所有的迷雾药水！仍要变形吗？'],
  ['Really drink that potion of mutation while resistant to mutation?', '你目前能抵抗变异。确定要喝下这瓶变异药水吗？'],
  ['Really rest while Zot is near?', '佐特已逼近。确定要休息吗？'],
  ['Really explore while Zot is near?', '佐特已逼近。确定要探索吗？'],
  ['Are you sure you want to fizzle?', '确定要让这次施放落空吗？'],
  ['Animating this weapon would place you under penance. Really cast this spell?', '使这件武器活化会招致神罚。确定要施放这个法术吗？'],
  ['Casting this spell will place you under penance. Really cast?', '施放这个法术会招致神罚。确定要施放吗？'],
  ['Put travel exclusion on door?', '要将这扇门设为自动旅行禁行点吗？'],
  ["There's no one hasty visible. Invoke Slouch anyway?", '视野内没有急速行动的目标。仍要发动迟滞吗？'],
  ["You can't see any enemy this would conceal you from. Use anyway?", '视野内没有可借此避开其视线的敌人。仍要使用吗？'],
  ["You can't see anything there. Try transferring anyway?", '你看不见那里有什么。仍要尝试转移吗？'],
  ['Save game and exit?', '保存游戏并退出吗？'],
  ['Really walk into a travel-excluded area?', '确定要走进自动旅行的禁行区域吗？'],
  ['Are you sure you want to leave the Dungeon? This will make you lose the game!', '确定要离开地牢吗？离开将输掉这局游戏！'],
  ['Press Esc to close, arrows/pgup/pgdn to scroll.', '按 Esc 关闭；按方向键、PgUp 或 PgDn 滚动。'],
  ['That beam is likely to hit you. Continue anyway?', '这道射线很可能击中你。仍要继续吗？'],
  ["You can't see any susceptible monsters within range! (Use Z to cast anyway.)", '射程内看不到可受影响的怪物！（按 Z 强制施法。）'],
  ['Aim the phial where?', '要将水瓶瞄准哪里？'],
  ['No monsters, items or features are visible.', '视野内没有怪物、物品或地形特征。'],
  ["There's something in the way.", '有东西挡住了。'],
  ["You can't see that place.", '你看不见那里。'],
  ['That would be overly suicidal.', '那样做太危险了。'],
  ['That would be pointless.', '那样做没有意义。'],
  ["Sorry, you can't target yourself.", '你无法以自己为目标。'],
  ["You can't see any item there.", '你看不见那里有任何物品。'],
  ['Marked for pickup.', '已标记为待拾取。'],
  ["This spell doesn't need a beam path.", '这个法术无需射线路径。'],
  ['There are no valid targets to list.', '没有可列出的有效目标。'],
  ['You cannot set exclusions on this level.', '你无法在这一层设置禁行区。'],
  ['Placed new exclusion.', '已设置新的禁行区。'],
  ['Removed exclusion.', '已移除禁行区。'],
  ['Reduced exclusion size to a single square.', '禁行区已缩小为一格。'],
  ['No reachable target in view!', '视野内没有可到达的目标！'],
  ['Increase (S)trength, (I)ntelligence, or (D)exterity?', '要提升力量 (S)、智力 (I)，还是敏捷 (D)？'],
  ['Your frozen ramparts will break if you move. Continue?', '移动会打破你的冰封壁垒。继续吗？'],
  ['Your icy armour will break if you move. Continue?', '移动会打破你的冰甲。继续吗？'],
  ['Your icy armour and frozen ramparts will break if you move. Continue?', '移动会打破你的冰甲和冰封壁垒。继续吗？'],
  ['The barbs in your skin will harm you if you move. Continue?', '移动会让扎在你皮肤里的倒刺伤到你。继续吗？'],
  ['Are you sure you want to cancel this blink?', '确定要取消这次闪现吗？'],
  ['Are you sure you want to cancel this hop?', '确定要取消这次跳跃吗？'],
  ['Really hailstorm near your ice beast and hoarfrost cannons?', '确定要在你的冰兽和白霜炮附近施放冰雹风暴吗？'],
  ['Confirm with . or Enter, or press ? or * to list all spells.', '按 . 或 Enter 确认；按 ? 或 * 列出所有法术。'],
  ['Cast which spell? (? or * to list)', '要施放哪个法术？（按 ? 或 * 列出法术）'],
  ['You are unable to access your magic!', '你无法调用自己的魔力！'],
  ['Something interferes with your magic!', '有东西干扰了你的魔力！'],
  ['You lose access to your magic!', '你失去了施展魔法的能力！'],
  ['Sorry, this spell works on others only.', '这个法术只能对其他生物施放。'],
  ['You stop channelling waves of flame.', '你停止引导火焰波。'],
  ['You stop channelling your searing ray.', '你停止引导灼热射线。'],
  ['The insufficient charge dissipates harmlessly.', '蓄积的能量不足，随后自行消散了。'],
  ['You stop assembling your clockwork bee.', '你停止组装发条蜂。'],
  ["You can't see any susceptible monsters within range!", '射程内看不到可受影响的怪物！'],
  ['Press: ? - help, Shift-Dir - straight line', '按键：? - 帮助，Shift + 方向键 - 直线瞄准'],
  ['Press: ? - help, Dir - look around, f - activate', '按键：? - 帮助，方向键 - 环顾，f - 激活'],
  ['Press: ? - help, Dir - move target', '按键：? - 帮助，方向键 - 移动准星'],
  ['Press: ? - help, . - travel', '按键：? - 帮助，. - 前往'],
  ['Press: ? - help, . - travel, g - get item', '按键：? - 帮助，. - 前往，g - 拾取物品'],
  ['Press: ? - help, v - describe, . - travel', '按键：? - 帮助，v - 描述，. - 前往'],
  ['Press: ? - help, v - describe, . - travel, g - get item', '按键：? - 帮助，v - 描述，. - 前往，g - 拾取物品'],
  ['Press: ? - help, Q - select action, ( or ) - cycle', '按键：? - 帮助，Q - 选择动作，( 或 ) - 切换'],
  ['Shift-Dir - straight line', 'Shift + 方向键 - 直线瞄准'],
  ['Search for what [Enter for "."]?', '要搜索什么？[按 Enter 搜索「.」]'],
  ['What level of the Vaults? (default 1, ? - help)', '要前往宝库的哪一层？（默认 1，? - 帮助）'],
])

const legacySpecies = new Map([
  ['Armataur', '甲尾人'], ['Lava Orc', '熔岩兽人'], ['Vampire', '吸血鬼'],
])

const itemWarningActions: Record<string, string> = {
  equip: '装备', unequip: '卸下', wield: '持握', unwield: '收起', wear: '穿戴',
  'take off': '脱下', 'put on': '戴上', remove: '摘下', drop: '丢下',
  'pick up': '拾取', read: '阅读', quaff: '饮用', drink: '喝下', evoke: '发动',
  zap: '发动', fire: '发射', throw: '投掷', use: '使用', quiver: '设为预备',
  'remove and destroy': '摘下并摧毁',
}
const itemWarningPattern = new RegExp(`^Really (${Object.keys(itemWarningActions).sort((a, b) => b.length - a.length).join('|')})\\s+([\\s\\S]+?)\\?$`)

/** Presentation only: option labels and key extraction must use the original prompt. */
export function travelDestinationText(text: string): string {
  if (!isZh()) return text
  const [place, suffix = ''] = /^(.*?)( @ \(x,y\))?$/.exec(text)?.slice(1) ?? [text]
  const branch = branchPlaceZh(place)
  return branch ? branch + suffix : place === 'TSO' ? '光辉者' : godDisplayName(text, t)
}

export function promptOptionText(text: string, question: string): string {
  if (!/^\s*Where to\?/.test(question)) return promptText(text)
  const place = travelDestinationText(text)
  return place === text ? promptText(text) : place
}

const inputQuestions = new Map([
  ['What do you want to search for?', '要搜索什么？'], ['Search for:', '搜索：'], ['Enter search string:', '输入搜索内容：'],
  ['Enter a new inscription:', '输入新的物品题记：'], ['Inscribe with what?', '要写下什么题记？'], ['Inscription:', '题记：'],
  ['Enter a note:', '输入笔记：'], ['Enter a new annotation for this level:', '为本层添加新标注：'],
  ['Enter a level annotation:', '输入本层标注：'], ['Enter a number:', '输入数字：'], ['How many?', '数量是多少？'],
  ['Enter a seed:', '输入地图种子：'], ['Enter seed:', '输入地图种子：'], ['Enter your name:', '输入角色名：'],
  ['What name do you want to use?', '要使用什么名字？'], ['Do you want to play this combination?', '确定使用这个角色组合吗？'],
  ['Which direction?', '请选择方向。'], ['What are your orders?', '要下达什么命令？'], ['What do you want to say?', '想说些什么？'],
  ['Really abandon this character?', '确定放弃这个角色吗？'], ['Are you sure you want to quit?', '确定要退出吗？'],
  ['Really leave the Dungeon?', '确定要离开地牢吗？'], ['Really walk into a travel-excluded area?', '确定要走进标为禁区的区域吗？'],
  ['Really attack your ally?', '确定要攻击盟友吗？'], ['Really attack yourself?', '确定要攻击自己吗？'],
  ['Really target yourself?', '确定要瞄准自己吗？'], ['Continue anyway?', '仍要继续吗？'],
  ['What would you like to do?', '要执行什么操作？'], ['What do you want to do?', '要执行什么操作？'],
  ['Which spell do you want to forget?', '要遗忘哪个法术？'], ['Which spell do you want to memorise?', '要记忆哪个法术？'],
  ['What do you want to wield?', '要持握什么？'], ['What do you want to wear?', '要穿戴什么？'],
  ['What do you want to take off?', '要脱下什么？'], ['What do you want to put on?', '要戴上什么？'],
  ['What do you want to remove?', '要摘下什么？'], ['What do you want to drop?', '要丢下什么？'],
  ['What do you want to pick up?', '要拾取什么？'], ['What do you want to quiver?', '要预备什么？'],
])

export function promptText(text: string): string {
  if (!isZh()) return text
  const travelPrompt = /^Where to\?\s*\((Tab(?:\/Enter)?) - (.+?)(, \? - help)?\)\s*$/.exec(text.trim())
  if (travelPrompt) return `要前往哪里？\n${travelPrompt[1]}：前往 ${travelDestinationText(travelPrompt[2])}${travelPrompt[3] ? '；?：帮助' : ''}`
  const depth = /^What level of (.+?)\? \(default (.+?), \? - help\)$/.exec(text.trim())
  if (depth) return `要前往${travelDestinationText(depth[1])}的哪一层？（默认：${travelDestinationText(depth[2])}；?：帮助）`
  // Log questions can have trailing padding; menu titles can be hard-wrapped.
  // Preserve the original text for untranslated prompts and the multiline shop footer below.
  const plain = text.trim().replace(/\s+/g, ' ')
  const exact = labels.get(plain) ?? inputQuestions.get(plain)
  if (exact) return exact
  const quantity = /^How many (?:do you want )?to (drop|pick up|buy|sell|throw)\? (\((?:max(?:imum)?[: ]+)?[0-9]+\))$/i.exec(plain)
  if (quantity) {
    const verbs = new Map([['drop', '丢下'], ['pick up', '拾取'], ['buy', '购买'], ['sell', '出售'], ['throw', '投掷']])
    return '要' + verbs.get(quantity[1].toLowerCase()) + '多少？' + quantity[2].replace(/max(?:imum)?[: ]+/i, '最多 ')
  }
  const skillGoal = /^Enter a (base )?skill target for (.+?):?$/.exec(plain)
  if (skillGoal) return '请输入' + t(skillGoal[2]) + '的' + (skillGoal[1] ? '基础' : '') + '技能目标：'
  // A shop/acquirement/gizmo asks yes/no in its menu footer. The parser passes that whole
  // footer here, including the balance and the underlying menu key guide.
  if (/^(?:Purchase items(?: in shopping list)? for \d+ gold|Acquire .+|Assemble .+|Really .+)\?[^\n]*\n/.test(text)) {
    const [question, ...help] = text.split('\n')
    return [promptText(question), ...help.map(line => line ? tMore(line.trim().replace(/ {2,}(?=\[)/g, '　')) : '')].join('\n')
  }
  const suffix = /^(.*?)(\s+\([yYnN]\/[yYnN]\))$/s.exec(text.trimEnd())
  if (suffix) return promptText(suffix[1].trimEnd()) + suffix[2]
  const acquire = /^Acquire (.+)\?$/.exec(plain)
  if (acquire) {
    const gold = /^(\d+) gold pieces?$/.exec(acquire[1])
    return `确定要获取${gold ? ` ${gold[1]} 枚金币` : `「${tItem(acquire[1])}」`}吗？`
  }
  const reason = spellReason(text, t)
  if (reason) return reason
  const nearby = /^Really (read|quaff) with monsters nearby while wearing (.+)\?$/.exec(plain)
  if (nearby) return `附近有怪物。确定要在穿戴「${tItem(nearby[2])}」时${itemWarningActions[nearby[1]]}吗？`
  const berserk = /^Really go berserk while wielding (.+)\?$/.exec(plain)
  if (berserk) return `确定要在持握「${tItem(berserk[1])}」时进入狂暴吗？`
  const cast = /^Really cast (.+)\?$/.exec(plain)
  if (cast) return `确定要施放「${t(cast[1])}」吗？`
  // Inscription warnings may hard-wrap the visible item name and artefact traits.
  const itemWarning = itemWarningPattern.exec(text.trim())
  if (itemWarning) {
    const [, action, item] = itemWarning
    const name = item.replace(/\s+/g, ' ').trim()
    return `确定要${itemWarningActions[action]}「${tItem(name)}」吗？`
  }
  const changing = /^Spend multiple turns changing equipment while (?:an?|the) (.+?) is nearby\?$/i.exec(plain)
  if (changing) return `更换装备期间附近有${tItem(`a ${changing[1]}`)}，要消耗多个回合吗？`.replace(/^([^，]+)（/, '$1（')
  const purchase = /^Purchase items( in shopping list)? for (\d+) gold\?( This will use your shop voucher\.)?$/.exec(text)
  if (purchase) return `花费 ${purchase[2]} 金币购买${purchase[1] ? '购物清单中的' : '所选'}物品吗？${purchase[3] ? '这将使用购物券。' : ''}`
  const travel = /^Travel to: (.+)\nYou cannot afford this item; travel there anyway\?$/.exec(text)
  if (travel) return `前往：${tItem(travel[1])}\n金币不足，仍要前往吗？`
  const memorise = /^Memorise (.+), consuming (\d+) spell levels? and leaving (\d+)\?$/i.exec(plain)
  if (memorise) return `要记忆「${t(memorise[1])}」吗？将消耗 ${memorise[2]} 个法术等级，剩余 ${memorise[3]} 个。`
  const forget = /^Forget (.+), freeing (\d+) spell levels? for a total of (\d+)\?( This spell is not in your library!)?$/i.exec(plain)
  if (forget) return `要遗忘「${t(forget[1])}」吗？将腾出 ${forget[2]} 个法术等级，届时共有 ${forget[3]} 个。${forget[4] ? '你的法术库里没有这个法术！' : ''}`
  const added = /^You add the spells? (.+) to your library\.$/.exec(text)
  if (added) return `你将${added[1].split(/,\s*(?:and )?| and /).map(t).join('、')}加入了法术库。`
  const abyss = /^If you enter this portal you could be pulled as deep as Abyss:(\d+) and might not be able to return immediately\. Continue\?$/.exec(text)
  if (abyss) return `进入这扇传送门后，你可能被拉到深渊第 ${abyss[1]} 层，也可能无法立即返回。继续吗？`
  const conversion = /^This (Armataur|Lava Orc|Vampire) save game cannot be loaded as-is\. If you load it now,\s*your character will be converted to a (Gale Centaur|Mountain Dwarf|Human)\. Continue\?$/.exec(text)
  if (conversion) return `这份${legacySpecies.get(conversion[1])}存档无法直接加载。现在加载会将你的角色转换为${t(conversion[2])}。继续吗？`
  const attrs = /^Your base attributes are Str (\d+), Int (\d+), Dex (\d+)\.$/.exec(text)
  if (attrs) return `你的基础属性：力量 ${attrs[1]}，智力 ${attrs[2]}，敏捷 ${attrs[3]}。`
  const translated = t(plain)
  if (translated !== plain) return translated
  const title = tTitle(plain)
  return title === plain ? text : title
}
