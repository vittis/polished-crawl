import { divineEffectMessage, exactGodName, matchGodPrefix } from './gods'
import { xomEdits, xomText } from './xom'
import { stripDcss } from '../game/dcss-colors'
import { floorObject, isZh, t, tExact, tItem, translateAimLine, translateCombatActor, translateMonsterSpeech, translateStatusWord } from './index'
import { promptText, travelDestinationText } from './prompts'
import { travelChoices } from './branches'
import { formattedLabel, visibleItemName } from './game-display'
import { spellRestriction } from './spell-reasons'

type MessageEdit = { start: number; end: number; zh: string }

function combatActor(raw: string): string | null {
  const alone = /^(you|it|he|she|they|something)$/i.exec(raw)
  if (alone) return ({ you: '你', it: '它', he: '他', she: '她', they: '它们', something: '某个东西' })[alone[1].toLowerCase()]!
  return translateCombatActor(raw)
}

// One message may contain consecutive sentences with independent colours.
// Edit only fully recognized sentences; leave an unknown actor's sentence
// intact and keep the original markup and separators for the translated ones.
function combatMessage(text: string, plain: string, includeMissOnly = false): string | null {
  const hasCore = /\b(?:constrict\w*|free of|probably (?:monsters )?nearby|grabs?)\b/i.test(plain)
  const hasMiss = /\bmiss(?:es)?\b/i.test(plain)
  if (!hasCore && !(includeMissOnly && hasMiss)) return null
  const edits: MessageEdit[] = []
  const punct = (end: string) => end === '!' ? '！' : '。'
  const rules: [RegExp, ((source: string) => string | null)[]][] = [
    [/(?:^|(?<=[.!?]\s))\s*(Zombie hands)( grab )([^.!?\n]+)( from below)(!)/gd,
      [combatActor, () => '从下方抓住了', combatActor, () => '', punct]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( grabs? | constricts? )(?!misses?\b)([^.!?\n]+)([.!])/gdi,
      [combatActor, verb => /^ grab/i.test(verb) ? '抓住了' : '缠住了', combatActor, punct]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( (?:barely |closely |completely )?miss(?:es)? )([^.!?\n]+)([.!])/gdi,
      [combatActor, verb => /completely/i.test(verb) ? '完全没有击中' : /barely|closely/i.test(verb) ? '险些击中' : '没有击中', combatActor, punct]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( (?:is|are) (?:being )?constricted by )([^.!?\n]+)([.!])/gdi,
      [combatActor, () => '被', combatActor, end => '缠住了' + punct(end)]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( (?:is|are) (?:being )?constricted)([.!])/gdi,
      [combatActor, () => '被缠住了', punct]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( breaks? free of )([^.!?\n]+)([.!])/gdi,
      [combatActor, () => '挣脱了', combatActor, end => '的束缚' + punct(end)]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( struggles? to escape constriction)([.!])/gdi,
      [combatActor, () => '试图挣脱束缚', punct]],
    [/(?:^|(?<=[.!?]\s))\s*([^.!?\n]+?)( is probably nearby)([.!])(?:( \(Press )\*t( to temporarily disregard this\.\)))?/gd,
      [combatActor, () => '可能就在附近', punct, () => '（按 ', () => ' 暂时忽略此警告。）']],
    [/(?:^|(?<=[.!?]\s))\s*(There are probably monsters nearby)([.!])(?:( \(Press )\*t( to temporarily disregard this\.\)))?/gd,
      [() => '附近可能有怪物', punct, () => '（按 ', () => ' 暂时忽略此警告。）']],
  ]
  const covered: [number, number][] = []
  for (const [pattern, translations] of rules) {
    for (const match of plain.matchAll(pattern)) {
      const sentence: MessageEdit[] = []
      let resolved = true
      translations.forEach((translate, i) => {
        const range = match.indices?.[i + 1]
        if (!range) return
        const source = match[i + 1]
        const add = (start: number, value: string, zh: string) => {
          if (value !== zh) sentence.push({ start, end: start + value.length, zh })
        }
        if (translate === combatActor) {
          const actor = /^(your |the |an? )?(invisible )?(.+)$/i.exec(source)
          if (actor) {
            const [, article = '', invisible = '', name] = actor
            add(range[0], article, /^your /i.test(article) ? '你的' : '')
            add(range[0] + article.length, invisible, invisible ? '隐形的' : '')
            const properName = /^[A-Z][a-z]+(?: [A-Z][a-z]+)*$/.test(name)
            const actorName = combatActor(name) ?? (properName && (/^your /i.test(article) || invisible || article === '') ? name : null)
            if (actorName === null) resolved = false
            else add(range[0] + article.length + invisible.length, name, actorName)
            return
          }
        }
        const translated = translate(source)
        if (translated === null) resolved = false
        else add(range[0], source, translated)
      })
      if (resolved) {
        edits.push(...sentence)
        if (match.indices?.[0]) covered.push(match.indices[0])
      }
    }
  }
  if (!edits.length) return null
  // Also translate any remaining untouched plain-text sentences in the same message
  // (e.g. "You hit the orc. There are probably monsters nearby.").
  covered.sort((a, b) => a[0] - b[0])
  let cursor = 0
  for (const [start, end] of [...covered, [plain.length, plain.length] as [number, number]]) {
    if (start > cursor) {
      const gap = plain.slice(cursor, start)
      const trimmed = gap.trim()
      if (trimmed && /[A-Za-z]/.test(trimmed)) {
        const zh = t(trimmed)
        if (zh !== trimmed) {
          const lead = gap.length - gap.trimStart().length
          edits.push({ start: cursor + lead, end: cursor + lead + trimmed.length, zh })
        }
      }
    }
    cursor = Math.max(cursor, end)
  }
  return applyMessageEdits(text, edits)
}

