// Randbooks combine a title form, a subject and sometimes an owner. Only
// translate recognised components; never guess at a generated proper name.
const forms = new Map([
  ['Atlas of', '图谱'], ['Catalogue of', '目录'], ['Codex of', '法典'],
  ['Compendium of', '汇编'], ['Elucidation of', '详解'], ['Encyclopedia of', '百科'],
  ['Handbook of', '手册'], ['Textbook on', '教科书'], ['Treatise on', '论集'],
])
const topics = new Map([
  ['Thermatology', '热能魔法'], ['the Nimbus', '云雾'], ['Lost Power', '失落之力'],
  ['Spellcasting', '施法'], ['Execration', '诅咒'], ['United Wildfire', '合流野火'],
  ['Air', '气系魔法'], ['Fire', '火系魔法'], ['Ice', '冰系魔法'], ['Earth', '土系魔法'],
  ['Applied Construction', '实用构造术'], ['Siegecraft', '攻城术'], ['Conductivity', '导电术'], ['Traps', '陷阱'],
])
const fixed = new Map([
  ['Continuing Wizardry', '进阶巫术'], ['Necronomicon', '死灵之书'], ['Grand Grimoire', '大魔典'],
  ['Everburning Encyclopedia', '永燃百科'], ['Inescapable Atlas', '无处可逃图谱'],
  ['Unrestrained Analects', '无拘语录'], ['Trismegistus Codex', '赫尔墨斯法典'],
  ['There-And-Back Book', '往返之书'], ['Great Wizards, Vol. II', '大法师传记（卷二）'],
  ['Great Wizards, Vol. VII', '大法师传记（卷七）'], ['My Sojourns in Swampland', '沼泽旅居记'],
  ["Ozocubu's Autobiography", '奥佐库布自传'], ["Maxwell's Memoranda", '麦克斯韦札记'],
  ["Young Poisoner's Handbook", '年轻毒师手册'], ['Fen Folio', '泥沼文集'], ['Akashic Record', '阿卡夏记录'],
])

export function bookName(bare: string, lookup: (text: string) => string | undefined): string | undefined {
  const exact = fixed.get(bare)
  if (exact) return `《${exact}》`
  const match = /^(?:(.+?)(?:['’]s|(?<=s)['’]) )?([A-Z][a-z]+ (?:of|on)) (.+)$/.exec(bare)
  if (!match) return undefined
  const form = forms.get(match[2])
  const parts = match[3].split(' and ').map(part => topics.get(part))
  const topic = topics.get(match[3]) ?? (parts.every(Boolean) ? parts.join('与') : undefined)
  if (!form || !topic) return undefined
  const owner = match[1] === 'Sif Muna' ? lookup(match[1]) ?? '希夫·穆娜' : match[1]
  return `${owner ? `${owner}的` : ''}《${topic}${form}》`
}
