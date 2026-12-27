import { shapeName } from './chaos-shape'

// Player-visible text from the pinned stable/trunk builds, including the
// speech alternatives in trunk's dat/database/godspeak.txt.
const lines = new Map([
  ['A plaything of Xom.', '佐姆的玩物。'],
  ['A toy of Xom.', '佐姆的玩具。'],
  ['A special plaything of Xom.', '佐姆特别中意的玩物。'],
  ['A very special plaything of Xom.', '佐姆格外中意的玩物。'],
  ['A favourite toy of Xom.', '佐姆最爱的玩具。'],
  ['A beloved toy of Xom.', '佐姆心爱的玩具。'],
  ["Xom's teddy bear.", '佐姆的泰迪熊。'],
  ['Xom is BORED.', '佐姆无聊透了。'],
  ['XOM is BORED!', '佐姆无聊透了！'],
  ['Xom is interested.', '佐姆来了兴致。'],
  ['Xom is very interested.', '佐姆兴致勃勃。'],
  ['Xom is extremely interested.', '佐姆看得津津有味。'],
  ['Xom is intrigued!', '佐姆来了兴趣！'],
  ['Xom is very intrigued!', '佐姆看得入迷了！'],
  ['Xom is fascinated!', '佐姆看得如痴如醉！'],
  ['Xom is mildly amused.', '佐姆觉得有点好笑。'],
  ['Xom is amused.', '佐姆被逗乐了。'],
  ['Xom is highly amused!', '佐姆乐坏了！'],
  ['Xom thinks this is hilarious!', '佐姆觉得这简直太好笑了！'],
  ['Xom roars with laughter!', '佐姆放声大笑！'],
  ['Xom snickers.', '佐姆偷笑了一声。'],
  ['Xom smiles on you.', '佐姆向你微笑。'],
  ["Xom's power touches your surroundings.", '佐姆的力量波及了你周围的环境。'],
  ['Xom snickers loudly.', '佐姆忍不住笑出了声。'],
  ['Xom makes something happen.', '佐姆又搞出了点动静。'],
  ['Xom revives you!', '佐姆让你复活了！'],
  ['Xom even heals you! (How generous.)', '佐姆竟然还治好了你的伤！（真慷慨。）'],
  ["You are under Xom's penance!", '你还在向佐姆赎罪！'],
  ['...but you know Xom will still be watching.', '……但你知道佐姆还会盯着你。'],
  ["Xom's Arena of Wonders", '佐姆的奇观竞技场'],
  ["gate leading to Xom's Arena", '通往佐姆竞技场的门'],
  ["Xom's Canvas", '佐姆的画布'],
  ['Xom locks all of the stairs on the floor! (Kill monsters to unlock them again.)', '佐姆封住了本层的所有楼梯！（击杀怪物可解除封锁。）'],
  ['Your cleaving frenzy subsides.', '你的横扫狂热平息了。'],
  ['Xom grants you a devoted guardian.', '佐姆赐给你一名忠心的守卫。'],
  ['Xom sends your guardian elsewhere.', '佐姆把你的守卫送去了别处。'],
  ['Xom sends your guardians elsewhere.', '佐姆把你的守卫们送去了别处。'],
  ['Your guardian grows in power.', '你的守卫变强了。'],
  ['Xom raises dopplegangers of enemies you slay.', '你杀死的敌人会被佐姆做成与你并肩作战的傀儡。'],
  ['A mannequin begins to dance....', '一具傀儡开始起舞……'],
  ['Some mannequins begin to dance....', '几具傀儡开始起舞……'],
  ['Xom cuts the strings.', '佐姆剪断了牵动傀儡的线。'],
  ['A polyhedron of chaotic magic now fights alongside you.', '一个由混沌魔法凝成的战斗多面体开始与你并肩作战。'],
  ['A chaotic battlecube coalesces beside you.', '一个混沌战斗立方体在你身旁凝聚成形。'],
  ['Your body ripples with infinite possibility.', '你的身躯一阵波动，仿佛蕴藏着无数种形态。'],
  ['Your body no longer feels quite so unstable.', '你感觉自己的身体没那么不稳定了。'],
  ['You feel like a master of disguise.', '你觉得自己成了伪装大师。'],
  ['You have finished assembling a new disguise.', '你备好了新的伪装。'],
  ['With no witnesses left, you stow your disguise for future use.', '目击者已经一个不剩，你把伪装收起来留待下次使用。'],
  ['Your disguise falls apart.', '你的伪装散架了。'],
  ['perfectly disguised', '完美伪装'],
  ['on disguise cooldown', '伪装冷却中'],
  ['blessing of mannequins', '傀儡剧团祝福：击杀敌人后可唤起它们的傀儡。'],
  ['blessing of battleshape', '战斗多面体祝福：近战为多面体充能，充满后施法可释放能量。'],
  ['blessing of protean form', '百变血肉祝福：受重伤时会迸出一团能变形的血肉。'],
  ['blessing of disguise', '伪装祝福：化作寻常物件，趁敌人没察觉时偷袭。'],
  ['You feel abruptly conspicuous.', '你突然觉得自己十分显眼。'],
  ['Xom teaches you a maddening secret.', '佐姆告诉了你一个足以令人发疯的秘密。'],
  ['Overwhelming understanding seizes you.', '大量的领悟猛然涌入你的脑海。'],
  ['"You could use a new trick."', '“该教你点新花样了。”'],
  ["Xom's power brushes across your mind and you reel.", '佐姆的力量掠过你的脑海，你顿时一阵眩晕。'],
  ['"Open your mind, my child."', '“敞开你的心扉，我的孩子。”'],
  ['Xom blesses you with insight into chaos.', '佐姆赐予你洞悉混沌的能力。'],
  ['"This one will keep you safe."', '“这位会保护你的。”'],
  ['"These ones will keep you safe."', '“这几位会保护你的。”'],
  ['"Guard the toy, my child."', '“我的孩子，看好这个玩具。”'],
  ['"Guard the toy, my children."', '“孩子们，看好这个玩具。”'],
  ['"I\'m sure you two will get along fabulously."', '“我敢说你们俩一定合得来。”'],
  ['"I\'m sure all of you will get along fabulously."', '“我敢说你们一定合得来。”'],
  ['"This was the only babysitter available on short notice."', '“这么仓促，也就找得到这一位保姆了。”'],
  ['"Casting spells with your hands is boring. Now you can do better, my child."', '“用手施法多没意思。孩子，我给你换个花样。”'],
  ['"Unleash destruction with your footsteps!"', '“让毁灭随着你的脚步到来吧！”'],
  ['"Put on a good show, my toy!"', '“我的玩具，给我演一出好戏！”'],
  ['"The curtain opens on a new scene."', '“幕布拉开，新的一幕开始了。”'],
  ['"Show this realm the mightiest army they have ever seen!"', '“让这里的人见识一下他们从未见过的最强大军！”'],
  ['"Sweep across this realm like an exorable tide!"', '“像一股还能商量的洪流一样，席卷这个世界吧！”'],
  ['"Drive your enemies before you and take their shiny things!"', '“赶走你的敌人，抢光他们亮闪闪的东西！”'],
  ['Xom promotes you to Maple-General.', '佐姆提拔你当了枫木将军。'],
  ['Xom gives you command of an army. (Some assembly required.)', '佐姆给了你一支军队。（需要自行组装。）'],
  ['Xom sculpts chaos into a physical form.', '佐姆将混沌捏出了实体。'],
  ['Xom lends you a pet cube.', '佐姆借给你一个宠物立方体。'],
  ['"It\'s time for a geometry lesson."', '“该上几何课了。”'],
  ['"You look lonely; take this."', '“看你挺孤单的，拿着这个吧。”'],
  ['"Enjoy this weightless companion dodecahedron."', '“尽情享受这个没有重量的十二面体伙伴吧。”'],
  ['Xom blesses you with excessive genetic potential.', '佐姆赐给你多到用不完的变异潜力。'],
  ['"You could use more variety in your organs."', '“你的器官可以再多点花样。”'],
  ['Xom teaches you the importance of not being seen.', '佐姆教你如何不引人注意。'],
  ['"Let\'s play hide and seek."', '“来玩捉迷藏吧。”'],
  ['"Nobody ever suspects the barrel."', '“谁会去怀疑一个木桶呢？”'],
  ['"They\'ll never see you coming."', '“他们绝不会发现你来了。”'],
  ['"This is for your own protection."', '“这可是为了保护你。”'],
  ['"Toys shouldn\'t wander off."', '“玩具可不能到处乱跑。”'],
  ['Xom decides to protect an endangered species.', '佐姆决定保护一种濒危生物。'],
  ['"I can\'t have my favourite toy go falling down the stairs!"', '“可不能让心爱的玩具滚下楼梯！”'],
  ['"Dancing on the stairs is bad for your health."', '“在楼梯上跳舞对身体不好。”'],
  ['"You looked lonely over there, so I brought you some friends."', '“看你在那里怪孤单的，我给你带了些朋友。”'],
  ['Xom relocates some company for you.', '佐姆挪了几个家伙过来陪你。'],
  ['"It\'s not healthy to spend all of your time hiding in a corner."', '“老躲在角落里可不健康。”'],
  ['Xom crowns you victorious!', '佐姆加冕你为胜者！'],
  ['Xom crowns you mildly entertaining.', '佐姆给你加冕，封你为「还算有趣」。'],
  ['Xom crowns you minimally acceptable.', '佐姆给你加冕，封你为「勉强合格」。'],
  ['A tiny paper crown materialises on your head.', '一顶小纸皇冠凭空出现在你头上。'],
  ["Xom thinks you've had quite enough fun for the moment.", '佐姆觉得你暂时玩得够尽兴了。'],
  ['"See? Making new friends is easy."', '“瞧，交新朋友多容易。”'],
  ['Xom puts you back where you came from.', '佐姆把你送回了来时的地方。'],
  ['Xom ushers you out before you can damage the room any further.', '你还没来得及再砸坏什么，就被佐姆请了出去。'],
  ['Xom hoots with approval!', '佐姆欢呼叫好！'],
  ['Xom sends (wooden) servants to aid you!', '佐姆派来几名（木头）仆从助你一臂之力！'],
  ['Xom gifts you an army! (Of sorts....)', '佐姆赐给你一支军队！（姑且算是……）'],
  ['"Here, have some more understudies."', '“来，再给你几个替补演员。”'],
  ["Objects tumble out of Xom's toy box.", '一堆东西从佐姆的玩具箱里滚了出来。'],
  ['"This one came highly recommended!"', '“这一位可是大家极力推荐的！”'],
  ['"I think this one might replace you if you don\'t step it up!"', '“再不加把劲，我看这一位就要顶替你了！”'],
  ['"What a clever toy you are!"', '“你可真是个聪明的玩具！”'],
  ['"Oh, I should have thought of that."', '“哦，我早该想到这招。”'],
  ['You sense Xom\'s disapproving frown.', '你感觉到佐姆不满地皱起了眉。'],
  ['"Your duties are not yet fulfilled."', '“你的差事还没办完呢。”'],
  ['"You seem to need some help staying out of trouble."', '“看来得找人帮你少惹点麻烦。”'],
  ['Xom thinks you could use some additional protection.', '佐姆觉得你还需要多一点保护。'],
])

