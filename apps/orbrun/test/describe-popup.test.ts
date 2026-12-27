// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest'
import { loadDescript } from '../src/i18n/describe'
import { initialState, reduce, MouseMode, type ClientMessage, type GameState } from '@orbrun/webtiles'
import { Overlays, monsterTiles } from '../src/overlays'
import { setLang } from '../src/i18n'
import { translateBody } from '../src/i18n/body'
import { describeDisplay } from '../src/i18n/game-display'
import { monsterDetailLine, monsterQuotePane, monsterStatusPane } from '../src/i18n/monster-detail'
import monsterDescribes from './fixtures/monster-describes.json'

/**
 * What a describe popup draws, against the official ui-layouts.js: the spell
 * list lands where the server's SPELLSET_PLACEHOLDER stands (inside the
 * scrolling body), each spell wears its icon and the server's own colours, the
 * monster panes sit behind the `[!]:` label, and a spell's `Level:` line holds
 * its columns together.
 */

function setup(gamedata: unknown = null) {
  const sent: ClientMessage[] = []
  const host = document.createElement('div')
  document.body.append(host)
  const ov = new Overlays(host, {
    send: (m) => sent.push(m),
    gamedata: () => gamedata as never,
    watching: () => false,
    onClientOverlayChange: () => {},
    onSystemAction: () => {},
    settingsPanel: () => ({ el: document.createElement('div'), rows: [] }),
  })
  const st = initialState()
  st.phase = 'playing' as GameState['phase']
  st.inputMode = MouseMode.COMMAND
  return { ov, st, sent, host }
}

/**
 * Enough of a Gamedata for the header and icon canvases: a GUI texture index,
 * the range boundaries a monster's tile id is read against, and tiles that
 * resolve but carry no atlas image to draw from.
 */
const gd = {
  enums: { texture: { GUI: 5 } },
  ranges: { mainMax: 1000, mcacheStart: 2000, playerMax: 3000 },
  // player-range parts stand 40 tall, so a doll hangs 8 px below the top of its cell
  tile: (t: number) => ({ atlas: 'main', sx: 0, sy: 0, w: 32, h: t >= 1000 ? 40 : 32, ox: 0, oy: 0 }),
  atlas: () => undefined,
}

beforeEach(() => {
  document.body.innerHTML = ''
})
beforeAll(loadDescript)
afterEach(() => setLang('en'))

