import { crtPlainText, passiveSkillRows, sliceCrtHtml, type CrtHotkey } from '../crt-scrape'
import { rowLength } from '../grid/rows'
import { escapeHtml } from '../dom'
import { isZh, t } from './index'

const heads = new Map([['Skill', '技能'], ['Level', '等级'], ['Train', '训练'], ['Apt', '资质'], ['Cost', '消耗'], ['Target', '目标'], ['Progr', '进度'], ['Points', '点数'], ['New', '新']])
const switches = new Map([
  ['Help', '帮助'], ['set a skill target', '设定技能目标'], ['set skill target', '设定技能目标'], ['clear selected target', '清除选中目标'], ['clear all targets', '清除所有目标'],
  ['Skill descriptions', '技能说明'], ['skill descriptions', '技能说明'], ['Return to skill selection', '返回技能选择'],
  ['auto', '自动'], ['manual', '手动'], ['mode', '模式'], ['useful', '实用'], ['all', '全'], ['skills', '技能'],
  ['training', '训练'], ['cost', '消耗'], ['targets', '目标'], ['progress', '进度'], ['points', '点数'], ['new level', '新等级'], ['base', '基础'], ['enhanced', '增强'], ['level', '等级'], ['modified', '修正'],
])
const help = new Map([
  ['You have gained great experience. Select the skills to train.', '你获得了大量经验。请选择要训练的技能。'],
  ['Press the letter of a skill to read its description.', '按对应的字母查看技能说明。'],
  ['Press the letter of a skill to set its target.', '按对应的字母设定技能目标。'],
  ['Press the letter of a skill to clear its target.', '按对应的字母清除技能目标。'],
  ['Press ? for a general explanation of skilling and the various toggles.', '按 ? 查看技能训练和切换选项的说明。'],
  ['The species aptitude is in white.', '物种资质以白色显示。'],
  ['The relative cost of raising each skill is in cyan.', '提高各项技能的相对消耗以青色显示。'],
  ['The current training targets, if any.', '已设定的技能训练目标。'],
  ['In automatic mode, skills are trained as you use them.', '自动模式下，使用技能就会训练该技能。'],
  ['In manual mode, experience is spread evenly across all activated skills.', '手动模式下，经验会平均分给所有已启用的技能。'],
  ['The percentage of incoming experience used to train each skill is in brown.', '每项技能分得的新经验比例以棕色显示。'],
  ['The relative cost of raising each skill is in cyan (or red if enhanced by a manual).', '各项技能的相对训练消耗以青色显示；有技能手册加成时以红色显示。'],
  ['Select the skills you want to be trained. The chosen skills will be raised to the level shown in cyan.', '请选择要训练的技能。选中的技能将升到青色数字所显示的等级。'],
  ['Select the skills to train.', '请选择要训练的技能。'],
  ["Press the letter of a skill to choose whether you want to practise it. Skills marked with '-' will not be trained.", '按对应的字母选择是否练习该技能。标有「-」的技能不会被训练。'],
  ['The percentage of the progress done before reaching next level is in cyan.', '以青色显示升到下一级所需进度的完成百分比。'],
  ['Bonus from skill manuals is in red.', '技能手册的加成以红色显示。'],
  ['Your training target must be 27 or below!', '训练目标不得超过 27！'],
  ['You need to enable at least one skill.', '你必须启用至少一项技能。'],
  ['Press the letter of a skill to cycle between disabled (-), enabled (+) and focused (*). Focused skills train twice as fast relative to others.', '按对应的字母在停用（-）、启用（+）和专注（*）之间切换。专注技能的训练速度是其他技能的两倍。'],
])

const skillModifiers = new Map([
  ['Heroism', '英雄气概'], ['cross-training', '交叉训练'],
  ["the Hermit's pendant", '隐士吊坠'], ['wildshape', '野性变形'],
  ["the Charlatan's Orb", '江湖骗子的宝珠'], ['scribal knowledge', '抄写员的知识'],
  ['jademantle form', '翡翠披甲形态'], ["Ashenzari's anger", '艾申札利的怒火'],
  ['the Bane of the Dilettante', '浅尝者之灾'],
])