function applyMessageEdits(text: string, edits: MessageEdit[]): string {
  edits.sort((a, b) => a.start - b.start)
  let offset = 0
  return text.split(/(<[^>]+>)/).map((run, index) => {
    if (index % 2 || !run) return run
    const start = offset
    offset += run.length
    let cursor = start
    let shown = ''
    for (const edit of edits) {
      const from = Math.max(cursor, edit.start)
      const to = Math.min(offset, edit.end)
      if (from >= to) continue
      shown += run.slice(cursor - start, from - start)
      // Tags within a translated capture stay in order; a tag between
      // captures (e.g. a highlighted actor or shortcut) stays at its boundary.
      const position = (at: number) => Math.round((at - edit.start) * edit.zh.length / (edit.end - edit.start))
      shown += edit.zh.slice(position(from), position(to))
      cursor = to
    }
    return shown + run.slice(cursor - start)
  }).join('')
}

function immolationMessage(text: string, plain: string): string | null {
  // The engine's current wording omits “quickly”. Match the complete line
  // before generic combat suffixes can translate just “dissipates.”
  const match = /^\s*(The air around you briefly surges with heat,)( but it )(quickly )?(dissipates\.)(?: (x)\d+)?\s*$/d.exec(plain)
  if (!match) return null
  const translated = ['你周围的空气骤然一热，', '但热浪', '很快', '消散了。', '×']
  const edits: MessageEdit[] = []
  translated.forEach((zh, i) => {
    const span = match.indices?.[i + 1]
    if (span) edits.push({ start: span[0], end: span[1], zh })
  })
  return applyMessageEdits(text, edits)
}

function displayFloorList(text: string): string | null {
  // items.cc emits the named contents of a floor stack as a separate
  // message, joined by "; ", with a colour run for each item.
  const parts = text.split('; ')
  if (parts.length < 2) return null
  const names = parts.map(part => stripDcss(part).trim())
  if (!names.every(name => /^(?:an?|the|some|\d+|[+-]\d+)\s+\S/i.test(name) && !/[.!?](?:\s|$)/.test(name))) return null
  const translated = names.map(tItem)
  if (translated.every((name, i) => name === names[i])) return null

  return parts.map((part, i) => {
    if (translated[i] === names[i]) return part
    // Replace the text at the first visible run and keep the colour switches
    // in place, including ones that restore the colour for the next item.
    let inserted = false
    return part.split(/(<\/?[a-z]+>)/i).map((run, index) => {
      if (index % 2) return run
      if (inserted || !run.trim()) return ''
      inserted = true
      return translated[i]
    }).join('')
  }).join('；')
}

