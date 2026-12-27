// The chaos battleshape changes its displayed name as it charges. All forms share the same lore.
export const shapeNames: Record<string, string> = {
  "battlecube": "战斗立方体",
  "battleoctahedron": "战斗八面体",
  "battledodecahedron": "战斗十二面体",
  "chaos battleshape": "混沌战斗多面体"
}
export const shapeProse: Record<string, string> = {
  "A scintillating and ever-changing prism of pure chaos that resonates with its partner's actions.": "这是一枚由纯粹的混沌凝成的棱晶，流光闪烁，变幻不定。它会与伙伴的行动产生共鸣。",
  "Each time its partner performs a melee attack, it will launch a barrage of chaotic energy at a random enemy and change its form. After doing this several times, it will become fully charged and stop resonating with attacks.": "伙伴每次发动近战攻击时，它都会向一名随机敌人连射混沌能量，随后变换形态。重复数次后，它会充满能量，不再响应近战攻击。",
  "If its partner casts a spell in this state, it will violently release its stored power with an effect that scales to the level of spell used:": "充能完毕后，伙伴一旦施法，它就会猛烈释放积蓄的能量。效果取决于所施放法术的等级：",
  "Level 1-4: Blast 3 random enemies with chaos.": "1–4 级：用混沌能量轰击 3 名随机敌人。",
  "Level 5-7: Blast 5 random enemies with chaos and create shooting stars.": "5–7 级：用混沌能量轰击 5 名随机敌人，并生成流星。",
  "Level 8-9: Blast 7 random enemies with chaos explosions and create even more shooting stars.": "8–9 级：引发混沌爆炸，轰击 7 名随机敌人，并生成更多流星。"
}

export function shapeName(text: string): string | undefined {
  const match = /^(?:(a|an|the|your) )?(battlecube|battleoctahedron|battledodecahedron|chaos battleshape)\.?$/i.exec(text)
  if (match) return (match[1]?.toLowerCase() === 'your' ? '你的' : '') + shapeNames[match[2].toLowerCase()]
}

export function shapeParagraph(text: string): string | undefined {
  const flat = text.replace(/[\u2010-\u2014\u2212]/g, '-').replace(/\u2019/g, "'").replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim().replace(/Level (\d)[–—−](\d)/g, 'Level $1-$2')
  const rows = flat.split(/ (?=Level [158]-[479]:)/)
  if (rows.every(row => Object.prototype.hasOwnProperty.call(shapeProse, row))) {
    return rows.map(row => shapeProse[row]).join('\n')
  }
}