function translateHelp(text: string): string {
  const exact = help.get(text)
  if (exact) return exact
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/)
  const translated = sentences.map(sentence => {
    const modified = /^Skills (enhanced|reduced) by (.+) are in (green|magenta)\.$/.exec(sentence)
    if (!modified) return help.get(sentence) ?? t(sentence)
    const causes = modified[2].split(/,\s*(?:and\s+)?|\s+and\s+/).map(cause => {
      if (skillModifiers.has(cause)) return skillModifiers.get(cause)!
      const god = /^(.+?)(?:'s|') power$/.exec(cause)
      const name = god && t(god[1])
      return name && name !== god[1] ? `${name}的神力` : cause
    })
    if (!causes.every(cause => !/[A-Za-z]/.test(cause))) return sentence
    return `受${causes.join('、')}${modified[1] === 'enhanced' ? '增强的技能以绿色' : '削弱的技能以品红色'}显示。`
  })
  return translated.every((sentence, i) => sentence !== sentences[i]) ? translated.join('') : t(text)
}

const fit = (zh: string, width: number): string | null => {
  const padding = width - rowLength([{ text: zh }])
  return padding < 0 ? null : zh + ' '.repeat(padding)
}

/** Work on display HTML only; live hotkeys remain based on the untouched CRT. */
export function skillLine(html: string, keys: CrtHotkey[]): string {
  if (!isZh() || !html) return html
  html = html.replace(/\benhanced\s*\|\s*base\s+level\b/g, '增强|基础等级')
  const plain = crtPlainText(html)
  const rows = keys.length ? keys.filter(key => key.kind === 'row') : passiveSkillRows(plain)
  if (rows.length) {
    let out = ''
    let at = 0
    for (const { col, label } of rows) {
      const zh = t(label)
      if (zh === label) continue
      const start = col + 4
      const end = start + label.length
      if (plain.slice(start, end) !== label) continue
      // The name and its padding often live in different colour spans. Size
      // the name using both so the next column never shifts.
      const limit = end + (/^ */.exec(plain.slice(end))?.[0].length ?? 0)
      const translated = zh + ' '.repeat(Math.max(0, limit - start - rowLength([{ text: zh }])))
      const opening = /^(?:<[^/][^>]*>)*/.exec(sliceCrtHtml(html, start, start + 1, false))![0]
      const closing = Array.from(opening.matchAll(/<(\w+)/g), m => `</${m[1]}>`).reverse().join('')
      out += sliceCrtHtml(html, at, start, false) + opening + escapeHtml(zh) + closing + translated.slice(zh.length)
      at = limit
    }
    return at ? out + sliceCrtHtml(html, at, Infinity, false) : html
  }
  if (/\bSkill\s{2,}Level\b/.test(plain)) {
    const lastApt = html.lastIndexOf('Apt')
    let offset = 0
    return html.split(/(<[^>]+>)/).map((run, i) => {
      const start = offset
      offset += run.length
      return i % 2 ? run : run.replace(/\b(Skill|Level|Train|Apt|Cost|Target|Progr|Points|New)( *)/g, (full, word: string, _gap: string, at: number) => {
        const zh = heads.get(word)!
        return fit(zh, full.length) ?? (word === 'Apt' && start + at === lastApt && /\bApt\s*$/.test(plain) ? zh : full)
      })
    }).join('')
  }
  // Keep shortcut markers on their original character cells. Replace longer
  // footer prose only in the last switch, where there is no next key to move.
  if (keys.length) return html.split(/(<[^>]+>)/).map((run, i) => i % 2 ? run : run.replace(/\b(?:set (?:a )?skill target|clear selected target|clear all targets|Return to skill selection|[Ss]kill descriptions|Help|auto|manual|mode|useful|all|skills|training|cost|targets|progress|points|new level|enhanced|base|level|modified)\b( *)/g,
    (full, gap: string, offset: number) => {
      const zh = switches.get(full.trimEnd())!
      return fit(zh, full.length) ?? (keys.length === 1 && offset + full.length === run.length ? zh + gap : full)
    })).join('')
  const text = plain.trim()
  const zh = translateHelp(text)
  if (zh === text) return html
  // These explanatory lines have no controls. Use the line's leading colour
  // if the source puts a separately coloured word in the middle of a sentence.
  const first = /^(\s*)(<span\b[^>]*>)?/i.exec(html)!
  return first[1] + (first[2] ? first[2] + escapeHtml(zh) + '</span>' : escapeHtml(zh))
}