const stockMessages = new Map([
  ["There's nothing to open nearby.", '附近没有可以打开的门。'], ["There's nothing to close nearby.", '附近没有可以关闭的门。'],
  ["It's broken and can't be closed.", '门已经损坏，无法关闭。'], ["It's broken and can't be closed!", '门已经损坏，无法关闭！'],
  ['That door is sealed shut!', '那扇门已被封死！'], ['The door is shut tight!', '门被牢牢锁住了！'],
  ["It's already open!", '门已经开了！'], ["It's already closed!", '门已经关了！'],
  ["There isn't anything that you can close there!", '那个方向没有可关闭的门！'],
  ["There isn't anything that you can open there!", '那个方向没有可打开的门！'],
  ['Something is blocking the doorway!', '有东西挡住了门口！'], ['You are standing in the doorway!', '你正站在门口！'],
  ['You are too confused!', '你太混乱了！'], ['You cannot move.', '你无法移动。'],
  ['You cannot move away from the source of your fear!', '你无法远离令你恐惧的源头！'],
  ['You are caught in a web!', '你被蛛网缠住了！'], ['You are caught in a net!', '你被网缠住了！'],
  ['You struggle to detach yourself from the web.', '你挣扎着想摆脱蛛网。'], ['The web tears apart.', '蛛网被扯破了。'],
  ['You struggle against the net.', '你挣扎着想摆脱束网。'], ['You rip the net and break free!', '你撕破了网，重获自由！'],
  ['You cannot teleport right now.', '你现在无法传送。'], ['You cannot see that place.', '你看不到那里。'],
  ['You are too exhausted to go berserk.', '你太疲惫了，无法进入狂暴。'], ['You are too injured to fight recklessly!', '伤势过重，已停止自动战斗！'],
  ['No monsters in view!', '视野内没有怪物！'], ['No target in view!', '视野内没有目标！'],
  ['There are no items here.', '这里没有物品。'], ['There is nothing here that can be picked up.', '这里没有可以拾取的物品。'],
  ['Your pack is full.', '背包已满。'], ['You have no room for that item.', '背包没有空间放这件物品。'],
  ['You have nothing to drop.', '没有可以丢下的物品。'], ['You have nothing to quiver.', '没有可预备的物品。'],
  ['You have no spells to cast.', '你还没有可施放的法术。'], ['You have no spells to memorise.', '你没有可记忆的法术。'],
  ['You do not have enough magic to cast this spell.', '魔力不足，无法施放这个法术。'],
  ['You cannot cast spells while silenced!', '沉默期间无法施法！'], ['You cannot cast spells while confused.', '混乱期间无法施法。'],
  ['You are even more covered in liquid fire!', '你身上沾了更多液态火焰！'],
  ['You are covered in liquid fire!', '你身上沾满了液态火焰！'],
  ['Ashenzari welcomes you!', '艾申扎利欢迎你！'],
  ['Ashenzari warns you of distant threats and treasures.', '艾申扎利提醒你远处有威胁和宝藏。'],
  ['Ashenzari shows you where magical portals lie.', '艾申扎利向你揭示魔法传送门的位置。'],
  ['There is an entrance to an ossuary on this level. Hurry and find it before the portal is buried!', '本层有一处藏骨堂入口。趁入口还未被掩埋，赶快找到它！'],
  ['Something appears at your feet!', '有东西出现在你脚下！'],
])

function stockMessage(text: string): string | undefined {
  const exact = stockMessages.get(text)
  if (exact) return exact
  const attack = /^You attack the floor!(?: x(\d+))?$/.exec(text)
  if (attack) return `你攻击了地面！${attack[1] ? ` x${attack[1]}` : ''}`
  const defy = /^You lash out against (.+)'s attempt to control you!$/.exec(text)
  if (defy) return `你奋力反抗${tExact(defy[1])}的控制！`
  const sand = /^\(a (very )?distant avalanche of sand\)\.?$/.exec(text)
  if (sand) return `（${sand[1] ? '极远处' : '远处'}传来沙土崩落声）${text.endsWith('.') ? '。' : ''}`
}

