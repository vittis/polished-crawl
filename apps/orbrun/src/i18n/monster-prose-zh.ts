// Entries present in one or both pinned description databases but missing
// from the bundled Chinese catalogue. Values are display prose, not Lua.
export const MONSTER_PROSE: Record<string, string> = {
  'Blorkula the Orcula': '布洛库拉曾是个瘦高邋遢的吸血鬼，对色彩有种古怪的痴迷。一名比欧弗的传教士向他伸出援手，让他变成了一个圆胖健壮的兽人，却没改变他对色彩的痴迷。\n\n他能施展遍及彩虹各色的魔法，还学会了把身体分化为多种颜色来避开致命一击。不过即使是他，也得休息一会儿才能再施展这招。',
  Agnes: '这个小妖精多年游历在外，远离族人栖居的森林和沼泽，早已经历了无数风霜。她选用的武器和惊人的速度都彰显了她历经的训练。小看她可要付出代价！',
  Boreas: '一头强健的疾风半人马，从头到腹侧裹着厚重的钢甲。他自称是北风的直系后裔，浑身缠绕的呼啸狂风令大多数质疑者不敢开口。\n\n他既骄傲又凶猛。挡在他和宝珠之间的东西，无一不是用来踩碎的。',
  Goji: '这个大胆的哥布林不知用什么办法驯服了一只幽灵蛾，把它当坐骑。为了坐稳，他把自己和飞蛾缠在一团复杂的绳结里，这无疑妨碍了飞蛾行动。但即便如此，幽灵蛾仍是致命的对手。\n\n至于戈吉嘛……他也在场。',
  'abyssal acolyte': '一位侍奉卢戈努的传教士，无头残躯从四处游移的空间裂隙中垂落。它想让众人领略逐步脱离这一现实位面的喜悦和力量。',
  'acid blob': '一团病态、长满脓疱的血肉，滴着致命的酸液。',
  'airy jade': '一块漂浮的结晶玉碎片，与你的空气魔法共鸣。',
  'assassin centipede monster': '一只大得出奇的昆虫，长着匕首般锋利的毒颚和数不清的足。它会蜇刺并注入使人衰弱的毒素，毒性的威力会随毒素成熟而增强。',
  'chaos battleshape': '闪烁多变的纯混沌棱镜，会与搭档的行动产生共鸣。\n\n搭档每次发动近战攻击，棱镜都会向随机敌人倾泻混沌能量并变换形态。这样数次后，它将充满能量，不再响应攻击。\n\n此时若搭档施法，棱镜会猛烈释放积蓄的力量，效果取决于法术等级：\n\n1–4 级：用混沌能量轰击 3 个随机敌人。\n5–7 级：轰击 5 个随机敌人，并制造流星。\n8–9 级：用混沌爆炸轰击 7 个随机敌人，并制造更多流星。',
  'dancing weapon': '一件被施加了魔法的武器，能在空中飞舞并自行攻击。',
  'earthen jade': '一块漂浮的结晶玉碎片，与你的大地魔法共鸣。',
  'fiery jade': '一块漂浮的结晶玉碎片，与你的火焰魔法共鸣。',
  'herald of the abyss': '卢戈努的信徒，因长居深渊而变异。它已成为尊贵的使者，代表卢戈努对世间万物的恶意，肃穆地以神之名撕裂现实。',
  human: '一种住在地表、傲慢无毛的猿类。矮人觉得他们脆弱，精灵觉得他们笨拙，怪物觉得他们好吃。',
  hypnotail: '催眠壁虎脱落的尾巴，仍闪烁着催眠般的色彩，迫使附近的捕食者盯着它，而不是它原来的倒霉主人。',
  'icy jade': '一块漂浮的结晶玉碎片，与你的冰霜魔法共鸣。',
  mannequin: '一个木制舞台道具，仿佛借来别的生物的一点身手和记忆。它跳跃腾挪，灵活得不像木偶，但力量往往超出了躯体的承受能力：除了移动，每次行动都会让它慢慢散架。\n\n它只听从自己的本能。',
  'test spawner': '（如果在巫师模式或竞技场之外看见它，那就是程序错误。）\n\n不管它是什么，它都能施放暗影生物召出无数怪物，而且自己几乎无法被摧毁。\n\n要摧毁它，先降下中央升降柱，等柱子升到合适高度时把火箭射进裸露大脑的孔里。跳下时还可以补一发。\n\n等等，串游戏了。',
  'Cloud Mage': '一位掌握了云雾的古怪法师，手势灵巧却令人不安。',
  'Master Blaster': '一只强大的老巫妖，稍受挑衅就喜欢用强力塑能法术轰炸别人，有时只是兴之所至。',
  'oklob plant annihilator': '区区一株植物，却不知借了什么不可思议的魔法，竟拥有了意识，还学会了施法。',
  'dire wolf spider': '<wolf spider>',
  'bag of meat': '由血肉雕塑者造出的成群畸怪之一。它骇人地模仿着人形：一团辨不出形状的肉被缝在一起，四肢像是随意接上去的。皮肤有的地方松垮下垂，有的地方令人作呕地隆起。每一只身上都刻着巨大的符号，那是扭曲造物主的得意印记。',
}

