// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, it } from 'vitest'
import { loadDescript } from '../src/i18n/describe'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import data from '../src/i18n/data/zh-descript.json'
import mutations from '../src/i18n/data/zh-mutations.json'
import { setLang, tTitle } from '../src/i18n'
import { describeDisplay, godHeading, godLine, godProse, menuLabel, visibleItemName } from '../src/i18n/game-display'
import { settingGroups, rowHint, settingValue } from '../src/settings-rows'
import { defaultSettings } from '../src/settings'
import { shellText } from '../src/i18n/shell'
import { localizeMutationDetail, translateMutationName, translateMutationRow } from '../src/i18n/mutations'
import { gameMessageText, translateMessageHistory } from '../src/i18n/messages'
import { monsterQuotePane, monsterStatusPane, monsterTitle } from '../src/i18n/monster-detail'
import ACTION_TILES from '../data/action-tiles.json'
import { touchShot } from '../src/bindings'
import { controlText } from '../src/i18n/controls'

const han = /\p{Script=Han}/u
beforeAll(loadDescript)
afterEach(() => setLang('en'))

it.skipIf(!process.env.I18N_ENGINE_DIST)('audits ability descriptions from the installed stable and trunk engines', async () => {
  await setLang('zh')
  const root = process.env.I18N_ENGINE_DIST!
  const misses: string[] = []
  for (const channel of ['stable', 'trunk']) {
    const { files } = JSON.parse(readFileSync(join(root, channel, 'engine.json'), 'utf8')) as { files: [string][] }
    const artifact = (extension: string) => join(root, files.find(([file]) => file.endsWith(`/crawl.${extension}`))![0])
    const metadata = /filename:"\/dat\/descript\/ability\.txt",start:(\d+),end:(\d+)/.exec(readFileSync(artifact('js'), 'utf8'))
    expect(metadata).not.toBeNull()
    const source = readFileSync(artifact('data')).subarray(Number(metadata![1]), Number(metadata![2])).toString('utf8')
    const entries = source.split(/^%%%%[^\S\n]*$/m).flatMap(block => {
      const [key, ...lines] = block.replace(/^#.*$/gm, '').trim().split(/\r?\n/)
      const body = lines.join('\n').trim()
      return key.endsWith(' ability') && body ? [{ key, body }] : []
    })
    expect(entries.length).toBeGreaterThan(140)
    for (const { key, body } of entries) {
      if (body.includes('{{')) continue // Lua is rendered by the engine before sending the description.
      const shown = describeDisplay('describe-generic', key.slice(0, -8), body)
      if (!han.test(shown.body)) misses.push(`${channel}: ${key}`)
    }
    console.info(`${channel} engine: ${entries.length} ability entries`)
  }
  expect(misses).toEqual([])
})

it('localizes every bundled god name and prose section', async () => {
  await setLang('zh')
  const entries = Object.entries(data.gods)
  const misses: string[] = []
  for (const [key, body] of entries) {
    const section = / (powers|wrath|extra)$/.exec(key)?.[1] as 'powers' | 'wrath' | 'extra' | undefined
    const name = section ? key.slice(0, -section.length - 1) : key
    const displayName = name === 'Wu Jian' ? 'The Wu Jian Council' : name
    const shown = godProse(displayName, section ?? 'description', body)
    if (!han.test(godHeading(displayName))) misses.push(`${key}: name`)
    if (!han.test(shown)) misses.push(`${key}: prose`)
  }
  console.info(`Bundled god names and prose sections: ${entries.length - misses.length}/${entries.length}`)
  expect(misses).toEqual([])
})

it('preserves species-dependent item prose and live properties', async () => {
  await setLang('zh')
  const show = (title: string, body: string) => describeDisplay('describe-item', title, body).body
  for (const penetrating of ['', 'penetrating ']) {
    const javelin = `A lightweight ${penetrating}spear, designed for throwing. It will pass through the targets it hits, potentially hitting all targets in its path until it reaches maximum range.`
    expect(show('a javelin', javelin)).not.toContain('无法投掷')
    expect(show('a javelin', `${javelin}\nUnfortunately, it is too long and awkward for you to use.`)).toContain('无法投掷')
  }
  expect(show('a large rock', 'A very large and very heavy stone.')).not.toContain('只有大型')
  expect(show('a large rock', 'A very large and very heavy stone. Only large creatures are capable of throwing it.')).toContain('只有大型生物才能投掷它。')
  const crystal = "A sphere of flawless crystal, shaped by countless mantras. When one focuses upon it, the boundaries between 'self' and 'other' sometimes seem to blur."
  expect(show('the crystal ball of Wucad Mu', crystal)).not.toContain('灯神')
  expect(show('the crystal ball of Wucad Mu', `${crystal}\n\nIt is utterly useless to Djinn.`)).toContain('它对灯神毫无用处。')
  const skin = 'skin of some strange animal, native to cold and distant lands. It radiates the chill of its native habitat.'
  expect(show('the skin of Zhor', `The ${skin}`)).not.toContain('臭味')
  expect(show('the skin of Zhor', `The smelly ${skin}\nIt affects your evasion (+4).`)).toMatch(/臭味[\s\S]*闪避[^\n]*\+4/u)
})

it('localizes the settings catalogue labels and hints', async () => {
  await setLang('zh')
  const copy = new Set(settingGroups().flatMap(g => [g.group, g.hint, ...g.rows.flatMap(r => [r.label, r.section ?? '',
    ...r.values.flatMap(value => {
      const settings = { ...defaultSettings, [r.key]: value }
      return [rowHint(r, settings), settingValue(r, settings)]
    }),
  ])]))
  expect([...copy].filter(s => /[A-Za-z]{2}/.test(s) && !han.test(shellText(s)))).toEqual([])
})

it('localizes mobile install instructions and controls as shell UI', async () => {
  await setLang('zh')
  expect(shellText('Install as app')).toBe('安装为应用')
  expect(shellText('In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if offered, then tap Add.'))
    .toContain('添加到主屏幕')
  expect(shellText('In your browser’s menu, look for Install app, Install and create shortcut, or Add to Home screen.'))
    .toContain('安装并创建快捷方式')
  expect(shellText('Launch Polished Crawl from your home screen.')).toBe('请从主屏幕启动 Polished Crawl。')
  expect(shellText('Install')).toBe('安装')
  expect(shellText('Dismiss install prompt')).toBe('关闭安装提示')
  await setLang('en')
  expect(shellText('Install as app')).toBe('Install as app')
})

it.skipIf(!process.env.I18N_ARMOUR_SOURCE_DIR)('localizes pinned armour egos and weapon brands in item names and details', async () => {
  const source = readFileSync(join(process.env.I18N_ARMOUR_SOURCE_DIR!, 'item-name.cc'), 'utf8')
  const fullNames = source.split('const char* special_armour_type_name')[1].split('else')[0]
  const egos = [...new Set(Array.from(fullNames.matchAll(/case SPARM_\w+:\s*return "([^"]+)"/g), match => match[1]))]
    .filter(name => name !== 'obsolescence')
  expect(egos.length).toBeGreaterThan(40)
  await setLang('zh')
  const misses = egos.filter(ego => {
    const raw = `b - a +2 cloak of ${ego} (worn)`
    const detail = describeDisplay('describe-item', raw, '').title
    const row = menuLabel(`<lightgrey>${raw}</lightgrey>`, '', 'inventory')
    return /[A-Za-z]/.test(detail.slice(4)) || !detail.includes('+2') || !detail.includes('已穿戴') || row !== `<lightgrey>${detail}</lightgrey>`
  })
  console.info(`Armour ego names on both surfaces: ${egos.length - misses.length}/${egos.length}`)
  expect(misses).toEqual([])
  for (const ego of egos) {
    const body = describeDisplay('describe-item', 'a cloak', `'Of ${ego}': <yellow>Uncatalogued effect.</yellow>`).body
    expect(body, ego).toMatch(/^\p{Script=Han}+： <yellow>Uncatalogued effect\.<\/yellow>$/u)
  }
  for (const format of ['verbose', 'terse']) {
    const table = source.split(`weapon_brands_${format}[]`)[1].split('};')[0]
    const brands = [...new Set(Array.from(table.matchAll(/"([^"\r\n]*)"/g), match => match[1]))]
      .filter(brand => brand && !['obsolescence', 'obsolete', 'num_special', 'debug'].includes(brand))
    expect(brands.length).toBeGreaterThan(20)
    for (const brand of brands) {
      const raw = format === 'verbose' ? `a +2 dagger of ${brand}` : `a +2 dagger (${brand})`
      expect(describeDisplay('describe-item', raw, '').title, raw).not.toMatch(/[A-Za-z]/)
      const body = describeDisplay('describe-item', raw, `${brand}: Uncatalogued effect.`).body
      expect(body, brand).toMatch(/^\p{Script=Han}+： Uncatalogued effect\.$/u)
    }
    console.info(`Weapon brands (${format}): ${brands.length}/${brands.length}`)
  }
})

it.skipIf(!process.env.I18N_MONSTER_SOURCE_DIR)('covers the pinned monster titles, descriptions, statuses and species quotes', async () => {
  await setLang('zh')
  const read = (path: string): [string, string][] => readFileSync(join(process.env.I18N_MONSTER_SOURCE_DIR!, path), 'utf8')
    .split(/^%%%%\s*$/m).map(block => block.split(/\r?\n/).filter(line => !line.startsWith('#')).join('\n').trim())
    .filter(Boolean).map(block => [block.split('\n')[0], block.slice(block.indexOf('\n') + 1).trim()])
  const titles = read('database/montitle.txt')
  const variants = new Map(titles)
  const monsters = read('descript/monsters.txt')
  const monsterEntries = new Map(monsters)
  const resolve = (key: string, entries: Map<string, string>, seen = new Set<string>()): string => {
    if (seen.has(key)) throw new Error(`Circular description reference: ${key}`)
    seen.add(key)
    const value = entries.get(key) ?? ''
    const alias = /^<([^>]+)>$/.exec(value)
    return alias ? resolve(alias[1], entries, seen) : value
  }
  const statuses = read('descript/monstatus.txt')
  const quotes = read('descript/quotes.txt').filter(([key]) => key.startsWith('__') ||
    monsters.some(([name]) => key === name) || ['lost soul', 'raven', 'vampire mosquito'].includes(key))
  const runtime = '<lightgrey>Max HP: ~60     </lightgrey>'
  expect(titles.length).toBeGreaterThan(75)
  expect(monsters.length).toBeGreaterThan(700)
  expect(statuses.length).toBeGreaterThan(130)
  expect(quotes.length).toBeGreaterThan(100)
  const unresolved = {
    titles: titles.filter(([, title]) => /[A-Za-z]/.test(monsterTitle(title))).map(([key]) => key),
    encounters: titles.filter(([, title]) => gameMessageText(`You encounter ${title}.`, 0) !== `你遭遇了${monsterTitle(title)}。`).map(([key]) => key),
    monsters: monsters.filter(([key]) => {
      const body = resolve(key, monsterEntries)
      if (body.includes('{{')) return false // the server renders these scripts, not the client
      const shown = describeDisplay('describe-monster', variants.get(`${key} title`) ?? key, `${body}\n\n${runtime}`).body
      return !han.test(shown.replace(/<[^>]+>/g, '').split('最大生命')[0]) || !shown.includes('~60')
    }).map(([key]) => key),
    statuses: statuses.filter(([key, body]) => {
      const heading = key.replace(/ monstatus$/, '')
      const output = monsterStatusPane(`<white>${heading}:<lightgrey>\n   ${body}`)
      return !han.test(output.split('\n')[0]) || !han.test(output.split('\n').slice(1).join('\n'))
    }).map(([key]) => key),
    quotes: quotes.filter(([, body]) => !/^<[^>]+>$/.test(body) && !han.test(monsterQuotePane(body))).map(([key]) => key),
  }
  console.info('Pinned monster catalogue counts:', { titles: titles.length, monsters: monsters.length, statuses: statuses.length, quotes: quotes.length })
  expect(unresolved).toEqual({ titles: [], encounters: [], monsters: [], statuses: [], quotes: [] })
})

it('localizes the bundled action names on the readied touch button', async () => {
  await setLang('zh')
  const missing: string[] = []
  for (const [verb, catalogue] of [['Cast', ACTION_TILES.spells], ['Abil', ACTION_TILES.abilities]] as const) {
    for (const name of Object.keys(catalogue)) {
      if (/^You .*\.$/.test(name)) continue // Art aliases for combat messages, not ability names.
      if (!han.test(touchShot(`${verb}: ${name}`, undefined).label)) missing.push(`${verb}: ${name}`)
    }
  }
  expect(missing).toEqual([])
  expect(controlText('Cast: Magic Dart')).toBe('施法：魔法飞弹')
  expect(controlText('Abil: Bat Form')).toBe('能力：蝙蝠形态')
  expect(controlText('Fire at goblin')).toBe('射击：地精')
})

const monsterLogDirs = [process.env.I18N_STABLE_LOG_DAT, process.env.I18N_TRUNK_LOG_DAT].filter((dir): dir is string => !!dir)

it.skipIf(!monsterLogDirs.length)('covers fixed monster dialogue and actor effects in pinned databases', async () => {
  await setLang('zh')
  const lines = new Set<string>()
  const dynamic = /[@<>\[\]{}%]/
  for (const dir of monsterLogDirs) {
    for (const file of ['monspeak.txt', 'monspell.txt', 'shout.txt']) {
      for (const raw of readFileSync(join(dir, 'database', file), 'utf8').split(/\r?\n/)) {
        const line = raw.trim().replace(/^(?:VISUAL:|SOUND:|TALK:)\s*/, '')
        const speech = /^@(?:The_monster|Subjective)@ (.*?)"([^"]+)"$/.exec(line)
        if (speech && !dynamic.test(speech[2])) {
          const introduction = speech[1].trim()
            .replace(/@(?:at_foe|at@ @foe)@/g, 'at you')
            .replace(/@to_foe@/g, 'to you')
            .replace(/@foe,@/g, 'you,')
            .replace(/@foe@/g, 'you')
            .replace(/@possessive@/g, 'his')
            .replace(/@reflexive@/g, 'himself')
          // Randomised introductions still count toward fixed quote coverage.
          const spoken = !introduction || dynamic.test(introduction) ? 'says,' : introduction
          lines.add(`Sigmund ${spoken} "${speech[2]}"`)
        } else if (line.startsWith('@The_monster@ ') && /[.!?]$/.test(line) && !dynamic.test(line.slice(14)) && !line.includes('"')) {
          lines.add('Sigmund ' + line.slice(14))
        } else if (line.startsWith('You hear ') && !dynamic.test(line)) {
          lines.add(line)
        }
      }
    }
  }
  expect(lines.size).toBeGreaterThan(1000)
  const misses = [...lines].filter(line => {
    const styled = `<lightgrey>${line}</lightgrey>`
    const translated = gameMessageText(styled, 0)
    return !han.test(translated) || !translated.startsWith('<lightgrey>') || !translated.endsWith('</lightgrey>')
      || translateMessageHistory(` ${styled}`) !== ` ${translated}`
  })
  console.info(`Pinned fixed monster logs: ${lines.size - misses.length}/${lines.size} translated`)
  expect(misses).toEqual([])
})

it.skipIf(!process.env.I18N_MONSTER_SOURCE_DIR)('localizes each paragraph of the pinned religion descriptions', async () => {
  await setLang('zh')
  const source = readFileSync(join(process.env.I18N_MONSTER_SOURCE_DIR!, 'descript/gods.txt'), 'utf8')
  const entries = source.split(/^%%%%[^\S\n]*$/m).slice(1).flatMap(block => {
    const [key, ...lines] = block.split(/\r?\n/).filter(line => !line.startsWith('#')).join('\n').trim().split('\n')
    const body = lines.join('\n').trim()
    if (!key || !body) return []
    const section = / (powers|wrath|extra)$/.exec(key)?.[1] as 'powers' | 'wrath' | 'extra' | undefined
    const god = section ? key.slice(0, -section.length - 1) : key
    return [{ key, god: god === 'Wu Jian' ? 'The Wu Jian Council' : god, section, body }]
  })
  expect(entries.length).toBeGreaterThan(70)
  console.info(`Pinned god text sections: ${entries.length}`)
  const misses = entries.flatMap(({ key, god, section, body }) =>
    godProse(god, section ?? 'description', body).split(/\n\s*\n/)
      .filter(paragraph => paragraph.trim() && !han.test(paragraph)).map(paragraph => `${key}: ${paragraph}`))
  expect(misses).toEqual([])
})

it.skipIf(!process.env.I18N_SPELL_SOURCE_DIR)('localizes the pinned religion power table as displayed by the engine', async () => {
  await setLang('zh')
  const source = readFileSync(join(process.env.I18N_SPELL_SOURCE_DIR!, 'religion.cc'), 'utf8')
    .split('static vector<vector<god_power>> god_powers =')[1].split('static bool god_powers_init')[0]
  const lines = new Set<string>()
  for (const [, row] of source.matchAll(/\{\s*-?\d+,\s*(?:ABIL_\w+,\s*)?((?:"(?:[^"\\]|\\.)*"\s*,?\s*)+)\}/g)) {
    const strings = [...row.matchAll(/"(?:[^"\\]|\\.)*"/g)].map(([literal]) => JSON.parse(literal) as string)
    const general = strings[2] || strings[0]
    if (!general) continue
    for (const text of strings.filter(value => /^[A-Z]/.test(value))) {
      for (const line of text.split('\n')) if (line.trim()) lines.add(line.trim())
    }
    for (const line of (/^[A-Z]/.test(general) ? general : `You can ${general}.`).split('\n')) if (line.trim()) lines.add(line.trim())
  }
  expect(lines.size).toBeGreaterThan(120)
  const misses = [...lines].filter(line => !han.test(godLine(line)))
  console.info(`Granted power table: ${lines.size - misses.length}/${lines.size}`)
  expect(misses).toEqual([])
})

it.skipIf(!process.env.I18N_SPELL_SOURCE_DIR)('covers literal casting and spell-effect blockers in the pinned engine', async () => {
  await setLang('zh')
  const source = readFileSync(join(process.env.I18N_SPELL_SOURCE_DIR!, 'spl-util.cc'), 'utf8')
  const start = source.indexOf('string casting_uselessness_reason(')
  const detail = source.indexOf('string spell_uselessness_reason(', start + 1)
  const end = source.indexOf('\n}', detail)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(detail).toBeGreaterThan(start)
  expect(end).toBeGreaterThan(detail)
  const reasons = new Set([...source.slice(start, end).matchAll(/return\s+((?:"[^"\r\n]*"\s*)+);/g)]
    .map(([, literal]) => literal.trim().slice(1, -1).replace(/"\s*"/g, '')).filter(Boolean))
  expect(reasons.size).toBeGreaterThan(50)
  const misses = [...reasons].filter(reason => {
    const message = gameMessageText(`<red>${reason}</red>`, 0)
    const detail = describeDisplay('describe-spell', 'Blink', `Move a short distance.\nLevel: 2        School: Translocation\n\nThis spell would have no effect right now because ${reason}`).body
    return !/^<red>\p{Script=Han}.*<\/red>$/u.test(message) || !detail.includes('施放它不会产生效果。') || detail.includes(reason)
  })
  console.info(`Casting restriction literals: ${reasons.size - misses.length}/${reasons.size}`)
  expect(misses).toEqual([])
})

it.skipIf(!process.env.I18N_MUTATION_HEADER)('reports mutation names, traits and messages from a pinned engine', async () => {
  await setLang('zh')
  const source = readFileSync(process.env.I18N_MUTATION_HEADER!, 'utf8').replace(/\r\n/g, '\n')
  const table = source.split('static const mutation_def mut_data[] =')[1]?.split(/^};/m)[0] ?? ''
  const blocks = table.split(/^\{ (?=MUT_)/m).slice(1)
  expect(blocks.length).toBeGreaterThan(0)
  expect(blocks.length).toBe([...table.matchAll(/^\{ MUT_/gm)].length)
  const names = new Set<string>()
  const fields = { have: new Set<string>(), gain: new Set<string>(), lose: new Set<string>(), will_gain: new Set<string>() }
  const keys = ['have', 'gain', 'lose', 'will_gain'] as const
  const array = /\{\s*((?:"(?:[^"\\]|\\.)*"\s*,?\s*)+)\s*\}/g
  for (const block of blocks) {
    const entry = /^MUT_\w+,[^"\n]*\s*("(?:[^"\\]|\\.)*"),/.exec(block)
    if (!entry) throw new Error(`Could not read mutation ${block.split(',')[0]}`)
    const name = JSON.parse(entry[1]) as string
    if (name) names.add(name)
    const arrays = [...block.slice(entry[0].length).replace(/^\s*\/\/[^\n]*/gm, '').matchAll(array)]
    if (arrays.length < 3 || arrays.length > 4) throw new Error(`Could not read mutation rows for ${block.split(',')[0]}`)
    for (const [i, [, rows]] of arrays.entries()) {
      for (const [literal] of rows.replace(/"\s*\n\s*"/g, '').matchAll(/"(?:[^"\\]|\\.)*"/g)) {
        const text = (JSON.parse(literal) as string).trim()
        if (text) fields[keys[i]].add(text)
      }
    }
  }
  const missingNames = [...names].filter(name => !han.test(translateMutationName(name)))
  const misses = Object.fromEntries(keys.map(key => [key, [...fields[key]].filter(text => !han.test(
    key === 'gain' || key === 'lose' ? gameMessageText(text, 0) : translateMutationRow(text),
  ))]))
  console.info('Pinned mutation table', { names: names.size, missingNames, fields: keys.map(key => ({
    field: key, total: fields[key].size, misses: misses[key].length,
  })) })
  if (process.env.I18N_MUTATION_MISSES_OUT) writeFileSync(process.env.I18N_MUTATION_MISSES_OUT, JSON.stringify(misses, null, 2))
  expect({ missingNames, misses }).toEqual({ missingNames: [], misses: { have: [], gain: [], lose: [], will_gain: [] } })
})

it.skipIf(process.env.I18N_AUDIT !== '1')('reports both name and prose hits for the bundled content catalogues', async () => {
  await setLang('zh')
  const body = 'Untranslated source paragraph.'
  for (const kind of ['gods', 'items', 'unrand', 'spells'] as const) {
    const rows = Object.keys(data[kind]).map(key => {
      const section = / (powers|wrath|extra)$/.exec(key)?.[1] as 'powers' | 'wrath' | 'extra' | undefined
      const name = kind === 'gods' && section ? key.slice(0, -section.length - 1) : key.replace(/ spell$/, '')
      const item = kind === 'items' || kind === 'unrand'
      const god = section ? name : name === 'Wu Jian' ? 'The Wu Jian Council' : name
      return { key, nameHit: han.test(item ? visibleItemName(name) : kind === 'gods' ? godHeading(god) : tTitle(name)), proseHit: han.test(kind === 'gods'
        ? godProse(god, section ?? 'description', body)
        : describeDisplay(item ? 'describe-item' : 'describe-spell', name, body).body) }
    })
    const missed = (key: 'nameHit' | 'proseHit') => rows.filter(row => !row[key]).map(row => row.key)
    console.info(kind, { rows: rows.length, nameHits: rows.length - missed('nameHit').length, proseHits: rows.length - missed('proseHit').length,
      nameMisses: missed('nameHit').slice(0, 25), proseMisses: missed('proseHit').slice(0, 25) })
    expect(rows.some(row => row.nameHit && row.proseHit)).toBe(true)
  }
  const captures: Record<string, string> = { 'protean grace': '+2 EV and Slay +1 from this mutation.', trickster: '1.5', mnemnophage: '2', 'mark of carnage': 'acid or metal splinters', 'mark of annihilation': 'fire or lava' }
  const mutationNames = Object.values(mutations.names)
  const mutationProse = Object.entries(mutations.descriptions)
  const missingNames = mutationNames.filter(name => !han.test(translateMutationName(name)))
  const missingProse = mutationProse.flatMap(([key, [en]]) => {
    const body = en.replace('%value%', captures[key] ?? '%value%').replace('%key%', 'a')
    return han.test(localizeMutationDetail(`${key} (level 1/3)`, body)?.body ?? '') ? [] : [key]
  })
  console.info('mutations', { names: mutationNames.length, prose: mutationProse.length, missingNames, missingProse })
})

it.skipIf(!process.env.I18N_SOURCE_DIR)('checks names and prose against a pinned engine description catalogue', async () => {
  await setLang('zh')
  const misses: string[] = []
  const renderedFallbacks: string[] = []
  for (const kind of ['gods', 'items', 'unrand', 'spells'] as const) {
    const source = readFileSync(join(process.env.I18N_SOURCE_DIR!, `${kind}.txt`), 'utf8').replace(/^\uFEFF/, '')
    const entries = source.split(/^%%%%[^\S\n]*$/m).slice(1).flatMap(block => {
      // Historical descriptions are kept in the upstream text files even for
      // removed objects. Report live catalogue entries separately from them.
      if (/^\s*# TAG_MAJOR_VERSION == 34/.test(block)) return []
      const [key, ...lines] = block.trim().split(/\r?\n/).filter(line => !line.startsWith('#'))
      return key ? [{ key, body: lines.join('\n').trim() }] : []
    })
    let hits = 0
    let multi = 0
    for (const { key, body: rawBody } of entries) {
      // Compile-time references are resolved by Crawl before sending a page.
      // Give the adapter a visible paragraph in that case, not a pseudo-tag.
      const scripted = rawBody.includes('{{')
      const body = scripted || /^<[^<>]+>$/.test(rawBody) ? 'English description resolved by the engine.' : rawBody
      const section = kind === 'gods' ? / (powers|wrath|extra)$/.exec(key)?.[1] as 'powers' | 'wrath' | 'extra' | undefined : undefined
      const name = section ? key.slice(0, -section.length - 1) : key.replace(/ spell$/, '')
      const item = kind === 'items' || kind === 'unrand'
      const godName = name === 'Wu Jian' ? 'The Wu Jian Council' : name === 'the Shining One' ? 'The Shining One' : `${name} the Sample Epithet`
      const title = kind === 'gods' ? godHeading(godName) : item ? visibleItemName(name) : tTitle(name)
      const prose = kind === 'gods' ? godProse(godName, section ?? 'description', body) : describeDisplay(item ? 'describe-item' : 'describe-spell', name, body).body
      if (han.test(title) && han.test(prose)) hits++
      else if (item && scripted && han.test(title) && prose === body) renderedFallbacks.push(`${kind}: ${key}`)
      else misses.push(`${kind}: ${key} (${!han.test(title) ? 'name' : 'prose'})`)
      expect(prose, key).not.toContain('{{')
      if (kind === 'spells') {
        const paragraphs = body.split(/\n[ \t]*\n/)
        if (paragraphs.length > 1) {
          multi++
          const shown = describeDisplay('describe-spell', name, `${body}\nLevel: 3        School: Fire        Fail: 22%`).body
          for (const paragraph of paragraphs) expect(shown, key).not.toContain(paragraph)
          expect(shown, key).toContain('失败率：22%')
        }
      }
    }
    console.info(`${kind}: ${hits}/${entries.length} name and prose hits`)
    if (kind === 'spells') console.info(`Spell pages checked for duplicate multi-paragraph prose: ${multi}`)
  }
  console.info('Scripted item prose left to the engine (not counted as translated):', renderedFallbacks)
  expect(misses).toEqual([])
})