const blasts = new Map([
  ['blast of poison', '毒气冲击'], ['blast of flame', '烈焰冲击'], ['blast of fire', '火焰冲击'], ['blast of cold', '寒气冲击'],
  ['blast of ice', '寒冰冲击'], ['blast of acid', '强酸冲击'], ['blast of steam', '蒸汽冲击'], ['blast of negative energy', '负能量冲击'],
  ['blast of lightning', '雷电冲击'], ['fiery explosion', '烈焰爆炸'], ['explosion', '爆炸'], ['fireball', '火球'],
  ['iceblast', '冰爆'], ['freezing blast', '冰冻冲击'], ['flame wave', '火焰波'], ['ball of steam', '蒸汽球'],
  ['cloud of poison', '毒云'], ['cloud of flame', '火焰云'], ['cloud of freezing vapour', '冰雾'], ['cloud of steam', '蒸汽云'],
])
const danger = new Map([['safe', '安全'], ['mildly dangerous', '稍有危险'], ['dangerous', '危险'], ['quite dangerous', '相当危险'], ['extremely dangerous', '极度危险']])

// Match on the complete visible line; edit each field independently so a
// highlighted spell, warning, percentage or item never takes its neighbour's colour.
function fieldMessage(text: string, plain: string): string | null {
  const render = (match: RegExpExecArray, fields: (string | undefined)[]) => {
    const edits: MessageEdit[] = []
    fields.forEach((zh, i) => {
      const range = match.indices![i + 1]
      if (range && zh !== undefined) edits.push({ start: range[0], end: range[1], zh })
    })
    return applyMessageEdits(text, edits)
  }
  const faith = /^\s*(You (?:abandon|worship|pray to|kneel at the altar of|have lost your religion with|are now a worshipper of|have incurred the wrath of|have been forgiven by|are under penance with|feel guilty for betraying) |A gift from |Really abandon |Do you wish to join |Do you wish to worship )([^.!?]+)([.!?])\s*$/d.exec(plain)
  if (faith) {
    const god = exactGodName(faith[2], t)
    const prefix: Record<string, string> = {
      'You abandon ': '你放弃了对', 'You worship ': '你信奉', 'You pray to ': '你向', 'You kneel at the altar of ': '你跪在',
      'You have lost your religion with ': '你不再信奉', 'You are now a worshipper of ': '你如今信奉',
      'You have incurred the wrath of ': '你激怒了', 'You have been forgiven by ': '你已得到', 'You are under penance with ': '你正在向',
      'You feel guilty for betraying ': '你因背弃', 'A gift from ': '神赐来自', 'Really abandon ': '确定要放弃对',
      'Do you wish to join ': '你愿意信奉', 'Do you wish to worship ': '你愿意信奉',
    }
    const suffix: Record<string, string> = { 'You abandon ': '的信仰', 'You pray to ': '祈祷', 'You kneel at the altar of ': '的祭坛前',
      'You have been forgiven by ': '的宽恕', 'You are under penance with ': '赎罪', 'You feel guilty for betraying ': '而心怀愧疚',
      'Really abandon ': '的信仰吗', 'Do you wish to join ': '吗', 'Do you wish to worship ': '吗' }
    if (god) return render(faith, [prefix[faith[1]], god, (suffix[faith[1]] ?? '') + (faith[3] === '?' ? '？' : faith[3] === '!' ? '！' : '。')])
  }
  const offer = /^\s*(Vehumet)( offers you knowledge of | offers you the use of )([^.!?]+)([.!])\s*$/d.exec(plain)
  if (offer) return render(offer, [t(offer[1]), offer[2].includes('knowledge') ? '传授你法术「' : '允许你使用法术「', t(offer[3]), offer[4] === '!' ? '」！' : '」。'])
  const gift = /^\s*(You (?:gain|lose|recover) )(\d+)( (?:piety|gold pieces?|magic points?|health points?))([.!])\s*$/d.exec(plain)
  if (gift) return render(gift, [gift[1].includes('lose') ? '你失去了' : gift[1].includes('recover') ? '你恢复了' : '你获得了', undefined,
    gift[3].includes('gold') ? '枚金币' : gift[3].includes('magic') ? '点魔力' : gift[3].includes('health') ? '点生命' : '点虔诚', gift[4] === '!' ? '！' : '。'])
  if (text.includes('<') && /^[A-Za-z]/.test(plain)) {
    const deity = matchGodPrefix(plain)
    if (deity?.rest) {
      const translated = divineEffectMessage(plain.trim(), t)
      const name = t(deity.key)
      if (translated?.startsWith(name)) {
        const end = plain.trim().length - deity.rest.length - 1
        return applyMessageEdits(text, [{ start: 0, end, zh: name }, { start: end, end: plain.trim().length, zh: translated.slice(name.length) }])
      }
    }
  }
  const shot = /^\s*(Fire:)(\s*[a-zA-Z]\)\s+)(.+?)\s*$/d.exec(plain)
  if (shot) return render(shot, ['射击：', undefined, visibleItemName(shot[3])])
  const cast = /^\s*(Casting:|Aiming:)\s*(.+?)\s*(\()([^;()]+)(; )([0-9]+%)( risk of failure)(\))\s*$/d.exec(plain)
  if (cast && danger.has(cast[4])) return render(cast, [cast[1] === 'Casting:' ? '施法：' : '瞄准：', t(cast[2]), '（', danger.get(cast[4]), '；', undefined, ' 失败率', '）'])
  const blast = /^\s*(The [a-z ]+)( engulfs )([^.!?<>\n]+?)( but does no damage)?([.!]+)\s*$/d.exec(plain)
  if (blast) {
    const source = blasts.get(blast[1].slice(4)), target = combatActor(blast[3])
    if (source && target) return render(blast, [source, '吞没了', target, '，但没有造成伤害', blast[5].replaceAll('!', '！').replaceAll('.', '。')])
  }
  return null
}

