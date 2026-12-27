// DCSS branch-data.h: short name, long name (without articles), and map code.
const groups = [
  ['地牢', 'Dungeon', 'D'], ['神殿', 'Temple', 'Ecumenical Temple'],
  ['兽人矿坑', 'Orcish Mines', 'Orcish', 'Orc'], ['精灵大厅', 'Elven Halls', 'Elven', 'Elf'],
  ['矮人大厅', 'Dwarven Hall', 'Dwarven', 'Dwarf'], ['兽巢', 'Lair', 'Lair of Beasts'],
  ['沼泽', 'Swamp'], ['浅滩', 'Shoals'], ['蛇穴', 'Snake Pit', 'Snake'],
  ['蛛巢', 'Spider Nest', 'Spider'], ['史莱姆坑', 'Slime Pits', 'Pits of Slime', 'Slime'],
  ['宝库', 'Vaults'], ['刀锋大厅', 'Hall of Blades', 'Blade'], ['墓穴', 'Crypt'],
  ['陵墓', 'Tomb', 'Tomb of the Ancients'], ['深层', 'Depths'],
  ['地狱', 'Hell', 'Vestibule of Hell', 'Vestibule'], ['迪斯', 'Dis', 'Iron City of Dis'],
  ['盖黑纳', 'Gehenna', 'Geh'], ['科库托斯', 'Cocytus', 'Coc'], ['塔尔塔罗斯', 'Tartarus', 'Tar'],
  ['佐特', 'Zot', 'Realm of Zot'], ['魔法森林', 'Forest', 'Enchanted Forest'],
  ['深渊', 'Abyss'], ['万魔殿', 'Pandemonium', 'Pan'], ['金字塔', 'Ziggurat', 'Zig'],
  ['迷宫', 'Labyrinth', 'Lab'], ['集市', 'Bazaar'], ['藏宝库', 'Trove', 'Treasure Trove'],
  ['下水道', 'Sewer'], ['藏骨堂', 'Ossuary'], ['城寨', 'Bailey'],
  ['试炼场', 'Gauntlet'], ['冰洞', 'Ice Cave', 'IceCv', 'IceCave'], ['火山', 'Volcano'],
  ['巫师实验室', 'Wizlab', "Wizard's Laboratory"], ['盐之荒原', 'Desolation', 'Desolation of Salt'],
  ['竞技场', 'Arena'], ['血肉熔炉', 'Crucible', 'Crucible of Flesh'], ['死灵城', 'Necropolis'],
  ['未知地区', 'Unknown'],
]

const names = new Map(groups.flatMap(([zh, ...aliases]) => aliases.map(alias => [alias.toLowerCase(), zh] as const)))

export function branchPlaceZh(source: string): string | undefined {
  const place = source.trim().replace(/^(?:the|an?)\s+/i, '')
  const suffix = /(?::(?:\d+|\$))+$/.exec(place)?.[0] ?? ''
  const name = names.get(place.slice(0, place.length - suffix.length).toLowerCase())
  return name && name + suffix
}

/** PromptMenu columns are separated by padding or the next printed shortcut. */
export function travelChoices(line: string) {
  return line.matchAll(/\(([A-Za-z0-9!])\)[ \t]+(\S(?:.*?\S)?)(?=[ \t]+\([A-Za-z0-9!]\)[ \t]+|[ \t]*$)/gd)
}
