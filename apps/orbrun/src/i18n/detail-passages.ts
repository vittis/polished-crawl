// Match complete citations across hard wraps, without consuming colour tags,
// following stats or the engine's spell list insertion point.
const citations = new Map<string, string>([
  [
    "“While we were at grips with this great army and their dreadful broadswords (maquahuitl [made of obsidian]), many of the most powerful among the enemy seem to have decided to capture a horse. They began with a furious attack, and laid hands on a good mare well trained both for sport and battle. Her rider, Pedro de Moron, was a fine horseman; and as he charged with three other horsemen into the enemy ranks—they had been instructed to charge together for mutual support—some of them seized his lance so he could not use it, and others slashed at him with their broadswords (maquahuitl), wounding him severely. Then they slashed at his mare, cutting her head at the neck so that it only hung by the skin. The mare fell dead, and if his mounted comrades had not come to Moron's rescue, he would probably have been killed also.” -Bernal Díaz del Castillo, _The Conquest of New Spain_. 1623. trans. J.M.Cohen, 1963.",
    "“我们与这支大军和他们那可怕的阔剑（用黑曜石制成的马夸威特）缠斗时，敌军中许多勇士似乎打定主意要夺一匹马。他们猛攻过来，抓住了一匹训练有素、既能竞技又能上阵的好母马。骑手佩德罗·德·莫龙骑术高超。他与另外三名骑兵一同冲入敌阵，按命令彼此支援。敌人中有人抓住他的长矛，使他无法施展，另一些人则挥舞阔剑，将他砍成重伤。接着他们又砍向母马，几乎斩断了它的脖子，马头只剩一层皮连着。母马倒地而死，若非同伴骑马赶来相救，莫龙恐怕也难逃一死。”\n——贝尔纳尔·迪亚斯·德尔·卡斯蒂略《征服新西班牙》，1623 年。英译：J. M. 科恩，1963 年。"
  ],
  [
    "“Nought can Deform the Human race Like to the Armours iron brace” -William Blake, “Auguries of Innocence”, 99-100. 1803.",
    "“世间再无一物，能像铁甲的束缚，\n那样扭曲人的形貌。”\n——威廉·布莱克《天真的预言》第 99–100 行，1803 年。"
  ],
  [
    "“And these three men, Shadrach, Meshach, and Abednego, fell down bound into the midst of the burning fiery furnace. Then Nebuchadnezzar the king was astonished, and rose up in haste, and spake, and said unto his counsellors, Did not we cast three men bound into the midst of the fire? They answered and said unto the king, True, O king. He answered and said, Lo, I see four men loose, walking in the midst of the fire, and they have no hurt; and the form of the fourth is like the Son of God. Then Nebuchadnezzar came near to the mouth of the burning fiery furnace, and spake, and said, Shadrach, Meshach, and Abednego, ye servants of the most high God, come forth, and come hither. Then Shadrach, Meshach, and Abednego, came forth of the midst of the fire. And the princes, governors, and captains, and the king’s counsellors, being gathered together, saw these men, upon whose bodies the fire had no power, nor was an hair of their head singed, neither were their coats changed, nor the smell of fire had passed on them.” -KJV Bible, Daniel 3:23-27.",
    "“沙得拉、米煞、亚伯尼歌三人被捆着，落入烈焰熊熊的炉中。\n\n尼布甲尼撒王大惊，急忙起身，问谋士们：‘我们扔进火里的，不是三个捆着的人吗？’众人答道：‘王啊，确实如此。’\n\n王说：‘看哪，我却看见四个人，毫无捆绑，在火中行走，丝毫无伤。第四人的模样，宛如神子。’\n\n尼布甲尼撒走近烈火熊熊的炉口，喊道：‘至高神的仆人沙得拉、米煞、亚伯尼歌，出来，到这里来！’三人便从火中走了出来。\n\n总督、巡抚、官长和王的谋士聚在一起，见火伤不了这三人的身体，连一根头发也未烧焦，衣裳依旧，身上甚至没有烟火的气味。”\n——《圣经·但以理书》3:23–27，据英王钦定本。"
  ],
  [
    "“Wie die Mächtigen es schon seit jeher wissen, Es gibt immer einen Kniff; Denn als Guter bist du niemals so gerissen, Ein Zauberpfeil der immer trifft! [As the powerful have known all along, There is always a trick; Because as a good person, you'll never be so cunning, A magic arrow that always hits!]” -ASP, \"Verwandlungen I-III\". 2008",
    "“正如强者自古便知，\n总有一招别出心裁；\n好人哪能有这般狡黠，\n魔法一箭，百发百中！”\n——ASP《变形曲 I–III》，2008 年。"
  ]
])

const formDescriptions = new Map<string, string>([
  ["A miniature, desiccated head of some ferocious and hopefully extinct creature. Transforms the wearer's midsection into a giant mouth, gnashing and ready to devour foes. This maw confers a powerful bite attack which scales additionally with the wearer's own strength and can devour slain creatures to temporarily increase one's regeneration. Unfortunately, it also confers such profound hunger that it can be difficult to pull oneself away from particularly appetising foes.","一颗干瘪的微型头颅，来自某种凶猛的生物，但愿这种生物已经灭绝。它会把佩戴者的腹部变成一张巨口，利齿咬合，随时准备吞噬敌人。巨口能发动强力撕咬，力量越高，伤害越大。吞食被杀死的生物还能暂时加快生命恢复。可惜，随之而来的强烈饥饿有时会让你难以离开格外可口的敌人。"],
  ["A jagged cluster of blades, almost impossible to grasp without injury. Causes long, needle-thin blades to grow from the wearer's body, allowing them to perform rapid auxiliary melee attacks and even parry blows. Having so many fragments of metal inside one's body reduces the effectiveness of body armour, but Shapeshifting skill mitigates this effect as well as increases the damage dealt.","一簇参差交错的利刃，几乎不可能徒手握住而不受伤。佩戴者身上会长出细如针尖的长刃，能在近战中快速发动额外攻击，甚至格挡来袭的攻击。体内的大量金属碎片会削弱身甲的防护效果。提高变形术技能既能减轻这种影响，也能提升伤害。"],
  ["You have horns on your head, allowing you to try to gore foes when launching melee attacks, but preventing you from wearing helmets. Each level of this mutation increases the damage of your gore attacks. The third level of this mutation prevents you from wearing any type of headgear.","你头上长着角，近战时有机会用角顶撞敌人，但无法戴头盔。这项变异每提升一级，顶撞的伤害就会增加。达到第三级后，你将无法佩戴任何头部装备。"],
])

export function localizeDetailPassages(text: string): string {
  const quoted = text.replace(/“[^<]{10,4000}(?=<|$)/g, raw => {
    const key = raw.trimEnd().replace(/\s+/g, ' ')
    const translated = citations.get(key)
    return translated ? translated + raw.slice(raw.trimEnd().length) : raw
  })
  return quoted.replace(/(?:A miniature, desiccated head|A jagged cluster of blades|You have horns on your head)[^<_]{1,900}?(?=\n\s*\n|\n_{5,}|<|$)/g, raw => {
    const key = raw.trimEnd().replace(/\s+/g, ' ').replace('temporariy', 'temporarily')
    const translated = formDescriptions.get(key)
    return translated ? translated + raw.slice(raw.trimEnd().length) : raw
  })
}