// The first paragraph identifies the precise prose variant; the count tells
// the renderer where the story ends and the live observations begin.
export const MONSTER_INTROS: readonly [string, number, string][] = [
  ['More than any other orc still breathing, she knows the blood and sacrifice', 1,
    '没有哪个活着的兽人比她更清楚，为了让这里成为族人的避难所，他们付出了多少鲜血与牺牲。她绝不容许任何人闯入，尤其是你。'],
  ['Once a gangly and bedraggled vampire', 2, MONSTER_PROSE['Blorkula the Orcula']],
  ['This spriggan is aged and weathered from years', 1, MONSTER_PROSE.Agnes],
  ['A muscular gale centaur, armoured from head to flank', 2, MONSTER_PROSE.Boreas],
  ['An intrepid goblin who has somehow managed to tame a ghost moth', 2, MONSTER_PROSE.Goji],
  ['A scintillating and ever-changing prism of pure chaos', 6, MONSTER_PROSE['chaos battleshape']],
  ['A wooden theatre prop that moves as if possessed', 2, MONSTER_PROSE.mannequin],
  ['(If you see this outside wizmode or the arena, this is a bug.)', 4, MONSTER_PROSE['test spawner']],
  ['A shrewd and wizened orc who has devoted her life to chronicling', 2, '这位精明老练的兽人毕生记录族人的血泪史。她声称熟知大迁徙途中每一位死去的兽人的姓名与事迹；即便这话不真，她似乎也能叫出许多亡者的名字。\n\n仍在人世的兽人中，没有谁比她更清楚，把这里变成族人的避难所需要付出多少鲜血和牺牲。她绝不会容许任何人闯进来，你尤其不行。'],
  ['An intricate mechanical beetle covered in reinforced metal plates', 2, '一只精巧的机械甲虫，覆有如盾牌般的强化金属板。与造物主相邻时，它会在对方周围投射动能屏障，提高护甲值。\n\n它永远不会主动离开造物主。若被迫分开，它会把回到对方身边放在首位。'],
  ['An abandoned arcane experiment, its original purpose', 2, '一项被遗弃的奥术实验，初衷尤其难以捉摸。魔法水晶与变异脑组织融合，悬浮着不规则地游走，不断冒出火花。\n\n受重创时，它会释放猛烈的念动冲击波，击退周围生物，令可能伤害它的生物陷入无法抵抗的混乱。'],
  ['A predatory marsh plant, possessed of motility', 2, '一种能移动、具有初级智慧的沼泽食肉植物。它用环状荆棘困住猎物，再用利刺刺穿猎物。\n\n受伤或有敌人靠近时，它甚至会升起荆棘，在身边筑起屏障。'],
]

export const MONSTER_STATUS_PROSE: Record<string, string> = {
  'deflecting missiles': '这个生物闪避投射物时获得 +24 闪避，无论投射物是物理还是魔法的。',
  'divinely shielded': '这个生物受到圣盾保护。圣盾消散前，接下来的数次可格挡攻击一定会被挡住。\n\n被挡住的投射物都会被反射，近战攻击者则可能被光芒致盲。',
  exposed: '这个生物受到的非攻击伤害增加（毒素除外），非攻击类投射物更容易命中它，意志也略有降低。',
  'maybe fake': '这个怪物可能是幻象，生命值和伤害都远低于本体。只有一个是真的；杀死本体会摧毁所有复制体。',
  'out of phase': '这个生物略微偏离正常相位，大幅提高了对无法看见隐形生物者的闪避。它的受伤程度也被隐藏了。',
  stampeding: '这个生物正沿单一方向高速奔跑。撞到的敌人会被推开，并受到命中率更高、伤害额外增加 50% 的攻击。',
  'your guardian': '你与这只怪物的天生联系让你可以隔着它射击，并保护它不受你造成的伤害。',
}

export const MONSTER_PROSE_PAIRS: Record<string, string> = {
  'It has been enchanted to dance through the air and attack under its own power.': '它被施加了魔法，可以在空中飞舞并自行攻击。',
}