const counts = new Map([['two', '两'], ['three', '三'], ['four', '四'], ['five', '五'], ['six', '六'], ['seven', '七'], ['eight', '八'], ['nine', '九'], ['ten', '十']])
const disguise = new Map([['a common bush', '一丛寻常灌木'], ['a convenient statue', '一尊就地取材的雕像'], ['a nondescript pile of rubble', '一堆不起眼的碎石'], ['an ordinary barrel', '一只普通木桶']])
const brands = new Map([['concussion', '震击'], ['sundering', '崩裂'], ['entangling', '缠绕'], ['rebuke', '斥退'], ['valour', '英勇']])
const blessing = new Map([['cleaving', '横扫祝福'], ['eisegesis', '混沌释经祝福'], ['guardians', '守卫祝福'], ['spellstride', '踏法祝福']])
const weapons = new Map([['grow', '变得沉重厚实，仿佛能震晕周围的一切'], ['glint', '闪出锐利的寒光，仿佛能劈裂周围的一切'], ['quiver', '轻颤着流露轻蔑，仿佛能震退周围的一切'], ['gleam', '闪耀着勇气的光芒，让你准备好迎战一切']])

// Captures double as colour ranges in the message log. Put replacements in
// source order so highlighted names/counts keep their own colour.
type Template = [RegExp, (fields: RegExpExecArray, translate: (value: string) => string) => (string | undefined)[]]
const templates: Template[] = [
  [/^(Xom)( grants you chaotic knowledge of )(.+?)(\.)$/d, (m, t) => ['佐姆', '赐予你关于「', t(m[3]), '」的混沌知识。']],
  [/^(Your divinely inspired (?:misunderstanding|understanding) of )(.+?)( fades\.)$/d, (m, t) => ['神力带给你的那份对「', t(m[2]), `」的${m[1].includes('misunderstanding') ? '误解' : '领悟'}消散了。`]],
  [/^(Xom)( grants you )([a-z]+|\d+)( devoted guardians\.)$/d, m => ['佐姆', '赐给你', counts.get(m[3]), '名忠心的守卫。']],
  [/^(You manifest living )(.+?)( spells as you rampage\.)$/d, (m, t) => ['你在冲锋时会唤出活体法术「', t(m[2]), '」。']],
  [/^(You no longer feel a connection to )((?:your|the) (?:battlecube|battleoctahedron|battledodecahedron|chaos battleshape))(\.)$/d, m => ['你已感觉不到与', shapeName(m[2]), '之间的联系。']],
  [/^(Protean flesh bursts from your body and begins taking on the form of )(.+?)(!)$/d, (m, t) => ['一团百变血肉从你体内破出，开始化成', t(m[2]), '的模样！']],
  [/^(Xom)( returns )(.+?)( to life\.)$/d, (m, t) => ['佐姆', '让', t(m[3]), '复活了。']],
  [/^(Eisegesis: )(.+)$/d, (m, t) => ['混沌释经：', t(m[2])]],
  [/^(blessing of (?:cleaving|eisegesis|guardians|spellstride) \()(.+?)(\))$/d, (m, t) => [`${blessing.get(m[1].slice(12, -2))}（`, brands.get(m[2]) ?? t(m[2]), '）']],
  [/^(Using this now could inflict up to )(\d+%)( magic contamination\.)$/d, () => ['现在使用最多会造成 ', undefined, ' 的魔法污染。']],
  [/^(Contam \(up to )(\d+%)(\))$/d, () => ['污染（最多 ', undefined, '）']],
  [/^(You disguise yourself as )(a common bush|a convenient statue|a nondescript pile of rubble|an ordinary barrel)( to avoid )(.+?)( notice\.)$/d, (m, t) => ['你把自己伪装成', disguise.get(m[2]), '，以免引起', t(m[4].replace(/['’]s$/, '').replace(/^(?:the|a|an) /i, '')), '的注意。']],
  [/^(Your .+?)( (?:grow|glint|quiver|gleam)s? (?:dense|sharply|with scorn|with valour) and you feel ready to (?:concuss|sunder|rebuke|face down) everything with (?:it|them)\.)$/di, (m, t) => [t(m[1]), weapons.get(m[2].trim().split(' ')[0].toLowerCase().replace(/s$/, '')) + '。']],
  [/^(Vines sprout from )(your .+?)( and you feel ready to entangle everything with (?:it|them)\.)$/d, (m, t) => ['藤蔓从', t(m[2]), '上长出，你已准备好缠住周围的一切。']],
]

export function xomEdits(text: string, translate: (value: string) => string) {
  const plain = text.trim()
  const offset = text.length - text.trimStart().length
  for (const [pattern, convert] of templates) {
    const match = pattern.exec(plain)
    if (!match) continue
    return convert(match, translate).flatMap((zh, i) => {
      const range = match.indices![i + 1]
      return zh === undefined || !range ? [] : [{ start: offset + range[0], end: offset + range[1], zh }]
    })
  }
  return null
}

export function xomText(text: string, translate: (value: string) => string): string | null {
  let plain = text.trim()
  const exact = lines.get(plain)
  if (exact) return exact
  const edits = xomEdits(plain, translate)
  if (!edits) return null
  for (const { start, end, zh } of edits.reverse()) plain = plain.slice(0, start) + zh + plain.slice(end)
  return plain
}
