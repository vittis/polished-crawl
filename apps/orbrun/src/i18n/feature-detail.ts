import { isZh, tTitle } from './index'
import { lookupProse } from './describe'
import { FEATURE_PROSE } from './feature-prose-zh'

// These sentences are appended by get_feature_desc, not stored in the
// description catalogue. Keep the actual command keys and numeric values.
const key = '((?:<w>)?(?:<<|[^\\s])(?:</w>)?)'
const destinations: Record<string, string> = { 'the staircase': '楼梯', 'the escape hatch': '逃生口', 'the transporter': '传送器', Hell: '地狱', 'to Hell': '地狱' }
function destination(name: string): string {
  const portal = name.replace(/^through /, '')
  return destinations[portal] ?? tTitle(portal)
}
const rules: [RegExp, (...args: string[]) => string][] = [
  [new RegExp(`^Pray here with ${key} to learn more\\.$`), k => `在此按 ${k} 祈祷以了解更多。`],
  [new RegExp(`^While standing here, you can traverse (.+?) with the ${key} key\\.$`), (name, k) => `站在这里时，按 ${k} 键即可通过${destination(name)}。`],
  [new RegExp(`^You can view the location it leads to by examining it with ${key} and pressing ${key}\\.$`), (a, b) => `按 ${a} 查看地图，然后按 ${b} 查看其目的地。`],
  [new RegExp(`^While standing here, you can exit the dungeon with the ${key} key\\.$`), k => `站在这里时，按 ${k} 键即可离开地牢。`],
  [new RegExp(`^<w>While standing here, you can crack open (.+?) with the</w> <cyan>(.+?)</cyan> <w>key</w>\\.$`), (name, k) => `站在这里时，按 <cyan>${k}</cyan> 键即可打破${destination(name)}。`],
  [new RegExp(`^While adjacent to it, you can (normally )?(open|close) it by pressing the ${key} key\\.$`), (normal, verb, k) => `站在旁边时，${normal ? '通常' : ''}按 ${k} 键即可${verb === 'open' ? '打开' : '关闭'}它。`],
  [new RegExp(`^While standing here, you can (try to )?(enter|exit) (.+?) with (?:with )?the ${key} key( if you have enough runes)?(; it will vanish after you do so)?\\.$`), (attempt, verb, name, k, runes, vanish) => `站在这里时，${runes ? '若拥有足够的符文，' : ''}按 ${k} 键即可${attempt ? '尝试' : ''}${verb === 'enter' ? '进入' : '离开'}${destination(name)}${vanish ? '；通过后它将消失' : ''}。`],
  [/^It does (\d+d\d+) damage\.$/, n => `它造成 ${n} 点伤害。`],
  [/^Stepping on it inflicts (\d+d\d+) damage\.$/, n => `踩上去会受到 ${n} 点伤害。`],
  [/^It inflicts (.+?) damage when channelled\.$/, n => `引导时造成 ${n} 点伤害。`],
  [/^\(If you entered the Abyss now, you could be pulled as deep as Abyss:(\d+)\.\)$/, n => `（如果现在进入深渊，你可能被拉至深渊第 ${n} 层。）`],
]
const lines: Record<string, string> = {
  'It can be dug through.': '可以将它挖通。',
  'You are here.': '你就在这里。',
  'You have not yet explored it and cannot tell where it leads.': '你还没有探索过这里，不知道它通往何处。',
  'However, this will not work until the sealing runes wear off.': '不过，必须等封印符文消失后才能这样做。',
  'A suitable weapon or spell can reach past it.': '合适的武器或法术可以越过它。',
  'Some spells can be cast through it.': '某些法术可以穿过它。',
  'Your adherence to the laws of Zin forbids you from using such a device.': '你遵守辛的律法，禁止使用这种装置。',
  'You must first come back to life before you may mutate.': '你必须先恢复生命，才能发生变异。',
  'This is completely useless to you, as you cannot mutate.': '你无法变异，因此它对你毫无用处。',
}

function sentence(raw: string): string {
  const plain = raw.replace(/<\/?(?:bg:)?[a-z]+>/gi, '').replace(/\s+/g, ' ').trim()
  const direct = lines[plain] ?? lookupProse(raw)
  if (direct) return direct
  for (const [pattern, translate] of rules) {
    const match = pattern.exec(raw.replace(/\s+/g, ' ').trim())
    if (match) return translate(...match.slice(1))
  }
  return raw
}

export function featureBody(raw: string): string {
  if (!isZh() || !raw) return raw
  const chunks = raw.split('\n')
  const out: string[] = []
  // Longest exact catalogue match first, including wrapped and multi-paragraph
  // descriptions. Never replace unrelated live text merely by feature title.
  for (let i = 0; i < chunks.length;) {
    let end = chunks.length
    for (; end > i; end--) {
      const source = chunks.slice(i, end).join('\n')
      const translated = FEATURE_PROSE[source.replace(/\s+/g, ' ').trim()] ?? lookupProse(source)
      if (translated) { out.push(translated); break }
    }
    if (end === i) {
      for (end = chunks.length; end > i; end--) {
        const raw = chunks.slice(i, end).join('\n')
        if (end > i + 1 && (!/^(?:<w>)?(?:While |Pray here )/.test(raw) || /\n\s*\n/.test(raw))) continue
        const parts = raw.replace(/\s+/g, ' ').split(/(?<=\.) (?=(?:You can view|You have not|However,))/)
        const translated = parts.map(sentence)
        if (translated[0] !== parts[0] && (end === i + 1 || translated.every((part, n) => part !== parts[n]))) {
          out.push(translated.join(' '))
          break
        }
      }
      if (end === i) { out.push(chunks[i]); end++ }
    }
    i = end
  }
  return out.join('\n')
}