// Some upstream editions differ only in punctuation or their attribution line.
// Use a distinctive opening to identify these particular collected quotes.
export const MONSTER_QUOTE_VARIANTS: readonly [string, string][] = [
  ['“When Peleus, some distance away, saw him torn apart by the frightful wound', '“远处的珀琉斯见他被可怕的创伤撕裂，高喊道：‘亲爱的克兰托耳，请收下我先献给死者的祭礼！’他奋力把梣木长矛投向德摩勒翁。长矛刺穿胸廓，颤动着钉在骨中。半人马拔出矛杆，矛尖却留在肺里。痛楚使他愈发顽强；他立起身子，用蹄子痛击那英雄。珀琉斯用盔盾挡住重击，护住双臂，一矛刺穿了那半人半马的胸膛。”\n——奥维德，《变形记》，十二卷，第 330 行（公元 8 年）'],
  ['“Trogdor was a man!', '“特罗格多是个人！\n我是说，他是个龙人！\n又或者……他就是条龙。\n……\n特罗格多在夜里出没！”\n——查普兄弟，《特罗格多》（2003）'],
  ['HAMLET [Drawing his sword.]: How now! a rat?', '哈姆雷特［拔剑］：怎么！一只老鼠？我赌一枚金币，死吧！［隔着挂毯刺去。］\n——威廉·莎士比亚，《丹麦王子哈姆雷特的悲剧》，第三幕第四场（1603）'],
  ['“Ere the worm pierce your winding-sheet, ere the spider', '“趁虫子还没钻透你的裹尸布，趁蜘蛛还没替你的墓志铭织起一层薄帘。”\n——约翰·韦伯斯特，《白魔鬼》，第五幕第六场（1612）'],
  ['“On the other hand, Confucius is made to say to his disciples', '“孔子对弟子说：我知道鸟能飞，鱼能游，兽能跑。跑的可以用网捕，游的可以用钩钓，飞的可以用箭射。至于龙，我不知道它如何乘风驾云而上天。我今天见到老子，只能把他比作龙。”\n——《孔子传》\n\n“那条龙有两只凶猛的翅膀，一边肩上各一只；尾刺长如连枷，令它日益大胆。它有长爪，颚间四十四颗铁齿；一身坚韧如皮甲的厚皮，自头至尾裹住全身。”\n——《摩尔庄园的摩尔与旺特利之龙恶战歌》，安布罗斯·菲利普斯转述，《古歌谣集》（1723）'],
  ['“The Parts Septentrionall are with these', '“北方诸地常有这等精怪出没，就在采矿的地方。希腊人与日耳曼人称它们为科巴利。”\n——托马斯·海伍德，《圣天使的等级》，第九卷，第 568 行（1635）'],
  ['“The latter lived in the country, and before his house there was an oak', '“他住在乡间，屋前有棵橡树，树里有个蛇窝。仆人杀了蛇，墨兰波斯却拾柴焚烧蛇尸，把小蛇养大。小蛇长成后趁他熟睡，分别爬到两肩，用舌头清理他的耳朵。他惊醒之后，却能听懂头顶飞鸟的言语，从中得知未来，进而向人预言。”\n——伪阿波罗多洛斯，《书库与摘要》，1.9.11（约公元前 150 年）；据詹姆斯·乔治·弗雷泽爵士 1913 年英译\n\n“一条斑纹奇异的蛇，巡视我的房间；外貌有如眼前的虫，却周身缠绕着力量。”\n——艾米莉·狄金森，《冬日在我房里》（约 1860）'],
  ['“Buckshank bold and Elfinstone', '“大胆的巴克尚克和埃尔芬斯通，还有数不胜数的同伴，造了这么一艘结实的船，要一路驶往冰岛。船驶入海中，大海如暴熊般咆哮；船沉进最深的海底，是一头怪物把它拖了下去。”\n——乔治·博罗，《拉文格罗：学者、吉卜赛人与牧师》（1851）'],
  ['“She walks in the twilight, her steps make no sound', '“她行在暮色里，脚步不作声，露湿的地上也不留足迹。她轻轻招手，低唤你的名字——但与她同行的人，再也不是从前的自己。”\n——《万智牌》（1994）'],
  ['“The Hatter opened his eyes very wide on hearing this', '“帽匠听了，把眼睛瞪得大大的，却只说了一句：‘乌鸦为什么像写字台？’”\n——刘易斯·卡罗尔，《爱丽丝梦游仙境》'],
  ['“I lit a thin green candle', '“我点起细细的绿蜡烛，想让你为我吃醋。可满屋只招来蚊子，它们听说我的身子可以白白取用。”\n——莱昂纳德·科恩，《我们中总有一个没错》（1967）'],
]