/** Translate the whole message before colour spans split it into fragments. */
export function displayMessageLine(text: string): string {
  if (!isZh()) return text
  const floorList = displayFloorList(text)
  if (floorList !== null) return floorList
  if (/<[^>]+>/.test(text)) {
    const exactStyled = tExact(text.trim())
    if (exactStyled !== text.trim()) return exactStyled
  }
  const plain = stripDcss(text)
  const chaosFields = xomEdits(plain, t)
  if (chaosFields) return applyMessageEdits(text, chaosFields)
  const chaos = xomText(plain.replace(/\s+/g, ' '), t)
  if (chaos) return formattedLabel(text, () => chaos, plain.trim())
  const fields = fieldMessage(text, plain)
  if (fields) return fields
  if (/^\s*\([A-Za-z0-9!]\)[ \t]+/.test(plain)) {
    const edits: MessageEdit[] = []
    let offset = 0
    for (const row of plain.split('\n')) {
      for (const choice of travelChoices(row)) {
        const zh = travelDestinationText(choice[2])
        const [start, end] = choice.indices![2]
        if (zh !== choice[2]) edits.push({ start: offset + start, end: offset + end, zh })
      }
      offset += row.length + 1
    }
    if (edits.length) return applyMessageEdits(text, edits)
  }
  const speechStyle = /^(\s*<((?:bg:)?[a-z]+)>)([^<>]*)(<\/\2>\s*)$/i.exec(text)
  const speech = translateMonsterSpeech((speechStyle?.[3] ?? text).trim())
  if (speech) return speechStyle ? `${speechStyle[1]}${speech}${speechStyle[4]}` : speech
  const immolation = immolationMessage(text, plain)
  if (immolation !== null) return immolation
  const combat = combatMessage(text, plain)
  if (combat !== null) return combat
  const ribbonLine = plain.trim() === 'The ribbon worm expels a string of sticky webbing.'
  if (ribbonLine) {
    const outer = /^(\s*<([a-z]+)>)[\s\S]*?(<\/\2>\s*)$/i.exec(text)
    return outer ? `${outer[1]}带状虫喷出一缕黏网。${outer[3]}` : '带状虫喷出一缕黏网。'
  }
  if (!/<[^>]+>/.test(text) || /^\s*(?:Where to\?|What level of )/.test(plain) || /\?\s*(?:\([yYnN]\/[yYnN]\))?\s*$/.test(plain)) {
    const question = plain.trim()
    const prompt = promptText(question)
    if (prompt !== question) {
      const start = plain.length - plain.trimStart().length
      return applyMessageEdits(text, [{ start, end: start + question.length, zh: prompt }])
    }
  }
  const wrapped = plain.trim().replace(/\s+/g, ' ')
  if (/^Your orb releases a meteor shower!$/i.test(wrapped)) return formattedLabel(text, () => '你的宝珠释放出一阵流星雨！', plain.trim())
  if (/^Ashenzari invites you to chain yourself with knowledge of /.test(wrapped)) {
    const localized = t(wrapped)
    if (localized !== wrapped) return formattedLabel(text, () => localized, plain.trim())
  }
  const supplemental = stockMessage(wrapped)
  if (supplemental) return formattedLabel(text, () => supplemental, plain.trim())
  const exactPlain = tExact(plain.trim())
  if (exactPlain !== plain.trim() && (!/<[^>]+>/.test(text) || plain.trim() === 'Even you can\'t go there right now. Sorry!')) return exactPlain
  const spell = spellRestriction(plain, t)
  if (spell) {
    const shown = formattedLabel(text, () => spell, plain.trim())
    if (shown !== text) return shown
  }
  // item-use.cc and items.cc print old slot -> inventory slot - visible name.
  const reassigned = /^(\s*[A-Za-z] -> [A-Za-z] - )(.+?)\s*$/.exec(plain)
  if (reassigned) return formattedLabel(text, visibleItemName, reassigned[2])
  const parts = text.split(/(<\/?(?:bg:)?[a-z]+>)/i)
  if (plain.trim() === 'Press ? for a list of commands and other information.' && parts.includes('?')) {
    return parts.map((part, i) => i % 2 ? part : part
      .replace('Press ', '按 ')
      .replace(' for a list of commands and other information.', ' 查看指令列表及其他信息。')).join('')
  }
  if (plain.trim() === 't - Shout!  Anything else - Cancel.') {
    return parts.map((part, i) => i % 2 ? part : part.replace('t - Shout!', 't - 大喊！').replace('Anything else - Cancel.', '其他键 - 取消。')).join('')
  }
  if (plain.trim() === '(press Y on the ability menu to convert to Beogh)' && parts.includes('a') && parts.includes('Y')) {
    return parts.map((part, i) => i % 2 ? part : part.replace('(press ', '（按 ').replace(' on the ', ' 改信贝奥格，需先打开能力菜单（').replace('bility menu to convert to Beogh)', '））')).join('')
  }
  // Engine floor summaries colour each visible object independently. Preserve
  // those colours, even when we can only translate the surrounding copy.
  if (/^(?:Found|You see here) .+\.$/.test(plain) && parts.filter((_, i) => i % 2 === 0).filter(p => p.trim()).length > 1) {
    return parts.map((part, i) => {
      if (i % 2 || !part.trim()) return part
      const head = /^(Found|You see here) /.exec(part)
      const label = head ? (head[1] === 'Found' ? '发现了' : '你在这里看到') : ''
      const objects = head ? part.slice(head[0].length) : part
      return label + objects.split(/((?<!\{[^}]*)(?:,\s*(?:and\s+)?|\s+and\s+(?=(?:an?|the|\d+)\s)|^\s*and\s+|\s+and\s*$)|\.$)/).map((segment, j) => {
        if (j % 2) return segment === '.' ? '。' : '、'
        return segment.trim() ? floorObject(segment.trim()) : segment
      }).join('')
    }).join('')
  }
  if (plain === 'Deactivating autopickup; reactivate with Ctrl-A.' && parts.includes('Ctrl-A')) {
    return parts.map((part, i) => i % 2 ? part : part
      .replace('Deactivating autopickup; reactivate with ', '已关闭自动拾取。按 ')
      .replace(/^\.$/, ' 重新开启。')).join('')
  }
  const dotActions = new Map([
    [' to intensify the flame waves.)', ' 增强火焰波。）'],
    [' to continue winding your bee.)', ' 继续给发条蜂上弦。）'],
  ])
  const dotAction = /^\(Press \.( to .+\)\s*)$/.exec(plain)
  const dotCopy = dotAction && dotActions.get(dotAction[1].trimEnd())
  if (dotCopy && parts.includes('.')) {
    return parts.map((part, i) => i % 2 ? part : part
      .replace('(Press ', '（按 ')
      .replace(dotAction[1].trimEnd(), dotCopy)).join('')
  }
  const simpleAim = /^(Aiming|Casting): (.+)$/.exec(plain)
  if (simpleAim && parts.some((part, i) => i % 2 === 0 && part.trim() === simpleAim[2])) {
    const action = t(simpleAim[2])
    if (action !== simpleAim[2]) return parts.map((part, i) => i % 2 ? part : part.trim() === simpleAim[2]
      ? part.replace(simpleAim[2], () => action) : part.trim() === `${simpleAim[1]}:` ? part.replace(`${simpleAim[1]}:`, simpleAim[1] === 'Aiming' ? '瞄准：' : '施法：') : part).join('')
  }
  if (/^The spell is (?:quite|extremely) dangerous to miscast \(\d+% risk of failure\)! Continue anyway\?\s*$/.test(plain)) {
    return parts.map((part, i) => i % 2 ? part : part
      .replace('The spell is quite dangerous to miscast (', '此法术施放失败时相当危险（失败率 ')
      .replace('The spell is extremely dangerous to miscast (', '此法术施放失败时极度危险（失败率 ')
      .replace(' risk of failure)! Continue anyway?', '）！仍要继续吗？')).join('')
  }
  const forcedCast = plain === "You can't see any susceptible monsters within range! (Use Z to cast anyway.)"
  if (forcedCast && parts.some((part, i) => i % 2 === 0 && part === 'Z')) {
    return parts.map((part, i) => i % 2 ? part : part
      .replace("You can't see any susceptible monsters within range! (Use ", '射程内看不到可受影响的怪物！（按 ')
      .replace(' to cast anyway.)', ' 强制施法。）')).join('')
  }
  if (/^Press: \? - help, [^,\n]+ - select action(?:, [^,\n]+ or [^,\n]+ - cycle)?\s+(?:Shift-Dir - straight line|Dir - move target|Dir - look around, f - activate)$/.test(plain.trim())) {
    return parts.map((part, i) => i % 2 ? part : part.replace('Press: ', '按键：')
      .replace(' - help, ', ' - 帮助，').replace(/ - select action(?:, )?/, action => action.endsWith(', ') ? ' - 选择动作，' : ' - 选择动作')
      .replace(' or ', ' 或 ')
      .replace(' - cycle', ' - 切换').replace('Shift-Dir - straight line', 'Shift + 方向键 - 直线瞄准')
      .replace('Dir - move target', '方向键 - 移动准星')
      .replace('Dir - look around, f - activate', '方向键 - 环顾，f - 激活')).join('')
  }
  const aim = /^(Aim|Confirm quaff|Heal|Fragment what \(e\.g\. wall or brittle monster\)\?): (.+)$/.exec(plain)
  if (aim && parts.some((part, i) => i % 2 === 0 && part.trim() === `${aim[1]}:`)) {
    const label = aim[1] === 'Aim' ? '瞄准：' : aim[1] === 'Confirm quaff' ? '确认饮用：' : aim[1] === 'Heal' ? '治疗：' : '要击碎什么？（例如墙壁或易碎的怪物）：'
    let core = true
    const shown = parts.map((part, i) => {
      if (i % 2 || !part.trim()) return part
      if (part.trim() === `${aim[1]}:`) return part.replace(`${aim[1]}:`, label)
      if (core) {
        core = false
        if (part.trim() === aim[2]) return part.replace(aim[2], () => translateAimLine(`Aim: ${aim[2]}`)?.slice(3) ?? aim[2])
        const statusAt = part.lastIndexOf('(')
        if (statusAt > 0) {
          const head = part.slice(0, statusAt).trimEnd()
          return (translateAimLine(`Aim: ${head}`)?.slice(3) ?? head) + '（' + localizeTargetStatus(part.slice(statusAt + 1))
        }
      }
      return localizeTargetStatus(part)
    })
    return shown.join('')
  }
  let complete = true
  const result = parts.map((part, i) => {
    if (i % 2 || !/[A-Za-z]/.test(part)) return part
    const source = part.trim()
    if (/^x\d+;?$/.test(source)) return part.replace(source, source.replace('x', '×'))
    const zh = promptText(source)
    if (zh === source) complete = false
    return part.replace(source, () => zh)
  })
  // Each independently translated run stays in its source colour. If an
  // inline colour splits an unrecognized phrase, keep that line unchanged.
  if (complete) return result.join('')
  const missCombat = combatMessage(text, plain, true)
  if (missCombat !== null) return missCombat
  const repeat = /^([\s\S]+?)(\s+x\d+(?:\s*<\/[a-z]+>)?\s*)$/.exec(text)
  if (repeat) {
    const inner = displayMessageLine(repeat[1])
    if (inner !== repeat[1]) return inner + repeat[2]
  }
  const whole = t(plain.trim())
  if (whole === plain.trim()) {
    // A new engine line should not force every other sentence back to English.
    if (plain.length > 2048 || !/[.!?]\s+/.test(plain)) return text
    const sentences = [...plain.matchAll(/[^.!?\n]+[.!?]+(?=\s|$)/gd)]
    if (sentences.length < 2) return text
    const edits: MessageEdit[] = []
    let cursor = 0
    for (const sentence of sentences) {
      if (plain.slice(cursor, sentence.index).trim()) return text
      const raw = sentence[0].trimStart()
      cursor = sentence.index! + sentence[0].length
      const zh = stockMessage(raw) ?? fieldMessage(raw, raw) ?? t(raw)
      if (zh !== raw) edits.push({ start: cursor - raw.length, end: cursor, zh })
    }
    return edits.length && !plain.slice(cursor).trim() ? applyMessageEdits(text, edits) : text
  }
  if (!/<[^>]+>/.test(text)) return whole
  // Preserve multi-tag or bg: outer wrappers when there is no interior tag split,
  // or paired outer tags such as <bg:blue>...</bg:blue> / <red>...</red>.
  const outerSingle = /^(\s*(?:<(?:bg:)?[a-z]+>)+)([^<>]+)((?:<\/?(?:bg:)?[a-z]+>)*\s*)$/i.exec(text)
  if (outerSingle) return `${outerSingle[1]}${whole}${outerSingle[3]}`
  const outerPaired = /^(\s*<((?:bg:)?[a-z]+)>)[\s\S]*?(<\/\2>\s*)$/i.exec(text)
  if (outerPaired) return `${outerPaired[1]}${whole}${outerPaired[3]}`
  return text
}

function localizeTargetStatus(part: string): string {
  return part.replace(/[^,()]+|[,()]/g, token => token === ',' ? '，' : token === ')' ? '）' : token === '(' ? '（' : translateStatusWord(token))
}

/** Stock DCSS game messages only; unknown channels and launcher text stay raw. */
export function isGameTextChannel(channel?: number): boolean {
  // mpr.h (0.34.1): exclude diagnostics (25) and dgamelaunch messages (32).
  return channel !== undefined && Number.isInteger(channel) && channel >= 0 && channel <= 34 && channel !== 25 && channel !== 32
}

export function gameMessageText(text: string, channel?: number): string {
  return isGameTextChannel(channel) ? displayMessageLine(text) : text
}

export function translateMessageHistory(text: string): string {
  if (!isZh()) return text
  // message.cc adds one prefix glyph to each row in replay_messages. It
  // can be in a separate colour run, even when the glyph is just a space.
  return text.split('\n').map((line) => {
    const prefix = /^(?:<\/?[a-z]+>)*[_ ]/i.exec(line)?.[0] ?? ''
    return prefix + displayMessageLine(line.slice(prefix.length))
  }).join('\n')
}