describe('describe popup', () => {
  it('localizes every section of a wide terrain popup and keeps its command keys', async () => {
    await setLang('zh')
    const { ov, st, host, sent } = setup(gd)
    const feats = [
      { title: 'A staircase back to the Dungeon.', body: 'A staircase leading back up to the familiarity of the dungeon.\n\nWhile standing here, you can traverse the staircase with the <w><<</w> key. You can\nview the location it leads to by examining it with <w>X</w> and pressing <w>[</w>.' },
      { title: 'A shimmering blue altar of Sif Muna.', body: 'An altar to Sif Muna the Loreminder, covered in intricate patterns and writings in long forgotten scripts. Atop a deep blue pedestal hovers a shimmering condensation of pure magic.\n\nPray here with <w>></w> to learn more.' },
      { title: 'A rock wall.', body: 'A wall consisting of simple rock.\n\nIt can be dug through.', quote: '“I know not whether Laws be right,\n Or whether Laws be wrong;\n All that we know who lie in gaol\n Is that the wall is strong;\n And that each day is like a year,\n A year whose days are long.”\n -Oscar Wilde, “The Ballad of Reading Gaol”. 1898.' },
      { title: 'The floor.', body: 'The floor.' },
      { title: '', body: 'A custom vault marker with no translation.' },
    ]
    reduce(st, { msg: 'ui-push', type: 'describe-feature-wide', feats, actions: '([)view destination.' })
    ov.update(st)
    const headers = Array.from(host.querySelectorAll('.header'), el => el.textContent)
    expect(headers).toEqual(['回到地牢的楼梯。', '西芙·穆娜的祭坛。', '岩墙。', '地板。', ''])
    const bodies = Array.from(host.querySelectorAll('.body'))
    expect(bodies[0].textContent).toContain('查看其目的地')
    expect(Array.from(bodies[0].querySelectorAll('.fg15'), el => el.textContent)).toEqual(['<', 'X', '['])
    expect(bodies[1].textContent).toContain('纯净的魔法')
    expect(bodies[1].textContent).toContain('祈祷以了解更多')
    expect(bodies[2].textContent).toContain('可以将它挖通')
    expect(bodies[2].textContent).toContain('奥斯卡·王尔德')
    expect(bodies.slice(0, 3).map(el => el.textContent).join('')).not.toMatch(/[A-Za-z]{2,}/)
    expect(bodies[3].textContent).toBe(feats[4].body)
    const action = host.querySelector<HTMLElement>('[data-hotkey="["]')!
    expect(action.textContent).toBe('查看目的地 ([)')
    action.click()
    expect(sent).toContainEqual({ msg: 'input', text: '[' })
  })

  it('does not replace an untranslated monster quote with its description', async () => {
    await setLang('zh')
    const { ov, st, host } = setup(gd)
    const quote = 'An untranslated quote unique to this monster.'
    reduce(st, { msg: 'ui-push', type: 'describe-monster', ...monsterDescribes[0].fields, quote })
    ov.update(st)
    reduce(st, { msg: 'ui-state', pane: 2 })
    ov.update(st)
    expect(host.querySelector('.popup .body')?.textContent).toBe(quote)
  })

  it.each([
    ['It possesses the following magical abilities, which are affected by antimagic (but not silence):', '魔法能力（受反魔法影响，但不受沉默影响）'],
    ['It possesses the following divine abilities, which are affected by silence:', '神圣能力（受沉默影响）'],
    ['They possess the following natural abilities, which are affected by silence:', '天生能力（受沉默影响）'],
    ['It possesses the following wand spells:', '魔杖法术'],
    ['It possesses the following natural abilities:', '天生能力'],
  ])('localizes monster ability heading %s', async (raw, expected) => {
    await setLang('zh')
    expect(monsterDetailLine(raw)).toContain(expected)
    await setLang('en')
    expect(describeDisplay('describe-monster', 'clockroach', raw).body).toBe(raw)
  })
  it.each(monsterDescribes)('localizes $id from the $channel engine', async ({ fields }) => {
    await setLang('zh')
    const { ov, st, host } = setup(gd)
    reduce(st, { msg: 'ui-push', type: 'describe-monster', ...fields })
    ov.update(st)
    const title = host.querySelector('.popup .header')?.textContent ?? ''
    const body = host.querySelector('.popup .body')!
    expect(title).toMatch(/^(爱慕虚荣的玛吉|半人马神射手内索斯)$/)
    expect(body.textContent).toMatch(/你用.*命中目标的概率约为 (97|98)%/)
    expect(body.textContent).toContain('攻击')
    expect(body.textContent).toContain('最大伤害')
    if (fields.body.includes('+1 partisan')) expect(body.textContent).toMatch(/\+1 .*24 \+ 12/)
    if (fields.body.includes('rNeg: ...')) expect(body.querySelector('.fg8')?.textContent).toContain('...')
    expect(body.textContent).toContain('按上方对应按键查看法术详情')
    expect(body.textContent?.replace(/AdB|x%|（y）/g, '')).not.toMatch(/[a-z]{2,}/i)
    expect(body.querySelector('.spellset > div')?.textContent).toContain('已掌握以下法术')
    if (fields.title.startsWith('Maggie')) {
      expect(body.querySelector('.spellset .effect .fg4')?.textContent).toBe('(3d13)')
      expect(body.querySelector('.spellset .range .fg12')?.textContent).toBe('6')
    }
    expect(ov.popupActions().some(action => action.key === 'a')).toBe(true)
    reduce(st, { msg: 'ui-state', pane: 1 })
    ov.update(st)
    expect(host.querySelector('.popup .body')?.textContent).not.toMatch(/[a-z]{2,}/i)
    expect(host.querySelector('.popup .body .fg1')?.textContent).toContain('近战攻击')
    await setLang('en')
    expect(describeDisplay('describe-monster', fields.title, fields.body)).toEqual({ title: fields.title, body: fields.body })
    expect(monsterStatusPane(fields.status)).toBe(fields.status)
  })

  it('translates consecutive monster quotes without dropping the second one', async () => {
    await setLang('zh')
    const text = '“The Hatter opened his eyes very wide on hearing this; but all he said was ‘Why\nis a raven like a writing-desk?’”\n    -Lewis Carroll, Alice’s Adventures in Wonderland'
    const preceding = 'Never translate this custom text.'
    expect(monsterQuotePane(`${preceding}\n${text}`)).toBe(`${preceding}\n“帽匠听了，把眼睛瞪得大大的，却只说了一句：‘乌鸦为什么像写字台？’”\n——刘易斯·卡罗尔，《爱丽丝梦游仙境》`)
    await setLang('en')
    expect(monsterQuotePane(text)).toBe(text)
  })

  it('localizes shield stats, current training estimates and staff damage details', async () => {
    await setLang('zh')
    const lines = [
      'Base shield rating: 8     Encumbrance rating: 10     Max blocks/turn: 3',
      'At current training (40%) you reach 12.0 in about 2.1 XLs.',
      'You cannot currently reach 12.0.',
      'Wearing heavy armour or a shield would reduce your attack speed with this weapon.',
      'At your current Evocations and Earth Magic skills, it has a 24% chance to deal up to 11 additional earth damage that is resisted by flying.',
    ]
    const display = translateBody(lines.join('\n')).split('\n')
    expect(display[0]).toBe('基础格挡值：8  负重等级：10  每回合最多格挡：3')
    expect(display[1]).toContain('按当前训练（40%）')
    expect(display[1]).toContain('2.1 个等级后可达到 12.0')
    expect(display[2]).toBe('目前无法达到技能等级 12.0。')
    expect(display[3]).toContain('穿戴重甲或佩戴盾牌')
    expect(display[4]).toContain('24% 的概率造成最多 11 点额外大地伤害（飞行可抵抗）')
    expect(display.join('\n')).not.toMatch(/[A-Za-z]/)
    await setLang('en')
    expect(translateBody(lines.join('\n'))).toBe(lines.join('\n'))
  })

  it('localizes the staff comparison without changing its numbers or search tokens', async () => {
    const title = 'b - a staff of fire'
    const tokens = '{inventory} {Staves} {one-handed} {weapon} {rF+} {magical staff} {resist fire} {fire resistance}'
    const prose = 'This staff enhances the power of its wielder’s fire magic, and helps resist the effects of fire. Skilled users can bathe their foes in flame.'
    const body = [
      prose,
      '',
      '<white>If you switch to wielding this staff:</white>',
      'Your attack delay would increase by 0.2 (1.0 -> 1.2).',
      '',
      `Stash search prefixes: ${tokens}`,
    ].join('\n')
    await setLang('zh')
    const { ov, st, host } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-item', title, body })
    ov.update(st)
    const detail = host.querySelector('.popup .body')!
    expect(detail.querySelector('.fg15')?.textContent).toBe('如果你改用这根法杖：')
    expect(detail.textContent).toContain('你的攻击延迟会增加 0.2（1.0 → 1.2）。')
    expect(detail.textContent).toContain(tokens)
    expect(detail.textContent?.replace(tokens, '')).not.toMatch(/[A-Za-z]/)

    await setLang('en')
    expect(describeDisplay('describe-item', title, body)).toEqual({ title, body })
  })

  it.each([
    ['12 (Base [8 + 3 (Thrw)] x 105% (Str) x 107% (Fight) - 1 (Slay)) + Silver.', '12（基础 [8 + 3 （投掷）] × 105%（力量）× 107%（战斗） - 1 （杀戮）） + 银质。'],
    ['19 (Base [11 + 5 (Hvy)] x 112% (Str) x 107% (Skill) + 2 (Ench + Slay)).', '19（基础 [11 + 5 （沉重）] × 112%（力量）× 107%（技能） + 2 （附魔 + 杀戮））。'],
    ['13 (Base 10 x 110% (Dex) x 100% (Skill)) x 125% (Archery).', '13（基础 10 × 110%（敏捷）× 100%（技能）） × 125%（箭术）。'],
  ])('translates all terms of the computed damage formula %s', async (formula, expected) => {
    await setLang('zh')
    expect(translateBody(`Damage rating: ${formula}`)).toBe(`伤害评级：${expected}`)
  })

  it('translates the live dagger detail but preserves search tokens and the highlighted shortcut', async () => {
    await setLang('zh')
    const { ov, st, host } = setup()
    const search = '{inventory} {ego} {branded} {Short Blades} {one-handed} {flame} {melee weapon}'
    const body = [
      'A short, sharp, double-edged fighting knife.', '',
      "This weapon's minimum attack delay (0.5) is reached at skill level 10.",
      '    Your skill: 0.0; use <white>(s)</white> to set 10.0 as a target for Short Blades.',
      '    At 100% training you would reach 10.0 in about 5.3 XLs.',
      'Damage rating: 6 (Base 4 x 112% (Dex) x 100% (Skill) + 2 (Ench)).', '',
      `Stash search prefixes: ${search}`,
      'Menu/colouring prefixes: identified enchanted ego melee equipped weapon',
    ].join('\n')
    reduce(st, { msg: 'ui-push', type: 'describe-item', title: 'f - a +2 dagger of flaming (weapon)', body })
    ov.update(st)
    const details = host.querySelector('.popup .body')!
    expect(details.textContent).toContain('技能等级达到 10 时，这件武器的攻击延迟可降至最低（0.5）。')
    expect(details.textContent).toContain('按 (s) 将短刃的训练目标设为 10.0')
    expect(details.textContent).toContain('按 100% 训练度，大约 5.3 个等级后可达到 10.0。')
    expect([...details.querySelectorAll('.fg15')].map(span => span.textContent)).toContain('(s)')
    expect(details.textContent).toContain('伤害评级：6（基础 4 × 112%（敏捷）× 100%（技能） + 2 （附魔））')
    expect(details.textContent).toContain(search)
    expect(details.textContent).toContain('已鉴定 已附魔 带特殊属性 近战 已装备 武器')
    await setLang('en')
    const en = setup()
    reduce(en.st, { msg: 'ui-push', type: 'describe-item', title: 'f - a +2 dagger of flaming (weapon)', body })
    en.ov.update(en.st)
    expect(en.host.querySelector('.popup .body')?.textContent).toContain('Your skill: 0.0; use (s) to set 10.0 as a target for Short Blades.')
    expect(en.host.querySelector('.popup .body')?.textContent).toContain('+ 2 (Ench)')
  })
  it('translates signed artefact property rows while keeping their colours and search terms', async () => {
    await setLang('zh')
    const { ov, st, host } = setup()
    const search = '{inventory} {artefact} {artifact} {body armour} {body armor}'
    const body = [
      'It is an ancient artefact.',
      'EV+5:     <yellow>It affects your evasion (+5).</yellow>',
      'Str-2:    <red>It affects your strength (-2).</red>',
      '', `Stash search prefixes: ${search}`,
      'Menu/colouring prefixes: identified unrand artefact armour',
    ].join('\n')
    reduce(st, { msg: 'ui-push', type: 'describe-item', title: 'a - a +2 robe', body })
    ov.update(st)
    const detail = host.querySelector('.popup .body')!
    expect(detail.querySelector('.fg14')?.textContent, detail.innerHTML).toBe('闪避修正（+5）。')
    expect(detail.querySelector('.fg4')?.textContent).toBe('力量修正（-2）。')
    expect(detail.textContent).toContain(search)
    expect(detail.textContent).not.toMatch(/It affects your|Menu\/colouring prefixes/)
  })

  it('renders a Chinese god overview, powers and wrath without changing the pane key', async () => {
    await setLang('zh')
    const { ov, st, host, sent } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-god', name: 'Okawaru', colour: 14,
      description: 'English overview',
      powers: 'Followers of Okawaru will gain the ability to temporarily increase their skills in combat, and, much later, to deal much faster blows. Okawaru will eventually gift followers with ammunition, weapons and armour. The most favoured of Okawaru may challenge their foes to honourable single combat.',
      wrath: "Okawaru's most vicious warriors are sent against rebellious servants. Novices find themselves swarmed by packs of ogres and gnolls, while champions are surrounded by titans and elvish blademasters.\n\nOkawaru's wrath lasts for a relatively long duration.",
      title: 'Okawaru', favour: 'Okawaru is pleased with you.', powers_list: 'a\nb\nc\n<darkgrey>Heroism. (1 Piety)\n',
      is_altar: true, service_fee: ' (100 gold; you have 175)' })
    ov.update(st)
    expect(host.querySelector('.header span')?.textContent).toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('.desc')?.textContent).toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('.god-favour')?.textContent).toContain('对你感到满意')
    expect([...host.querySelectorAll('.god-favour td:first-child')].map(el => el.textContent)).toEqual(['称号', '眷顾'])
    expect(host.querySelector('.footer')?.textContent).toContain('J/Enter: 加入信仰（费用 100 金币，现有 175 金币）')
    expect(host.querySelector('.god-powers .fg8')?.textContent).toContain('1 虔诚')
    expect(host.querySelector('.god-powers')?.textContent).toContain('赐予的神力')
    expect(host.querySelector('.pane-switch')?.textContent).toBe('概览 | 神力 | 神怒')
    host.querySelector<HTMLElement>('.pane-switch > span')?.click()
    expect(sent).toContainEqual(expect.objectContaining({ text: '!' }))
    for (const pane of [1, 2]) {
      reduce(st, { msg: 'ui-state', pane })
      ov.update(st)
      expect(host.querySelector('.popup .body')?.textContent).toMatch(/\p{Script=Han}/u)
    }
  })

  it('translates all short ego property sentences in an artefact detail', async () => {
    await setLang('zh')
    const body = [
      'It is an ancient artefact.',
      'rElec:     It insulates you from electricity.',
      'rF+:       It protects you from fire.',
      'Slay-2:    It affects your accuracy & damage with ranged weapons and melee (-2).',
      'Stlth+:    It makes you more stealthy.',
      'Stlth-:    It makes you less stealthy.',
    ].join('\n')
    const translated = translateBody(body)
    expect(translated).toContain('它能使你免受电击。')
    expect(translated).toContain('它保护你免受火焰侵袭。')
    expect(translated).toContain('它会影响你使用远程武器和近战攻击时的命中与伤害（-2）。')
    expect(translated).toContain('它使你更善于潜行。')
    expect(translated).toContain('它使你更不善于潜行。')
    expect(translated).not.toContain('It insulates')
    expect(translated).not.toContain('It makes you')
  })

  it('localizes the staff of Five Virtues effects and named weapon category in the item popup', async () => {
    await setLang('zh')
    const { ov, st, host } = setup()
    const search = '{inventory} {artefact} {artifact} {Staves} {two-handed} {rebuke} {melee weapon}'
    const body = [
      'VirtueSH:  It provides +5 SH for each of five conditions: You have at least 20 intelligence;',
      '           at least 25 base EV; at least 15 base Invocations skill; at least +++++ stealth;',
      '           your Staves skill is your highest skill, or is at the maximum skill level.',
      'VirtueRefl: If you meet at least three of the five conditions, it provides reflection and an extra maximum block per turn.',
      '', "This lajatang falls into the 'Staves' category. It is a two-handed weapon.",
      '', `Stash search prefixes: ${search}`,
    ].join('\n')
    reduce(st, { msg: 'ui-push', type: 'describe-item', title: 'staff of Five Virtues', body })
    ov.update(st)
    const detail = host.querySelector('.popup .body')!.textContent
    expect(detail).toContain('五德格挡：以下五项条件每满足一项，盾挡就增加 5 点')
    expect(detail).toContain('基础祈神技能至少 15；潜行评级至少为 +++++')
    expect(detail).toContain('五德反射：若满足五项条件中的至少三项')
    expect(detail).toContain('这把双头杖属于“杖类”类别。这是一把双手武器。')
    expect(detail).toContain(search)
    expect(detail).not.toMatch(/VirtueSH|VirtueRefl|falls into/)
  })

  it('translates parameterized ego property variants', async () => {
    await setLang('zh')
    expect(translateBody('rElec: It insulates you from electricity.')).toContain('它能使你免受电击。')
    expect(translateBody('Stlth-: It makes you less stealthy.')).toContain('它使你更不善于潜行。')
    expect(translateBody('Slay+4: It affects your accuracy & damage with ranged weapons and melee (+4).'))
      .toContain('命中与伤害（+4）')
  })

  it('translates projectile-specific computed detail lines', async () => {
    await setLang('zh')
    const body = [
      'A thin metal dart, usually coated with a harmful substance.',
      "This projectile's minimum attack delay (0.7) is reached at skill level 6.",
      'It has a 1/12 chance to be destroyed on impact.',
    ].join('\n')
    const translated = translateBody(body)
    expect(translated).toContain('技能等级达到 6 时，这件投射物的攻击延迟可降至最低（0.7）。')
    expect(translated).toContain('它命中后有 1/12 的概率被毁坏。')
    expect(translated).not.toContain("This projectile's")
    expect(translated).not.toContain('destroyed on impact')
  })

  it('translates monster stats, resistances, attacks and sleepcap combat text', async () => {
    await setLang('zh')
    const raw = [
      '<lightgrey>Max HP: 12  Will: +  AC: 3  EV: 12  Class: Plant  Size: Small  Int: Animal</lightgrey>',
      'Sleepcap releases spores at you.',
      'The sleepcap is engulfed in a cloud of soporific spores.',
      'Attacks  Max Damage',
      'bite    3    0',
    ].join('\n')
    const translated = describeDisplay('describe-monster', 'sleepcap', raw).body
    expect(translated).toContain('最大生命： 12')
    expect(translated).toContain('类别： 植物')
    expect(translated).toContain('眠帽向你释放了孢子。')
    expect(translated).toContain('眠帽被一团令人眩晕的孢子吞没了。')
    expect(translated).toContain('攻击    最大伤害')
    expect(translated).not.toContain('Sleepcap')
    expect(translated).not.toContain('soporific')
  })

  it.each([
    ['c - jade talisman', 'Each time the wearer casts a spell from one of those four schools, it will empower the corresponding crystal.', 'Surge Dmg', '爆发伤害', '相应晶体'],
    ['b - vision talisman (worn)', 'This third eye even allows one to see from further distances than would otherwise be possible, but be warned - creatures perceived this way will perceive you back.', 'Glimmer Dmg', '微光伤害', '也会察觉你'],
    ['b - vision talisman (worn)', 'This third eye even allows one to see from further distances than would otherwise be possible (but your own vision is already as long as possible).', 'Glimmer Dmg', '微光伤害', '视野已经达到上限'],
  ])('localizes %s prose, scaling and footer without changing keys', async (title, tail, heading, label, detail) => {
    await setLang('zh')
    const { ov, st, host, sent } = setup()
    const body = `An opening description.\n\n${tail}\n____________________________________________________________\n\n     Skill    ${heading}\n--------------------------------\nMin    0      1d4\nMax    7      1d13\n<white>Cur    <red>3.3</red>    1d7</white>\n\nStash search prefixes: {inventory} {talisman}`
    reduce(st, { msg: 'ui-push', type: 'describe-item', title, body, actions: '(p)ut on, (d)rop, (=)adjust, (s)kill target, or (i)nscribe.' })
    ov.update(st)
    const text = host.querySelector('.popup .body')!.textContent!
    expect(text).toContain(detail)
    expect(text.split(detail)).toHaveLength(2)
    expect(text).toContain(label)
    expect(text).toContain('1d7')
    expect(text).toContain('{inventory} {talisman}')
    expect(text).not.toContain(tail)
    expect(text).not.toContain(heading)
    const actions = host.querySelector('.popup .actions')!
    expect(actions.textContent).toContain('设定技能目标 (s)')
    expect(actions.textContent).not.toMatch(/drop|adjust|kill target|inscribe/)
    actions.querySelector<HTMLElement>('[data-hotkey="="]')!.click()
    expect(sent).toContainEqual(expect.objectContaining({ text: '=' }))
  })

  it('localizes a known weapon and spell list while preserving each letter and colour', async () => {
    await setLang('zh')
    const { ov, st, host } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-item', title: '<yellow>a +0 dagger</yellow>',
      body: 'A handy weapon. SPELLSET_PLACEHOLDER', actions: '(w)ield, or (d)rop.',
      spellset: [{ label: '', spells: [{ letter: 'a', title: '<lightred>Freeze</lightred>' }] }] })
    ov.update(st)
    expect(host.querySelector('.header .fg14')?.textContent).toContain('匕首')
    expect(host.querySelector('.spellset .title')?.textContent).toMatch(/^a - .*\p{Script=Han}/u)
    expect(host.querySelector('.spellset .title .fg12')).toBeTruthy()
    expect(host.querySelector('.actions [data-hotkey="w"]')?.textContent).toBe('持握 (w)')
    expect(ov.popupActions().map(a => a.key)).toEqual(expect.arrayContaining(['a', 'w', 'd']))
  })

  it('puts the spell list where SPELLSET_PLACEHOLDER stands, not after the text', () => {
    const { ov, st, host } = setup(gd)
    reduce(st, {
      msg: 'ui-push',
      type: 'describe-monster',
      title: 'An endoplasm.',
      body: 'A glob of grey sludge.\n\nIt possesses the following natural abilities:\n\nSPELLSET_PLACEHOLDER\n\nTo read a description, press the key listed above.',
      spellset: [{ label: '', spells: [{ letter: 'a', title: 'Freeze', effect: '(1d5)', range_string: '(1)', tile: 42 }] }],
    })
    ov.update(st)
    const body = host.querySelector('.popup .body') as HTMLElement
    expect(body.textContent).not.toContain('SPELLSET_PLACEHOLDER')
    // the list is the body's own child, so it scrolls with the text around it
    const list = body.querySelector('.spellset') as HTMLElement
    expect(list).toBeTruthy()
    expect(list.previousElementSibling?.textContent).toContain('natural abilities')
    expect(list.nextElementSibling?.textContent).toContain('To read a description')
    // the entry: its icon, then letter and title, then the effect and range the server sent
    const li = list.querySelector('li') as HTMLElement
    expect(li.querySelector('canvas')).toBeTruthy()
    expect(li.querySelector('.title')?.textContent).toBe('a - Freeze')
    expect(li.querySelector('.effect')?.textContent).toBe('(1d5)')
    expect(li.querySelector('.range')?.textContent).toBe('(1)')
  })

  it('keeps the colours the server gave a spell, and colours the row only for an item', () => {
    const { ov, st, host } = setup(gd)
    const spells = [{ letter: 'a', title: 'Bolt of Fire', range_string: '<lightred>(5)</lightred>', colour: 12 }]
    reduce(st, { msg: 'ui-push', type: 'describe-item', title: 'a book', body: 'SPELLSET_PLACEHOLDER', spellset: [{ label: '', spells }] })
    ov.update(st)
    // an in-range spell comes through red, as _fmt_spells_list leaves it
    expect(host.querySelector('.spellset .range')?.innerHTML).toContain('fg12')
    expect((host.querySelector('.spellset li') as HTMLElement).className).toContain('fg12')
    // a monster's abilities are not coloured (_fmt_spells_list colour = false)
    reduce(st, { msg: 'ui-pop' })
    reduce(st, { msg: 'ui-push', type: 'describe-monster', title: 'a dragon', body: 'SPELLSET_PLACEHOLDER', spellset: [{ label: '', spells }] })
    ov.update(st)
    expect((host.querySelector('.spellset li') as HTMLElement).className).not.toContain('fg12')
  })

  it('labels the monster panes with the key that cycles them', () => {
    const { ov, st, host } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-monster', title: 'a rat', body: 'A rat.', quote: 'Squeak.' })
    ov.update(st)
    const foot = host.querySelector('.popup .footer') as HTMLElement
    expect(foot.textContent?.replace(/ /g, ' ')).toContain('[!]: Description | Quote')
  })

  it('the pad chip wears the whole pane list, and the same one on every pane', () => {
    const { ov, st } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-monster', title: 'a rat', body: 'A rat.', status: 'sleeping', quote: 'Squeak.' })
    ov.update(st)
    expect(ov.popupActions()).toEqual([{ key: '!', label: 'Description | Status | Quote' }])
    // the second pane is up: the chip still names the row, not the pane it would land on
    reduce(st, { msg: 'ui-state', pane: 1 })
    ov.update(st)
    expect(ov.popupActions()).toEqual([{ key: '!', label: 'Description | Status | Quote' }])
  })

  it("holds the spell description's Level line together, as format_spell_html does", () => {
    const { ov, st, host } = setup()
    reduce(st, { msg: 'ui-push', type: 'describe-spell', title: 'Fireball', desc: 'A ball of fire.\n\nLevel: 5        School: Conjurations\n\nIt burns.' })
    ov.update(st)
    const html = (host.querySelector('.popup .body') as HTMLElement).innerHTML
    expect(html).toContain('Level:&nbsp;5')
    expect(html).not.toContain('Level: 5 ')
  })

  it("draws a monster's own tile in the header: the plain sprite, or the doll it is built from", () => {
    const { ov, st, host } = setup(gd)
    // no `tile` field on a monster: the header is drawn from the foreground tile id
    reduce(st, { msg: 'ui-push', type: 'describe-monster', title: 'An endoplasm.', body: 'A glob.', fg_idx: 640 })
    ov.update(st)
    expect(host.querySelector('.popup .header canvas')).toBeTruthy()
    expect(monsterTiles(gd as never, { fg_idx: 640 })).toEqual([{ t: 640 }])
    // a monster drawn from a player doll stacks its parts, each at its mcache offset
    // (the parts here are 40 tall, so they hang 8 below the top of the cell)
    expect(monsterTiles(gd as never, { fg_idx: 2500, doll: [[1200, 32], [1300, 28]], mcache: [[1300, 4, 6]] })).toEqual([
      { t: 1200, ymax: 32, ox: 0, oy: 8 },
      { t: 1300, ymax: 28, ox: 4, oy: 14 },
    ])
    // an mcache monster (a hydra, a monster wearing gear) is its cached parts
    expect(monsterTiles(gd as never, { fg_idx: 2500, mcache: [[1200, 2, 3]] })).toEqual([{ t: 1200, ox: 2, oy: 11 }])
    // nothing to draw: no canvas rather than an empty one
    expect(monsterTiles(gd as never, {})).toEqual([])
  })

  it('builds a god overview out of its own fields, since a god sends no body', () => {
    const { ov, st, host } = setup(gd)
    reduce(st, {
      msg: 'ui-push',
      type: 'describe-god',
      name: 'Okawaru',
      colour: 14,
      description: 'Okawaru is a dangerous god.',
      title: 'the Fighter',
      favour: 'is most pleased with you.',
      powers_list: 'a\nb\nc\n<darkgrey>Heroism. (1 piety)\nFinesse. (5 piety)\n',
      powers: '',
      wrath: 'Okawaru is angry.',
      extra: '',
    })
    ov.update(st)
    const popup = host.querySelector('.popup') as HTMLElement
    expect(popup.querySelector('.header span')?.textContent).toBe('Okawaru')
    expect(popup.querySelector('.header span')?.className).toBe('fg14')
    expect(popup.querySelector('.desc')?.textContent).toContain('dangerous god')
    expect(popup.querySelector('.god-favour')?.textContent).toContain('the Fighter')
    const powers = Array.from(popup.querySelectorAll('.god-powers .power')).map((e) => e.textContent)
    expect(powers[0]).toContain('Granted powers')
    // the list drops its own heading; a darkgrey power is dimmed, the rest take the god's colour
    expect(powers[1]).toContain('Heroism.')
    expect((popup.querySelectorAll('.god-powers .power')[1] as HTMLElement).className).toContain('fg8')
    expect((popup.querySelectorAll('.god-powers .power')[2] as HTMLElement).className).toContain('fg14')
    expect(popup.querySelector('.footer')?.textContent).toContain('Overview | Powers | Wrath')
  })

  it('renders the long Sif Muna heading and all granted powers with the original availability and cost', async () => {
    await setLang('zh')
    try {
      const { ov, st, host } = setup(gd)
      reduce(st, {
        msg: 'ui-push', type: 'describe-god', name: 'Sif Muna the Loreminder', colour: 9,
        description: 'Sif Muna the Loreminder is a contemplative but powerful deity.',
        favour: 'Sif Muna is neutral towards you.',
        powers_list: '<lightgrey>\n\nGranted powers: (Cost)\n<darkgrey>You can call upon Sif Muna for magical energy.  (Piety-)\n<darkgrey>You can freely open your mind to new spells.  (Piety--)\n<darkgrey>You can call upon Sif Muna to cast any spell from your library.  (Piety---)\n',
      })
      ov.update(st)
      expect(host.querySelector('.header span')?.textContent).toContain('学识之主')
      expect(host.querySelector('.god-favour')?.textContent).toContain('对你持中立态度')
      expect(host.querySelector('.desc')?.textContent).toMatch(/\p{Script=Han}/u)
      const rows = [...host.querySelectorAll('.god-powers .fg8')]
      expect(rows).toHaveLength(3)
      expect(rows[0].textContent).toContain('祈求魔力')
      expect(rows[1].textContent).toContain('遗忘法术')
      expect(rows[2].textContent).toContain('法术库中的任意法术')
      expect(rows[2].textContent).toContain('虔诚---')
    } finally {
      await setLang('en')
    }
  })
})
