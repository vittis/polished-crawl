import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadDescript } from '../src/i18n/describe'
import { cutRow, rowLength, wrapRow } from '../src/grid/rows'
import { setLang, tItem, tMore, tTitle } from '../src/i18n'
import { controlText } from '../src/i18n/controls'
import { choiceLabel, describeDisplay, displayProse, menuLabel, menuTitle, newgameTitle } from '../src/i18n/game-display'
import { consoleHtml } from '../src/console-text'
import { audioStatusText, gameChoice, offlineState, shellText } from '../src/i18n/shell'
import { gameMessageText, translateMessageHistory } from '../src/i18n/messages'
import { skillLine } from '../src/i18n/skills'
import { crtPlainText, scrapeCrt } from '../src/crt-scrape'
import { promptText } from '../src/i18n/prompts'
import { monsterGroupLabel, monsterInspectLabel, monsterPickerDetails, monsterTitle } from '../src/i18n/monster-detail'
import inventoryFixture from './fixtures/menus/menu-inventory-1.json'

beforeAll(loadDescript)
afterEach(() => setLang('en'))

describe('Chinese preview', () => {
  it('localizes monster detail titles for horrors and slime variants', async () => {
    await setLang('zh')
    expect(monsterTitle('the nameless horror')).toBe('无名恐怖')
    expect(monsterTitle('an unseen horror')).toBe('无形恐怖')
    expect(monsterTitle('the slime creature')).toBe('史莱姆生物')
    expect(monsterTitle('the titanic slime creature')).toBe('巨型史莱姆生物')
    expect(monsterTitle('the Royal Jelly')).toBe('果冻王')
  })
  it('localizes acquirement rows and footer while preserving names, hotkeys and values', async () => {
    const row = 'd + <yellow>597 gold pieces (you have 337 gold)</yellow>'
    const footer = 'Acquire 597 gold pieces? (y/N)\n[!] acquire | examine items  [a-d] select item for acquirement  [Esc] exit'
    expect(menuLabel(row, '', 'acquirement')).toBe('d + <yellow>597 gold pieces (you have 337 gold)</yellow>')
    expect(tMore(footer, 'acquirement')).toBe(footer)
    await setLang('zh')
    expect(menuLabel(row, '', 'acquirement')).toBe('d + <yellow>597 枚金币（你现有 337 金币）</yellow>')
    expect(menuLabel('a - a +0 eveningstar of holy wrath', '', 'acquirement')).toMatch(/^a - \+0.*神圣之怒/)
    expect(menuLabel('c - the ring of Jeijaych {rN+ MP+9}', '', 'acquirement')).toMatch(/^c - .*Jeijaych.*负能抗\+ 法力\+9/)
    expect(tMore(footer, 'acquirement')).toMatch(/597 枚金币？（y\/N）\n\[!\] 获取 \| 查看物品  \[a-d\] 选择要获取的物品  \[Esc\] 退出/)
  })

  it('uses the same translations in live messages and history, but leaves launcher text raw', async () => {
    await setLang('zh')
    for (const [source, expected] of [
      ['<red>You are even more covered in liquid fire!</red>', '<red>你身上沾了更多液态火焰！</red>'],
      ['(a very distant avalanche of sand).', '（极远处传来沙土崩落声）。'],
      ['Ashenzari warns you of distant threats and treasures.', '艾申扎利提醒你远处有威胁和宝藏。'],
      ['There is an entrance to an ossuary on this level. Hurry and find it before the portal is buried!', '本层有一处藏骨堂入口。趁入口还未被掩埋，赶快找到它！'],
      ['You attack the floor! x2', '你攻击了地面！ x2'],
    ]) {
      expect(gameMessageText(source, 0)).toBe(expected)
      expect(translateMessageHistory('_' + source)).toBe('_' + expected)
      expect(gameMessageText(source, 32)).toBe(source)
    }
    const orc = 'You encounter an orc. It is wielding a +1 dagger of venom, wearing a +5 ring of evasion and quivering boomerangs.'
    expect(gameMessageText(orc, 0)).toBe('你遭遇了兽人。它手持淬毒的+1匕首，装备着+5闪避戒指，备有回旋镖。')
    expect(monsterGroupLabel('rat zombie', undefined, 1)).toMatch(/僵尸$/)
    expect(monsterGroupLabel('kobold zombie', undefined, 1)).toMatch(/僵尸$/)
  })

  it('translates multiline confirmations, artefact names, repeat suffixes and modified combat actors', async () => {
    const prompt = 'Acquire the +2 pair of slick slippers {slick, slippery, EV+4}? (y/N)\n\n[!] acquire|examine items  [a-d] select item for acquirement\n[Esc] exit'
    const bind = "You bind the +2 pair of slick slippers {slick, slippery, EV+4} in chains and feel the brush of Ashenzari's sight against your mind."
    const cont = 'You continue putting on the +2 pair of slick slippers {slick, slippery, EV+4}. x5'
    const finish = 'You finish putting on the +2 pair of slick slippers {slick, slippery, EV+4}.'
    const lines = [
      'The titanic slime creature hits your mana viper!!!!',
      'Your ice beast hits the titanic slime creature.',
      'Your ice beast freezes the titanic slime creature!',
    ]
    await setLang('zh')
    expect(promptText(prompt)).toContain('确定要获取')
    expect(promptText(prompt)).toContain('\n\n[!] 获取')
    expect(promptText(prompt)).not.toContain('slick')
    expect(gameMessageText(bind, 0)).toContain('锁链束缚')
    expect(gameMessageText(bind, 0)).not.toContain('slick')
    expect(gameMessageText(cont, 0)).toContain('你继续穿')
    expect(gameMessageText(cont, 0)).toMatch(/[×x]5/)
    expect(gameMessageText(cont, 0)).not.toContain('slick')
    expect(gameMessageText(finish, 0)).toContain('你穿戴好了')
    expect(gameMessageText(finish, 0)).not.toContain('slick')
    expect(gameMessageText(lines[0], 0)).toBe('泰坦巨型史莱姆生物击中了你的魔力毒蛇！！！！')
    expect(gameMessageText(lines[1], 0)).toBe('你的冰兽击中了泰坦巨型史莱姆生物。')
    expect(gameMessageText(lines[2], 0)).toBe('你的冰兽冻伤了泰坦巨型史莱姆生物！')
    await setLang('en')
    expect(promptText(prompt)).toBe(prompt)
    expect(gameMessageText(bind, 0)).toBe(bind)
  })

  it('localizes branch menus, alternate lists and depth prompts without changing keys, colour or levels', async () => {
    const row = '(N) <yellow>Spider Nest</yellow>    (O) Orcish Mines    (M) Slime Pits'
    await setLang('zh')
    expect(gameMessageText(row, 2)).toBe('(N) <yellow>蛛巢</yellow>    (O) 兽人矿坑    (M) 史莱姆坑')
    expect(gameMessageText(row, 32)).toBe(row)
    expect(menuLabel('N - <yellow>Spider Nest</yellow>', 'Where to? (? - help)', 'travel')).toBe('N - <yellow>蛛巢</yellow>')
    expect(menuLabel('0 - Orc:2', 'Where to? (* - list branches, ? - help)', 'travel')).toBe('0 - 兽人矿坑:2')
    expect(menuLabel('1 - TSO', 'Where to? (_ - list branches, ? - help)', 'travel')).toBe('1 - 光辉者')
    expect(promptText('What level of the Spider Nest? (default 2, ? - help)')).toBe('要前往蛛巢的哪一层？（默认：2；?：帮助）')
    await setLang('en')
    expect(gameMessageText(row, 2)).toBe(row)
  })
  it('refreshes cached dynamic control labels across live language switches', async () => {
    const source = '<white>Attack jackal</white> [Tab]'
    expect(controlText(source)).toBe(source)
    await setLang('zh')
    const translated = controlText(source)
    expect(translated).toMatch(/^<white>攻击.*豺狼<\/white> \[Tab\]$/)
    expect(controlText(source)).toBe(translated)
    await setLang('en')
    expect(controlText(source)).toBe(source)
    await setLang('zh')
    expect(controlText(source)).toBe(translated)
  })

  it('localizes prayer, divine unlocks and wrath in both live messages and history', async () => {
    await setLang('zh')
    for (const source of ['You kneel at the altar of Okawaru.', 'You can now go berserk at will.', 'Cheibriados strikes the hour, and time shudders.', 'Qazlal incites the elements against you!']) {
      const shown = gameMessageText(source, 0)
      expect(shown, source).toMatch(/^[\p{Script=Han}，。！]+$/u)
      expect(translateMessageHistory('_' + source)).toBe('_' + shown)
    }
  })

  it('localizes the reported Ice Thorns logs and fixed opening quote in live messages and history', async () => {
    await setLang('zh')
    const samples = [
      ['<white>Thorns of ice sprout around the jackal.</white>', '<white>豺狼周围长出了冰棘。</white>'],
      ['The ice thorns skewer the jackal.', '冰棘刺中了豺狼。'],
      ['<darkgrey>The ice thorns skewer the jackal but do no damage.</darkgrey>', '<darkgrey>冰棘刺中了豺狼，但没有造成伤害。</darkgrey>'],
      [`<yellow>"Hmm... If I were the Orb of Zot, I'd be down here."</yellow>`, '<yellow>“唔……如果我是佐特宝珠，我也会待在这下面。”</yellow>'],
      [`<yellow>"If I were the Orb of Zot, I'd be a player quote."</yellow>`, `<yellow>"If I were the Orb of Zot, I'd be a player quote."</yellow>`],
    ]
    for (const [source, expected] of samples) {
      expect(gameMessageText(source, 0)).toBe(expected)
      expect(translateMessageHistory('_' + source)).toBe('_' + expected)
    }
    expect(menuLabel('<green>Your third eye is open.</green>', 'Innate Abilities, Weirdness & Mutations', '')).toBe('<green>你的第三只眼已睁开。</green>')
    expect(menuLabel('<red>Your helmet, gloves and ring are melded.</red>', 'Innate Abilities, Weirdness & Mutations', '')).toBe('<red>你的头盔、手套和戒指已融入身体。</red>')
  })

  it('localizes item counts, floor corpses and split Ashenzari prompts', async () => {
    await setLang('zh')
    expect(gameMessageText('Your orb releases a meteor shower!', 0)).toBe('你的宝珠释放出一阵流星雨！')
    expect(gameMessageText('Your orb releases a meteor shower!', 0)).not.toMatch(/[A-Za-z]/)
    expect(gameMessageText('You see here 3 flux baubles.', 0)).toBe('你在这里看到3 个通量饰物。')
    expect(gameMessageText('You see here a long sword (human) corpse.', 0)).toBe('你在这里看到长剑的尸体。')
    expect(gameMessageText('You see here a long sword (human) skeleton.', 0)).toBe('你在这里看到长剑的骷髅。')
    expect(gameMessageText('Ashenzari invites you to chain yourself with knowledge of Melee Combat,\nFighting and Spellcasting.', 0))
      .toBe('艾申札利邀请你以近战战斗、格斗与施法的知识束缚自己。')
    const skillSwitch = skillLine('[<w>_</w>] enhanced|base level', scrapeCrt('skills', ['[<w>_</w>] enhanced|base level']))
    expect(crtPlainText(skillSwitch)).toContain('增强')
    expect(crtPlainText(skillSwitch)).toContain('基础')
    expect(crtPlainText(skillSwitch)).not.toContain('enhanced')
  })

  it('translates orb names and common item nouns when full names are absent from the dictionary', async () => {
    await setLang('zh')
    const samples: [string, string][] = [
      ['orb of fire', '火焰之球'],
      ['orb of winter', '寒冬之球'],
      ['orb of entropy', '熵之球'],
      ['orb of destruction', '毁灭法球'],
      ['orb of electricity', '电光球'],
      ['orb of power', '力量宝珠'],
      ['orb of zot', '佐特宝珠'],
      ['flux bauble', '变形球'],
      ['a wand of acid', '酸液魔杖'],
      ['a stone of tremors', '震石'],
    ]
    for (const [raw, expected] of samples) expect(tItem(raw)).toBe(expected)
  })

  it('translates newly added item and spell gameplay messages in colour-safe form', async () => {
    const keyPrompt = '(<w>?</w> for menu, <w>Esc</w> to cancel)'
    await setLang('zh')
    expect(gameMessageText('The energy of discovery flows from your fingertips!', 0)).toContain('发现的能量')
    expect(gameMessageText('Even you can\'t go there right now. Sorry!', 0)).toBe('连你现在也去不了那里。抱歉！')
    expect(gameMessageText(keyPrompt, 0)).toBe('(<w>?</w> 菜单，<w>Esc</w> 取消)')
    expect(gameMessageText('<magenta>The ribbon worm expels a string of sticky webbing.</magenta>', 0))
      .toBe('<magenta>带状虫喷出一缕黏网。</magenta>')
    expect(gameMessageText('There is an entrance to a sewer on this level. Hurry and find it before the portal rusts away!', 0))
      .toBe('本层有一处下水道入口。趁传送门消失前赶快找到它！')
    await setLang('en')
    expect(gameMessageText('The energy of discovery flows from your fingertips!', 0)).toBe('The energy of discovery flows from your fingertips!')
    expect(gameMessageText(keyPrompt, 0)).toBe(keyPrompt)
  })

  it('translates both dangerous spell confirmation levels', async () => {
    await setLang('zh')
    expect(gameMessageText('The spell is quite dangerous to miscast (12% risk of failure)! Continue anyway?', 0))
      .toBe('这个法术施放失败时相当危险（失败率 12%）！仍要继续吗？')
    expect(gameMessageText('The spell is extremely dangerous to miscast (17% risk of failure)! Continue anyway?', 0))
      .toBe('这个法术施放失败时极度危险（失败率 17%）！仍要继续吗？')
  })

  it('keeps OSP progress and validation counts in both languages', async () => {
    const ready = '3111 sound rules ready; 36 invalid or missing rules skipped.'
    await setLang('zh')
    expect(audioStatusText('Downloading OSP… 12.5 MB')).toContain('12.5 MB')
    expect(audioStatusText(ready)).toBe('已加载 3111 条音效规则，已跳过 36 条无效或缺失的规则。')
    expect(audioStatusText('OSP download failed (502)')).toContain('HTTP 502')
    await setLang('en')
    expect(audioStatusText(ready)).toBe(ready)
  })

  it('translates identified potion labels and Ashenzari binding ability details', async () => {
    await setLang('zh')
    expect(menuLabel('e - a potion (enlightenment) ×2', '', 'inventory'))
      .toBe('e - 药水（启明）×2')
    expect(menuLabel('o - a potion (moonshine) ×3', '', 'inventory'))
      .toBe('o - 药水（月光）×3')
    expect(menuLabel('w - a scroll of enchant weapon', '', 'inventory'))
      .toBe('w - 强化武器卷轴')
    expect(menuLabel('t - a scroll of teleportation (cancels current teleport)', '', 'inventory'))
      .toBe('t - 传送卷轴（取消当前传送）')
    const raw = 'Binds a chosen equipped item to the wearer in exchange for a sliver of Ashenzari\'s knowledge. Items bound in this way can no longer be enchanted or modified by most means, and cannot be removed without shattering them.'
    const page = describeDisplay('describe-ability', 'Ritual of Binding ability', raw)
    expect(page.title).toBe('束缚仪式')
    expect(page.body).toContain('以一丝艾申札利的知识为代价')
    expect(page.body).not.toContain('Binds a chosen')
  })

  it('localizes both versions of Divine Exegesis and retains live piety costs and coloured keys', async () => {
    await setLang('zh')
    const opening = 'Casts any spell from your spell library with guaranteed success. You receive a\nbonus to spell power based on your '
    const stable = opening + 'Invocations skill that is worth 50% more\nthan equivalent levels of training in the relevant skills of the spell itself.'
    const trunk = opening + 'Spellcasting skill that is worth the same as\nequivalent levels of training in the relevant skills of the spell itself.\n\nFor a short time afterward, you may recast the same spell (using the Recast\nability), at a greatly reduced piety cost.'
    const cost = '\n\nThis ability costs:\nPiety: <blue>---</blue> (about 8% of your maximum possible piety)'
    const page = describeDisplay('describe-generic', 'Divine Exegesis', trunk + cost)
    expect(page.title).toBe('神圣释经')
    expect(page.body).toContain('取决于施法技能')
    expect(page.body).toContain('「重施」')
    expect(page.body).toContain('此能力消耗：\n虔诚度： <blue>---</blue> （约占虔诚度上限的 8%）')
    expect(describeDisplay('describe-generic', 'Divine Exegesis ability', stable).body).toMatch(/祈神技能.*50%/)
    expect(gameMessageText('<blue>You can now call upon Sif Muna to cast any spell from your library.</blue>', 0))
      .toBe('<blue>你现在可以请求西芙·穆娜协助施放法术库中的任意法术。</blue>')
    expect(tMore('[<white>?</white>] toggle between ability selection and description.', 'ability'))
      .toBe('[<white>?</white>] 在选择能力与查看说明之间切换。')
    expect(menuLabel('r - Recast Magic Dart', '', 'ability')).toMatch(/^r - 重施：[^A-Za-z]+$/)
  })

  it('translates new-game species prose and combined background labels', async () => {
    await setLang('zh')
    expect(displayProse('Large, robust, and extremely fond of drinking, Oni make capable brawlers and spellcasters and gain extra benefits from healing potions.'))
      .toContain('鬼体形高大强健')
    expect(choiceLabel('Tab - Deep Elf Conjurer')).toBe('Tab - 精灵咒法师')
    await setLang('en')
    expect(choiceLabel('Tab - Deep Elf Conjurer')).toBe('Tab - Deep Elf Conjurer')
  })

  it('localizes live spell library messages without changing prompt keys or channels', async () => {
    const addition = '<lightgreen>You add the spells Magic Dart and Blink to your library.</lightgreen>'
    const casting = 'Cast which spell? (? or * to list) '
    const unavailable = 'You cannot currently memorise any of the available spells because you cannot use those schools of magic.'
    await setLang('zh')
    expect(gameMessageText(addition, 0)).toBe('<lightgreen>你将魔法飞弹、闪烁加入了法术库。</lightgreen>')
    expect(gameMessageText(casting, 0)).toBe('要施放哪个法术？（按 ? 或 * 列出法术） ')
    expect(gameMessageText(unavailable, 0)).toBe(promptText(unavailable))
    expect(promptText(unavailable)).toContain('无法记忆')
    expect(gameMessageText(addition, 32)).toBe(addition)
    await setLang('en')
    expect(gameMessageText(addition, 0)).toBe(addition)
    expect(gameMessageText(casting, 0)).toBe(casting)
  })

  it('localizes monster spell details without dropping the live monster data or colors', async () => {
    await setLang('zh')
    const raw = 'First source paragraph.\n\nAnother English paragraph.\nRange : @---->\nDefences : AC (x3)\n\n<magenta>This spell cannot be performed via Aphotic Marionette.</magenta>\nChance to defeat your Will: 37%'
    const body = describeDisplay('describe-spell', 'Magic Dart', raw).body
    expect(body).not.toContain('Another English paragraph.')
    expect(body).toContain('射程：@---->')
    expect(body).toContain('防御：护甲 (x3)')
    expect(body).toContain('<magenta>无法通过暗影傀儡施放此法术。</magenta>')
    expect(body).toContain('击破你意志的几率：37%')
    expect(gameMessageText('You already know that spell!', 0)).toBe('你已经掌握那个法术了！')
    expect(gameMessageText('You already know that spell!', 32)).toBe('You already know that spell!')
    await setLang('en')
    expect(describeDisplay('describe-spell', 'Magic Dart', raw).body).toBe(raw)
  })
  it('replaces all Dragon Veins prose but keeps the runtime stats and coloured failure rate', async () => {
    const body = 'Allows the caster to tap into ley lines.\n\nFire (West): Prioritises enemies with the least health.\n\nYou may channel from up to two of these dragon veins before the spell expires.\nLevel: 3        Schools: Fire/Ice/Earth/Air        Fail: 22% <darkgrey>(40%)</darkgrey>\n\nDamage: 3d(4/4/4/2) [Fire/Ice/Earth/Air] (max 3d(15/15/13/11)\n[Fire/Ice/Earth/Air])\nDefences: AC\nResists: None\nChance to defeat your Will: 42%'
    await setLang('zh')
    const shown = describeDisplay('describe-spell', 'Dragon Veins', body).body
    expect(shown.match(/火（西）/g)).toHaveLength(1)
    expect(shown).not.toMatch(/Prioritises|You may channel|Fire\/Ice|Defences|Resists/)
    expect(shown).toContain('失败率：22% <darkgrey>(40%)</darkgrey>')
    expect(shown).toContain('3d(4/4/4/2) [火/冰/土/气] (最高 3d(15/15/13/11) [火/冰/土/气])')
    expect(shown).toContain('击破你意志的几率：42%')
    await setLang('en')
    expect(describeDisplay('describe-spell', 'Dragon Veins', body).body).toBe(body)
  })

  it('localizes generated book names consistently without consuming prices, shortcuts or owners', async () => {
    await setLang('zh')
    const titles = ['the Atlas of Thermatology', 'the Catalogue of the Nimbus', 'Continuing Wizardry', 'the Elucidation of Lost Power', 'the Elucidation of Spellcasting', 'the Encyclopedia of Execration', "Sif Muna's Encyclopedia of United Wildfire", 'the Textbook on Air']
    for (const name of titles) {
      const row = menuLabel(`<red>b - </red><lightgrey>361 gold  ${name}</lightgrey>`, '', 'shop')
      const detail = describeDisplay('describe-item', `b - ${name}`, '').title
      expect(row).toContain(`<red>b - </red><lightgrey>361 金币  ${detail.slice(4)}</lightgrey>`)
      expect(detail).toMatch(/《[^》]+》/)
    }
    expect(menuLabel("200 gold Eroth's Atlas of Thermatology", '', 'shop')).toBe('200 金币 Eroth的《热能魔法图谱》')
    expect(menuLabel("200 gold Boris' Atlas of Thermatology", '', 'shop')).toBe('200 金币 Boris的《热能魔法图谱》')
  })

  it('keeps engine-selected book scent and spell lists and localizes live spell effect rows', async () => {
    await setLang('zh')
    const title = 'the book of the wilderness'
    const body = 'A book holding lore ripped from distant and untamed lands.'
    const book = describeDisplay('describe-item', title, `${body}\n\nIt smells distressingly musty.\n\nSPELLSET_PLACEHOLDER`).body
    expect(book).toContain('它有股难闻的霉味。')
    expect(book).toContain('SPELLSET_PLACEHOLDER')
    expect(book).not.toContain('musty')
    expect(describeDisplay('describe-item', title, body).body).not.toContain('霉味')
    const spell = describeDisplay('describe-spell', 'Blink', 'It moves you.\nLevel: 2        School: Translocation\n\nCooldown: 5 turns (max power: 3)\nDefences : AC (50%), EV\nResists : rC (50%), rElec\nAccuracy: <yellow>+++</yellow>').body
    expect(spell).toContain('冷却：5 回合 (最大威力时： 3)')
    expect(spell).toContain('防御：护甲 (50%), 闪避')
    expect(spell).toContain('抗性：寒抗 (50%), 电抗')
    expect(spell).toContain('命中：<yellow>+++</yellow>')
  })
  it('keeps boots and gloves enchantments and qualifiers in the inventory and the detail popup', async () => {
    const boots = 'g - a +1 pair of boots.'
    const gloves = 'h - a +2 pair of gloves of dexterity (worn).'
    const unidentified = 'i - a pair of embroidered boots.'
    const artefact = 'o - the cursed +0 pair of gloves of the Revealing Sun (worn) {Elem, Bglg}'
    await setLang('zh')
    expect(describeDisplay('describe-item', boots, '').title).toContain('g - 一双+1靴子')
    expect(describeDisplay('describe-item', gloves, '').title).toContain('h - 一双敏捷的+2手套（已穿戴）')
    const row = menuLabel('<lightgrey>g - a +1 pair of boots</lightgrey>', '', 'inventory')
    expect(row).toBe('<lightgrey>g - 一双+1靴子</lightgrey>')
    expect(describeDisplay('describe-item', unidentified, '').title).toMatch(/^i - 一双绣花的靴子[.]?$/)
    const artefactTitle = describeDisplay('describe-item', artefact, '').title
    expect(artefactTitle).toContain('被诅咒的一双+0手套「the Revealing Sun」（已穿戴）')
    expect(artefactTitle).toMatch(/\{[^{}]+\}$/)
    await setLang('en')
    expect(describeDisplay('describe-item', boots, '').title).toBe(boots)
  })

  it('localizes a quiver menu without changing keys, counts or colour markup', async () => {
    await setLang('zh')
    expect(menuTitle('Quiver which action? ([<w>-</w>] to clear)', 'actions')).toBe('要预备哪个动作？ ([<w>-</w>] 清除)')
    expect(menuLabel('<lightcyan>Items</lightcyan> <lightgrey>([<w>,</w>] to cycle)</lightgrey>', '', 'actions')).toBe('<lightcyan>物品</lightcyan> <lightgrey>([<w>,</w>] 切换分组)</lightgrey>')
    expect(menuLabel('a - Zap: <yellow>wand of flame (15)</yellow>', '', 'actions')).toBe('a - 发动： <yellow>火焰魔杖 (15)</yellow>')
    expect(menuLabel('b - Cast: <darkgrey>Shock</darkgrey>', '', 'actions')).not.toMatch(/Cast|Shock/)
    expect(tMore('[<w>*/%</w>] inventory  [<w>&</w>] all spells  [<w>!</w>] focus mode: <w>off</w>|on', 'actions')).toBe('[<w>*/%</w>] 背包  [<w>&</w>] 全部法术  [<w>!</w>] 专注模式: <w>关</w>|开')
  })

  it('localizes the full unique monster epithet in live and historical messages', async () => {
    await setLang('zh')
    const line = '<red>You encounter Duvessa, Sister of Dowan. She is wielding a rapier.</red>'
    for (const shown of [gameMessageText(line, 0), translateMessageHistory(line)]) {
      expect(shown).toContain('你遭遇了多万之姐杜维莎。')
      expect(shown).not.toMatch(/Sister of Dowan/)
    }
    expect(gameMessageText('You encounter Dowan, Brother of Duvessa.', 0)).toBe('你遭遇了杜维莎之弟多万。')
    expect(gameMessageText('You encounter Cassandra the Doomed Oracle.', 0)).toMatch(/^你遭遇了厄命先知[^A-Za-z]+。$/)
  })

  it('localizes special shop stock, pickup headings, and encounter equipment', async () => {
    await setLang('zh')
    expect(menuLabel('a - 826 gold  a book (the Warp)', '', 'shop')).toContain('金币')
    expect(menuLabel('k - 520 gold  a tin of tremorstones (2/2)', '', 'shop')).toContain('一罐震石（2/2）')
    expect(menuLabel('b - 130 gold  (dyed) (leather) armour', '', 'shop')).not.toMatch(/dyed|leather/)
    expect(gameMessageText('You encounter Crazy Yiuf the Enlightened. He is wielding a +3 quarterstaff of chaos and wearing a +2 cloak of willpower.', 0))
      .toBe('你遭遇了开悟的丘夫。他手持混沌的+3长棍，装备着意志的+2斗篷。')
    await setLang('en')
  })

  it('preserves labelled scroll quantities after identification and translates steam combat logs', async () => {
    await setLang('zh')
    expect(menuLabel('c - a scroll labelled JIADGH PITZA ×5', '', 'inventory')).toBe('c - 卷轴（标签 JIADGH PITZA）×5')
    expect(menuLabel('y - a scroll labelled QUERPH KIXTUMA ×3', '', 'use_item')).toBe('y - 卷轴（标签 QUERPH KIXTUMA）×3')
    expect(menuLabel('<yellow>g - 5 scrolls of fog</yellow>', 'Read which item?', 'use_item')).toBe('<yellow>g - 迷雾卷轴×5</yellow>')
    expect(menuLabel('<lightgrey>i - 3 scrolls of identify</lightgrey>', 'Read which item?', 'use_item')).toBe('<lightgrey>i - 鉴定卷轴×3</lightgrey>')
    expect(menuLabel('q - 2 scrolls labelled RIESHR ISTRYOLOR', 'Read which item?', 'use_item')).toBe('q - 卷轴（标签 RIESHR ISTRYOLOR）×2')
    expect(menuLabel('t - 4 scrolls of teleportation (cancels current teleport)', 'Read which item?', 'use_item')).toBe('t - 传送卷轴（取消当前传送）×4')
    expect(menuLabel('i - a scroll of identify', 'Read which item?', 'use_item')).toBe('i - 鉴定卷轴')
    expect(gameMessageText('You are engulfed in a cloud of scalding steam.', 0)).toBe('你被一团滚烫的蒸汽吞没了。')
    expect(gameMessageText('You are in a cloud of steam!', 0)).toBe('你身处一团蒸汽中！')
    await setLang('en')
  })

  it('localizes the generic labelled scroll description without translating its random label', async () => {
    await setLang('zh')
    const title = 'o - a scroll labelled UJETIK GOTHANY'
    const body = 'A disposable arcane formula inscribed on parchment by a professional scribe or sorcerer. Anyone can evoke the power of the arcane formula by reading it out loud, but the nature of that power is not a priori apparent.'
    const view = describeDisplay('describe-item', title, body)
    expect(tItem('a scroll labelled UJETIK GOTHANY')).toBe('卷轴（标签 UJETIK GOTHANY）')
    expect(view.title).toBe('o - 卷轴（标签 UJETIK GOTHANY）')
    expect(view.body).toContain('一张由专业抄写员或巫师在羊皮纸上书写的一次性奥术咒文。')
    expect(view.body).not.toContain('disposable arcane formula')
    expect(view.title).toContain('UJETIK GOTHANY')
  })

  it('localizes wrapped item warnings, pickup categories and unique monster dialogue', async () => {
    await setLang('zh')
    const warning = 'Really equip e - the +5 staff of Five Virtues {rebuke, VirtueSH\nVirtueRefl\n^Fragile Will+}?'
    expect(promptText(warning)).toMatch(/确定要装备「e - .*\+5.*五德之杖.*反击.*五德格挡.*五德反射.*脆弱.*意志\+.*」吗？/)
    expect(promptText('Really remove and destroy the +5 ring of evasion? (y/N)')).toMatch(/^确定要摘下并摧毁.*闪避戒指.*吗？ \(y\/N\)$/)
    expect(menuLabel('Hand Weapons   (select all with <blue>)</blue>)', '', 'pickup')).toBe('近战武器   （按键全选：<blue>)</blue>）')
    expect(menuLabel('Armour   (select all with <blue>[</blue>)', '', 'pickup')).toBe('护甲   （按键全选：<blue>[</blue>）')
    expect(tMore('[Enter] accept (1 chosen)  [top]')).toBe('[Enter] 确认（已选 1 项）  [顶部]')
    expect(tMore('[!] equip|wield|wear|<white>put on</white>  [tab] equip|unequip')).toBe('[!] 装备|持握|穿戴|<white>戴上</white>  [tab] 装备|卸下')
    const speech = '<lightgrey>Sigmund whispers to you, "You\'ll know eternity soon."</lightgrey>'
    expect(gameMessageText(speech, 0)).toBe('<lightgrey>西格蒙德对你低语：“你很快就会知道什么是永恒。”</lightgrey>')
    expect(translateMessageHistory(` ${speech}`)).toBe(` ${gameMessageText(speech, 0)}`)
    expect(gameMessageText('Sigmund flickers, as though insubstantial.', 0)).toContain('闪烁了一下，仿佛没有实体。')
  })

  it('localizes Blorkula’s split, failed transformation and return in live and historical combat logs', async () => {
    await setLang('zh')
    const messages = [
      ['Blorkula the Orcula attempts to avoid another deathblow, but is too exhausted to transform.', '兽人布洛库拉试图再次躲过致命一击，却因精疲力竭而无法变身。'],
      ['Blorkula the Orcula attempts to avoid the deathblow, but fails!', '兽人布洛库拉试图躲过致命一击，却失败了！'],
      ['Blorkula the Orcula avoids the killing blow by scattering into a rainbow of bats!', '兽人布洛库拉化作一群虹彩蝙蝠四散飞去，躲过了致命一击！'],
      ['The bats swarm back together and Blorkula the Orcula reappears in a puff of iridescent mist.', '蝙蝠群重新聚在一起，兽人布洛库拉在一团虹彩雾气中重新出现。'],
      ['Blorkula the Orcula mutters, "Such pretty colours everywhere..."', '兽人布洛库拉嘟囔道：“到处都是好漂亮的颜色……”'],
    ]
    for (const [source, translated] of messages) {
      const styled = `<lightgrey>${source}</lightgrey>`
      expect(gameMessageText(styled, 0)).toBe(`<lightgrey>${translated}</lightgrey>`)
      expect(translateMessageHistory(`_${styled}`)).toBe(`_<lightgrey>${translated}</lightgrey>`)
    }
  })

  it('localizes dynamic equipment danger prompts and parchment item names', async () => {
    await setLang('zh')
    expect(tTitle('Spend multiple turns changing equipment while an orc is nearby?'))
      .toBe('更换装备期间附近有兽人，要消耗多个回合吗？')
    expect(promptText('Spend multiple turns changing equipment while an orc is nearby?'))
      .toBe('更换装备期间附近有兽人，要消耗多个回合吗？')
    expect(menuLabel('l - 105 gold pieces  parchment of Passwall', '', 'shop'))
      .toContain('穿墙术羊皮纸')
    expect(menuLabel('l - parchment of Passwall', '', 'inventory'))
      .toContain('穿墙术羊皮纸')
  })

  it('translates the full immolation scroll message in live and historical logs', async () => {
    const raw = 'The air around you briefly surges with heat, but it dissipates.'
    const styled = '<lightgrey>The air around you briefly surges with heat, but it <yellow>dissipates.</yellow></lightgrey>'
    await setLang('zh')
    expect(gameMessageText(raw, 0)).toBe('你周围的空气骤然一热，但热浪消散了。')
    expect(gameMessageText(styled + ' <darkgrey>x2</darkgrey>', 0)).toBe('<lightgrey>你周围的空气骤然一热，但热浪<yellow>消散了。</yellow></lightgrey> <darkgrey>×2</darkgrey>')
    expect(gameMessageText(raw.replace('it dissipates', 'it quickly dissipates'), 0)).toBe('你周围的空气骤然一热，但热浪很快消散了。')
    expect(translateMessageHistory(`_<darkgrey>As you read the scroll labelled PELUMIEFUGH, it crumbles to dust.</darkgrey>\n_${styled}`)).toBe(
      '_<darkgrey>你读完标签为「PELUMIEFUGH」的卷轴，它随即碎成了粉尘。</darkgrey>\n_<lightgrey>你周围的空气骤然一热，但热浪<yellow>消散了。</yellow></lightgrey>')
    expect(gameMessageText(raw, 25)).toBe(raw)
    await setLang('en')
    expect(gameMessageText(styled, 0)).toBe(styled)
  })

  it('keeps compound combat sentences, equipment enchantments and custom names intact', async () => {
    await setLang('zh')
    const mixed = '<lightgrey>The ball python barely misses you. </lightgrey><red>The ball python constricts you.</red>'
    const expected = '<lightgrey>球蟒险些击中你。 </lightgrey><red>球蟒缠住了你。</red>'
    expect(gameMessageText(mixed, 0)).toBe(expected)
    expect(translateMessageHistory(`_${mixed}`)).toBe(`_${expected}`)
    expect(gameMessageText('Your grab misses the dancing +5 flail of draining.', 0)).toBe('你的擒抱没有击中舞动的汲取的+5连枷。')
    expect(gameMessageText('Your spectral orc priest barely misses the orc wizard.', 0)).toBe('你的幽灵兽人祭司险些击中兽人巫师。')
    expect(gameMessageText('Something grabs the unsupported test creature.', 0)).toBe('Something grabs the unsupported test creature.')
    expect(gameMessageText('You destroy Wayfarer\'s ghost!', 17)).toBe('你摧毁了Wayfarer的幽魂！')
  })

  it('localizes the wield menu title and empty-key category hint', async () => {
    await setLang('zh')
    expect(menuTitle('Wield or unwield which item (- for none)?', 'use_item'))
      .toBe('持握或收起哪件物品（- 表示不持握）？')
    expect(menuLabel('Hand Weapons   (go to first with )', '', 'use_item'))
      .toBe('近战武器（按快捷键跳至首项）')
    await setLang('en')
  })

  it('translates orders-to-allies prompt chips while preserving their keys', async () => {
    await setLang('zh')
    expect(promptText('Shout!')).toBe('大喊！')
    expect(promptText('Attack new target')).toBe('攻击新目标')
    expect(promptText('Retreat!')).toBe('撤退！')
    expect(promptText('Stop attacking')).toBe('停止攻击')
    expect(promptText('Guard the area')).toBe('守住此处')
    expect(promptText('Follow me')).toBe('跟我来')
  })

  it('translates captured inventory headings without changing styled shortcuts', async () => {
    await setLang('zh')
    const categories = inventoryFixture.msgs[0].items.filter(item => item.text.includes('go to first with'))
    expect(categories.map(item => menuLabel(item.text, '', 'inventory'))).toEqual([
      '近战武器   （按键跳至首项：<w>)</w><blue>）',
      '投射物       （按键跳至首项：<w>(</w><blue>）',
      '护甲         （按键跳至首项：<w>[</w><blue>）',
      '首饰      （按键跳至首项：<w>"=</w><blue>）',
      '护符      （按键跳至首项：<w>%</w><blue>）',
    ])
  })

  it('translates flight qualifiers while keeping wear state and random artefact names', async () => {
    await setLang('zh')
    expect(menuLabel('k - a ring of flight (worn)', '', 'inventory')).toMatch(/^k - 飞行.*戒.*已穿戴/)
    expect(menuLabel('k - a ring (flight) (worn)', '', 'inventory')).toMatch(/^k - .*戒.*飞行.*已穿戴/)
    expect(menuLabel('k - the ring "Xom\'s Outrage" (worn) {Fly}', '', 'inventory')).toMatch(/戒.*Xom's Outrage.*已穿戴.*飞行/)
  })

  it('localizes worn rings and charged wands as complete item names', async () => {
    await setLang('zh')
    expect(menuLabel('c - a ring of wizardry (worn)', '', 'inventory')).toBe('c - 法术精通戒指（已穿戴）')
    expect(menuLabel('c - a wand of iceblast (3)', '', 'inventory')).toBe('c - 冰爆魔杖（3）')
    expect(menuLabel('c - a wand (iceblast) (3)', '', 'inventory')).toBe('c - 冰爆魔杖（3）')
    expect(menuLabel('c - a wand (iceblast)', '', 'inventory')).toBe('c - 冰爆魔杖')
    expect(menuLabel('q - an amulet of guardian spirit (worn)', '', 'inventory')).toBe('q - 守护之灵护身符（已穿戴）')
    expect(menuLabel('Wands      (go to first with <w>/</w><blue>)', '', 'inventory'))
      .toBe('魔杖      （按键跳至首项：<w>/</w><blue>）')
  })

  it('localizes armour enchantment names in detail headings and inventory rows', async () => {
    await setLang('zh')
    const raw = 'c - a +2 cloak of poison resistance (worn)'
    const expected = 'c - 抗毒的+2斗篷（已穿戴）'
    expect(describeDisplay('describe-item', raw, '').title).toBe(expected)
    expect(menuLabel(`<lightgrey>${raw}</lightgrey>`, '', 'inventory')).toBe(`<lightgrey>${expected}</lightgrey>`)
    expect(describeDisplay('describe-item', 'a +2 cloak of fire resistance', '').title).toBe('抗火的+2斗篷')
    expect(describeDisplay('describe-item', 'a +2 cloak of see invisible', '').title).toBe('看见隐形的+2斗篷')
    expect(describeDisplay('describe-item', 'a +2 cloak of positive energy', '').title).toBe('负能抗性的+2斗篷')
    const body = "<yellow>'Of poison resistance': It insulates you from poison.</yellow>\n\n'Of fire resistance': <red>Uncatalogued effect.</red>\n\nStash search prefixes: ego:rPois"
    const display = describeDisplay('describe-item', raw, body).body
    expect(display).toContain('<yellow>抗毒： 它能使你免受毒素。</yellow>')
    expect(display).toContain('抗火： <red>Uncatalogued effect.</red>')
    expect(display).toContain('ego:rPois')
  })

  it('localizes the creature list and keeps counts and unknown names', async () => {
    await setLang('zh')
    expect(monsterGroupLabel('cerulean imp', 'cerulean imps', 1)).toBe('蔚蓝小恶魔')
    expect(monsterGroupLabel('inugami', 'inugami', 1)).toBe('犬神')
    expect(monsterGroupLabel('quokka', 'quokkas', 3)).toBe('短尾矮袋鼠×3')
    expect(monsterGroupLabel('A Custom Name', undefined, 1)).toBe('A Custom Name')
    expect(monsterInspectLabel('rat', 1, 3)).toBe('查看老鼠（2/3）')
    const member = { kind: 'monster', x: 4, y: 5, tile: 20, damage: 'heavily_damaged', attitude: 'friendly', statusIcons: [
      { tile: 1, ox: 0, oy: 0 }, { tile: 2, ox: 0, oy: 0, square: true },
    ] } as const
    const details = () => monsterPickerDetails({ ...member, statusIcons: [...member.statusIcons] }, id => id === 1 ? 'POISON' : 'BLIND')
    expect(details()).toBe('重伤 · 友好 · 中毒')
    await setLang('en')
    expect(monsterGroupLabel('quokka', 'quokkas', 3)).toBe('3 quokkas')
    expect(details()).toBe('Heavily wounded · Friendly · poisoned')
  })

  it('translates pet combat, dismount, and water splash micro-lines', async () => {
    await setLang('zh')
    expect(gameMessageText('Your crocodile bites the orc warrior.', 0)).toBe('你的鳄鱼咬了兽人战士。')
    expect(gameMessageText('You dismount your crocodile.', 0)).toBe('你从你的鳄鱼身上下来。')
    expect(gameMessageText('Your crocodile misses the orc warrior.', 0)).toBe('你的鳄鱼没有击中兽人战士。')
    expect(gameMessageText('The crocodile splashes around in the water.', 0)).toBe('鳄鱼在水中扑腾。')
  })

  it('localizes monster spike and fulminant prism special-effect messages', async () => {
    await setLang('zh')
    expect(gameMessageText('The manticore flicks its tail.', 0)).toBe('蝎尾狮甩动尾巴。')
    expect(gameMessageText('The volley of spikes skewers you!', 0)).toBe('一阵尖刺射中你！')
    expect(gameMessageText('Barbed spikes become lodged in your body.', 0)).toBe('倒刺深深扎进你的身体。')
    expect(gameMessageText('<red>Your fulminant prism crackles loudly.</red>', 0))
      .toBe('<red>你的雷霆棱镜发出响亮的噼啪声。</red>')
    expect(gameMessageText('The volley of spikes skewers you!', 32)).toBe('The volley of spikes skewers you!')
  })

  it('localizes special-item acquirement rows with named egos and artefact properties', async () => {
    await setLang('zh')
    const rows = [
      'a - the +2 pair of gloves of Elitism {Regen+ Slay+3}',
      'b - a +4 bardiche of protection',
      'c - the fire staff of the Fox {rF+ rN+ Int+3 Stlth+ Fire}',
      'd - 880 gold pieces (you have 369 gold)',
    ]
    expect(rows.map(row => menuLabel(row, '', 'inventory'))).toEqual([
      'a - 一双精英主义的+2手套 {再生+ 屠戮+3}',
      'b - 防护的+4长柄斧',
      'c - 狐狸的火焰法杖 {火抗+ 负能抗+ 智力+3 潜行+ 火系}',
      'd - 880 枚金币（你现有 369 金币）',
    ])
  })

  it('localizes travel item-search rows while preserving keys, destinations, prices and duplicates', async () => {
    await setLang('zh')
    const rows = [
      'a - [carried] b - a +0 pair of boots (worn)',
      'b - [Lair:2] a +1 pair of boots of flying',
      'c - [Lair:2] a pair of boots (1 further duplicate)',
      'd - [D:4] a +0 pair of boots of rampaging (138 gold)',
    ]
    expect(rows.map(row => menuLabel(row, '4 matches : travel', 'travel'))).toEqual([
      'a - [身上] b - 一双+0靴子（已穿戴）',
      'b - [兽巢:2] 一双飞行的+1靴子',
      'c - [兽巢:2] 一双靴子（另有 1 件重复物品）',
      'd - [地牢:4] 一双横冲直撞的+0靴子（138 金币）',
    ])
    expect(menuLabel('<green>b - [Lair:2] a +1 pair of boots of flying</green>', '4 matches : travel', 'travel'))
      .toBe('<green>b - [兽巢:2] 一双飞行的+1靴子</green>')
  })

  it('localizes triggered divine effects in both the live log and its history', async () => {
    await setLang('zh')
    const lines = [
      ['Qazlal strips away your elemental protection.', '夺去了你的元素防护。'],
      ['The Shining One blasts you with cleansing flame!', '以净化烈焰轰击你！'],
      ['You feel overwhelmed by the shadows around you.', '你感到自己快要被周围的阴影吞没。'],
    ]
    for (const [english, chinese] of lines) {
      const raw = `<red>${english}</red>`
      for (const shown of [gameMessageText(raw, 0), translateMessageHistory(raw)]) {
        expect(shown).toContain(chinese)
        expect(shown).not.toContain(english)
      }
    }
  })

  it('localizes the readied spell name on its touch action button', async () => {
    await setLang('zh')
    const { touchShot } = await import('../src/bindings')
    expect(touchShot('Cast: Magic Dart', undefined).label).toBe('魔法飞弹')
  })

  it('localizes a readied wand in the evocables and inventory menus', async () => {
    const wand = '<white>g</white> - <yellow>a wand of quicksilver</yellow> <lightgrey>(8)</lightgrey> <darkgrey>(quivered)</darkgrey>'
    await setLang('zh')
    expect(menuLabel(wand, 'Evoke which item?', 'use_item')).toBe('<white>g</white> - <yellow>水银魔杖</yellow> <lightgrey>(8)</lightgrey> <darkgrey>（已预备）</darkgrey>')
    expect(menuLabel('g - a wand of quicksilver (8) (quivered)', 'Evoke which item?', 'use_item')).toBe('g - 水银魔杖 (8) （已预备）')
    expect(menuLabel('b - 12 stones (quivered)', '', 'inventory')).toBe('b - 石头×12 （已预备）')
    await setLang('en')
    expect(menuLabel(wand, 'Evoke which item?', 'use_item')).toBe(wand)
  })

  it('localizes the complete shop confirmation with the original costs and keys', async () => {
    const text = 'Purchase items for 72 gold?  (y/N)\nYou have 102 gold pieces. After the purchase, you will have 30 gold pieces.\n[Esc] exit     [!] buy|examine items     [a-g] mark item for purchase\n[/] sort (type)     [Enter] buy marked items     [A-G] put item on shopping list'
    await setLang('zh')
    expect(promptText(text)).toBe('花费 72 金币购买所选物品吗？  (y/N)\n你现有 102 枚金币。 购买后还剩 30 枚金币。\n[Esc] 退出　[!] 购买|查看物品　[a-g] 标记购买\n[/] 排序（类型）　[Enter] 购买已标记物品　[A-G] 加入购物清单')
    await setLang('en')
    expect(promptText(text)).toBe(text)
  })

  it('shows eel prose and an aligned damage table with the engine values', async () => {
    await setLang('zh')
    const table = '        Skill     HP     Jolt damage\n-------------------------------------\nMin     12        +0%    1d25\nMax     20        +0%    1d44\nCur     <red>0.0</red>       -90%   1d1'
    const detail = 'A strange sea fossil.\n\n' + table + '\n\nYour skill:   0.0; use <white>(s)</white> to set 12.0 as a target for Shapeshifting.'
    const shown = describeDisplay('describe-item', 'c - eel talisman', detail).body
    expect(shown).toContain('电弧')
    expect(shown).not.toMatch(/\{\{|hand_names|Jolt damage|Your skill/)
    expect(shown).toMatch(/\(s\).*12\.0/)
    expect(consoleHtml(shown)).toMatch(/<th>电击伤害<\/th>[\s\S]*<td>1d25<\/td>[\s\S]*<td><span class="fg\d+">0\.0<\/span><\/td>/)
    const ring = 'A ring that improves the wearer’s ability to avoid attacks.\n\n<yellow>It affects your evasion (+5).</yellow>'
    expect(describeDisplay('describe-item', 'g - a +5 ring of evasion', ring).body).toContain('<yellow>闪避修正（+5）。</yellow>')
  })
  it('translates post-identification inventory messages without changing slot letters or colours', async () => {
    const old = 'o -> <magenta>L - a potion of lignification</magenta>'
    const haste = 'n -> <yellow>h - a potion of haste</yellow>'
    await setLang('zh')
    expect(gameMessageText(old, 0)).toBe('o -> <magenta>L - 木化药水</magenta>')
    expect(gameMessageText(haste, 0)).toBe('n -> <yellow>h - 加速药水</yellow>')
    expect(gameMessageText(old, 32)).toBe(old)
    await setLang('en')
    expect(gameMessageText(old, 0)).toBe(old)
  })
  it('keeps shop metadata, unidentified labels, and the literal spell search intact', async () => {
    const stock = '<red>b $ </red><lightgrey>[Orc:2]  23 gold  a scroll labelled IBITAO DEOCH (unknown) (owned: 2)</lightgrey>'
    const footer = 'Matches: <w>read|buy</w>\n[<w>Ctrl-F</w>] search'
    const purchase = 'Purchase items in shopping list for 23 gold? This will use your shop voucher. (y/N)'
    await setLang('zh')
    expect(menuLabel(stock, '', 'shop')).toMatch(/^<red>b \$ <\/red><lightgrey>\[[^\]]+:2\]  23 金币 {2}.*IBITAO DEOCH.*（未鉴定）.*（已有 2 件）<\/lightgrey>$/)
    expect(tMore(footer)).toBe('匹配：<w>read|buy</w>\n[<w>Ctrl-F</w>] 搜索')
    expect(promptText(purchase)).toBe('花费 23 金币购买购物清单中的物品吗？这将使用购物券。 (y/N)')
    await setLang('en')
    expect(menuLabel(stock, '', 'shop')).toBe(stock)
    expect(tMore(footer)).toBe(footer)
    expect(promptText(purchase)).toBe(purchase)
  })
  it('fits full-width characters in a coloured grid without splitting them', () => {
    const row = [{ text: '护甲:7', fg: 6 }]
    expect(rowLength(row)).toBe(6)
    expect(cutRow(row, 3)).toEqual([{ text: '护', fg: 6 }])
    expect(wrapRow(row, 4)).toEqual([[{ text: '护甲', fg: 6 }], [{ text: ':7', fg: 6 }]])
  })

  it('localizes offline state and stock version names without rewriting fork names', async () => {
    await setLang('zh')
    expect(shellText('Play Offline')).toBe('离线游玩')
    expect(shellText('Downloading 61%')).toBe('正在下载 61%')
    expect(offlineState('Stable', true, '0.34.1')).toBe('稳定版 · 离线已就绪 · 0.34.1')
    expect(gameChoice('Play HellCrawl')).toBe('游玩 HellCrawl')
    expect(gameChoice('Continue DCSS trunk')).toBe('继续 DCSS 开发版')
  })

  it('localizes touch panel editor labels while preserving their English source', async () => {
    const labels = [
      'Character panel preview', 'Message log preview', 'Preview spell bar', 'Portrait preview',
      'Sample character', 'Hold and drag a panel onto another to swap their positions. With a keyboard, press Enter on each panel.',
      'Spell bar preview', 'Panel area width', 'Stacked', 'Columns', 'Rows', 'Two-panel column',
      'Full-width row', 'Panel layout', 'Text size', 'Panel width', 'Panel height', 'Width is a share of its column. Height is in text rows.',
      'Percentage of the message log’s column', 'Panel settings', 'Character panel', 'Compact character panel', 'Message log',
      'Top row', 'Bottom row', 'Fits 3 rows on this screen.', 'Fits 4 lines at this scale.',
      'Export Stable save', 'Export Trunk save', 'Import save file',
    ]
    await setLang('zh')
    for (const label of labels) expect(shellText(label), label).not.toBe(label)
    await setLang('en')
    for (const label of labels) expect(shellText(label)).toBe(label)
  })

  it('keeps mutation keys, colours, and raw payload; English restores the original display', async () => {
    const payload = Object.freeze({ title: 'Camouflage (level 1/3)', body:
      'Your skin changes colour to match your surroundings. Each level of this mutation provides Stealth+.\n\nCategory: [<darkgrey>Substance</darkgrey>]' })
    const row = 'a - <lightgrey>Your skin changes colour to match your surroundings (Stealth+).</lightgrey>'
    await setLang('zh')
    expect(describeDisplay('describe-generic', payload.title, payload.body)).toMatchObject({ title: '伪装（等级 1/3）' })
    expect(describeDisplay('describe-generic', payload.title, payload.body).body).toContain('<darkgrey>物质</darkgrey>')
    expect(menuLabel(row, 'Innate Abilities, Weirdness & Mutations', undefined)).toMatch(/^a - <lightgrey>你的皮肤/)
    await setLang('en')
    expect(describeDisplay('describe-generic', payload.title, payload.body)).toEqual(payload)
    expect(menuLabel(row, 'Innate Abilities, Weirdness & Mutations', undefined)).toBe(row)
  })

  it('retains colour switches, launcher messages, and untyped source strings', async () => {
    const line = '<red>You feel a surge of power!<lightgrey>'
    const mixed = '<red>You feel a <green>surge of power!<lightgrey>'
    await setLang('zh')
    expect(gameMessageText(line, 0)).toMatch(/^<red>[^<>]*\p{Script=Han}[^<>]*<lightgrey>$/u)
    expect(gameMessageText(mixed, 0)).toBe(mixed)
    expect(gameMessageText(line, 32)).toBe(line)
    expect(gameMessageText(line)).toBe(line)
    await setLang('en')
    expect(gameMessageText(line, 0)).toBe(line)
  })

  it('shows the same translations in history, without changing row count, prefix or colour', async () => {
    const raw = '<darkgrey>_<red>You feel a surge of power!<lightgrey>\n <cyan>Press: ? - help, Dir - move target<lightgrey>'
    await setLang('zh')
    const [first, second] = translateMessageHistory(raw).split('\n')
    expect(first).toMatch(/^<darkgrey>_<red>\p{Script=Han}+.*<lightgrey>$/u)
    expect(second).toBe(' <cyan>按键：? - 帮助，方向键 - 移动准星<lightgrey>')
    await setLang('en')
    expect(translateMessageHistory(raw)).toBe(raw)
  })

  it('translates constriction and invisible threats in live messages and history', async () => {
    await setLang('zh')
    const cases = [
      ['The invisible Erica grabs your quokka. Your quokka is constricted.',
        '隐形的艾丽卡抓住了你的短尾矮袋鼠。 你的短尾矮袋鼠被缠住了。'],
      ['The invisible <red>Erica</red> grabs <white>your quokka</white>.',
        '隐形的<red>艾丽卡</red>抓住了<white>你的短尾矮袋鼠</white>。'],
      ['<red>Something grabs your seismosaurus egg.<lightgrey> Your seismosaurus egg is constricted.',
        '<red>某个东西抓住了你的地震龙蛋。<lightgrey> 你的地震龙蛋被缠住了。'],
      ['Something breaks free of the invisible Erica!', '某个东西挣脱了隐形的艾丽卡的束缚！'],
      ['<red>The invisible Erica is probably nearby! (Press <white>*t</white> to temporarily disregard this.)</red>',
        '<red>隐形的艾丽卡可能就在附近！（按 <white>*t</white> 暂时忽略此警告。）</red>'],
      ['You are being constricted by the invisible Erica.', '你被隐形的艾丽卡缠住了。'],
      ['Your Sir Rook is constricted!', '你的Sir Rook被缠住了！'],
      ['There are probably monsters nearby! (Press *t to temporarily disregard this.)',
        '附近可能有怪物！（按 *t 暂时忽略此警告。）'],
    ] as const
    for (const [raw, expected] of cases) {
      expect(gameMessageText(raw, 0)).toBe(expected)
      expect(gameMessageText(raw, 25)).toBe(raw)
    }
    const history = cases.map(([raw]) => `<darkgrey>_${raw}`).join('\n')
    expect(translateMessageHistory(history)).toBe(cases.map(([, shown]) => `<darkgrey>_${shown}`).join('\n'))
    await setLang('en')
    expect(translateMessageHistory(history)).toBe(history)
  })

  it('keeps the highlighted health and original hit chance in targeting copy', async () => {
    const raw = '<cyan>Aim: <lightgrey>an iron dragon (<yellow>moderately wounded<lightgrey>, 91% to hit)<lightgrey>'
    await setLang('zh')
    const shown = gameMessageText(raw, 2)
    expect(shown).toMatch(/^<cyan>瞄准： <lightgrey>[^<]+（<yellow>[^<]+<lightgrey>，命中率 91%）<lightgrey>$/u)
    expect(shown).not.toContain('wounded')
    const equipped = '<cyan>Aim: <lightgrey>an orc wizard, wielding a +0 dagger (silenced, <yellow>almost dead<lightgrey>, 100% to hit)<lightgrey>'
    const equippedShown = gameMessageText(equipped, 2)
    expect(equippedShown).toMatch(/手持.*（沉默，<yellow>濒死<lightgrey>，命中率 100%）/u)
    expect(equippedShown.replace(/<[^>]+>/g, '')).not.toMatch(/[A-Za-z]/)
  })

  it('translates projectile events while retaining the target name and colour runs', async () => {
    const raw = '<lightgrey>You shoot a slug.<lightgrey> <darkgrey>The slug completely misses Tatacsir.<lightgrey>'
    await setLang('zh')
    expect(gameMessageText(raw, 0)).toBe('<lightgrey>你射出一枚弹丸。<lightgrey> <darkgrey>弹丸完全没能击中Tatacsir。<lightgrey>')
    expect(gameMessageText('The slug hits the elephant but does no damage.', 0)).toBe('弹丸击中了大象，但没有造成伤害。')
    await setLang('en')
    expect(gameMessageText(raw, 0)).toBe(raw)
  })

  it('renders a generated scroll label without identifying it or changing its colour', async () => {
    const raw = '<lightgrey>Found <lightblue>a scroll labelled IBITAO DEOCH<lightgrey>.'
    await setLang('zh')
    expect(gameMessageText(raw, 21)).toBe('<lightgrey>发现了<lightblue>标签为「IBITAO DEOCH」的卷轴<lightgrey>。')
    await setLang('en')
    expect(gameMessageText(raw, 21)).toBe(raw)
  })

  it('preserves the highlighted keys in the altar conversion hint', async () => {
    const hint = '<lightgrey>(press <white>Y<lightgrey> on the <white>a<lightgrey>bility menu to convert to Beogh)'
    await setLang('zh')
    expect(gameMessageText(hint, 0)).toBe('<lightgrey>（按 <white>Y<lightgrey> 改信贝奥格，需先打开能力菜单（<white>a<lightgrey>））')
    await setLang('en')
    expect(gameMessageText(hint, 0)).toBe(hint)
  })

  it('translates the single-action aiming legend without changing its colour tags', async () => {
    const raw = 'Press: <white>?</white> - help, <white>Q</white> - select action\n<cyan>Shift-Dir - straight line</cyan>'
    await setLang('zh')
    expect(gameMessageText(raw, 0)).toBe('按键：<white>?</white> - 帮助，<white>Q</white> - 选择动作\n<cyan>Shift + 方向键 - 直线瞄准</cyan>')
    const remapped = 'Press: ? - help, <white>F2</white> - select action, <white>[</white> or <white>]</white> - cycle\nDir - look around, f - activate'
    expect(gameMessageText(remapped, 0)).toBe('按键：? - 帮助，<white>F2</white> - 选择动作，<white>[</white> 或 <white>]</white> - 切换\n方向键 - 环顾，f - 激活')
    await setLang('en')
    expect(gameMessageText(raw, 0)).toBe(raw)
  })

  it('preserves a new character name, colours and menu shortcuts in both languages', async () => {
    const title = '<brown>Welcome, Wayfarer the Human.</brown><yellow> Please select your background.</yellow>'
    const choice = '<white>+</white> - <lightgrey>Recommended background</lightgrey>'
    await setLang('zh')
    expect(newgameTitle(title)).toBe('<brown>欢迎，Wayfarer（人类）。</brown><yellow> 请选择你的职业。</yellow>')
    expect(choiceLabel(choice)).toBe('<white>+</white> - <lightgrey>推荐职业</lightgrey>')
    await setLang('en')
    expect(newgameTitle(title)).toBe(title)
    expect(choiceLabel(choice)).toBe(choice)
  })

  it('retains floor counts and waypoint destinations in exploration messages', async () => {
    const fall = 'You fall into a shaft and drop 1 floor!'
    const sucked = 'You are sucked into a shaft and drop 3 floors!'
    const waypoint = 'Waypoint 2 re-assigned from Dungeon:2 to Dungeon:3.'
    await setLang('zh')
    expect(gameMessageText(fall, 0)).toBe('你掉进竖井，坠落了 1 层！')
    expect(gameMessageText(sucked, 0)).toBe('你被吸进竖井，坠落了 3 层！')
    expect(gameMessageText(waypoint, 0)).toBe('航点 2 已从地牢:2移至地牢:3。')
    expect(gameMessageText('Welcome back to the Dungeon!', 0)).toBe('欢迎回到地牢！')
    expect(gameMessageText('Found two stairs.', 0)).toBe('发现了2 段楼梯。')
    expect(gameMessageText('<lightgrey>Found <white>two stairs<lightgrey>.', 0)).toBe('<lightgrey>发现了<white>2 段楼梯<lightgrey>。')
    const options = '<lightgrey>Options read from "/rc/init.txt".</lightgrey>'
    expect(gameMessageText(options, 0)).toBe('<lightgrey>已从「/rc/init.txt」读取设置。</lightgrey>')
    expect(gameMessageText(options, 32)).toBe(options)
    await setLang('en')
    expect(gameMessageText(waypoint, 0)).toBe(waypoint)
  })

  it('localizes automatic exploration status and item-detail metadata', async () => {
    await setLang('zh')
    expect(gameMessageText('Partly explored, cannot reach some places, items.', 0)).toBe('探索未完成：有些地方无法到达，有物品未拾取。')
    expect(gameMessageText("Partly explored, can't reach some places, items.", 0)).toBe('探索未完成：有些地方无法到达，有物品未拾取。')
    expect(gameMessageText('Sigmund begins carving another notch in his scythe.', 0)).toBe('西格蒙德开始在他的镰刀上再刻一道记号。')
    await setLang('en')
  })

  it('retains portal depth and raw confirmation keys across languages', async () => {
    const raw = 'If you enter this portal you could be pulled as deep as Abyss:3 and might not be able to return immediately. Continue? (y/N)'
    await setLang('zh')
    expect(promptText(raw)).toBe('进入这扇传送门后，你可能被拉到深渊第 3 层，也可能无法立即返回。继续吗？ (y/N)')
    await setLang('en')
    expect(promptText(raw)).toBe(raw)
  })

  it('retains spell levels and the library warning in spell confirmations', async () => {
    const learn = 'Memorise Blink, consuming 2 spell levels and leaving 1? (y/N)'
    const forget = 'Forget Blink, freeing 2 spell levels for a total of 3? This spell is not in your library! (y/N)'
    await setLang('zh')
    expect(promptText(learn)).toMatch(/^要记忆「\p{Script=Han}+」吗？将消耗 2 个法术等级，剩余 1 个。 \(y\/N\)$/u)
    expect(promptText(forget)).toMatch(/^要遗忘「\p{Script=Han}+」吗？将腾出 2 个法术等级，届时共有 3 个。你的法术库里没有这个法术！ \(y\/N\)$/u)
    await setLang('en')
    expect(promptText(learn)).toBe(learn)
    expect(promptText(forget)).toBe(forget)
  })

  it('translates possessive spell names in confirmation prompts and preserves the answer keys', async () => {
    await setLang('zh')
    const raw = "Memorise Eringya's Surprising Crocodile, consuming 4 spell levels and leaving 5?"
    expect(promptText(raw + ' (y/N)'))
      .toBe('要记忆「埃林吉亚之意外鳄鱼」吗？将消耗 4 个法术等级，剩余 5 个。 (y/N)')
    expect(menuTitle(raw, 'prompt')).toBe('要记忆「埃林吉亚之意外鳄鱼」吗？将消耗 4 个法术等级，剩余 5 个。')
  })

  it.each([
    ['Vampire', 'Human', '吸血鬼', '人类'],
    ['Lava Orc', 'Mountain Dwarf', '熔岩兽人', '山矮人'],
    ['Armataur', 'Gale Centaur', '甲尾人', '疾风半人马'],
  ])('preserves the confirmation keys when converting a %s save to %s', async (from, to, fromZh, toZh) => {
    const raw = `This ${from} save game cannot be loaded as-is. If you load it now,\nyour character will be converted to a ${to}. Continue? (y/N)`
    await setLang('zh')
    expect(promptText(raw)).toBe(`这份${fromZh}存档无法直接加载。现在加载会将你的角色转换为${toZh}。继续吗？ (y/N)`)
    await setLang('en')
    expect(promptText(raw)).toBe(raw)
  })

  it('translates gameplay terms but leaves player-chosen names unchanged', async () => {
    const ghost = "The slug hits Wayfarer's ghost but does no damage."
    const namedHit = 'Tatacsir hits you but does no damage!!'
    await setLang('zh')
    expect(gameMessageText(ghost, 0)).toBe('弹丸击中了Wayfarer的幽魂，但没有造成伤害。')
    expect(gameMessageText(namedHit, 0)).toMatch(/^Tatacsir[^A-Za-z]*你，但没有造成伤害！！$/u)
    expect(gameMessageText('Throw: 17 darts (poison)', 2)).toBe('投掷：淬毒飞镖 ×17')
    expect(gameMessageText('A staircase back to the Lair.', 2)).toBe('回到兽巢的楼梯。')
    await setLang('en')
    expect(gameMessageText(ghost, 0)).toBe(ghost)
    expect(gameMessageText(namedHit, 0)).toBe(namedHit)
  })

  it('preserves both skill shortcuts and display-cell positions and leaves prompt keys visible', async () => {
    const raw = '  <span class="fg8">a - Fighting         0.0   </span><span class="fg15">-2    </span><span class="fg7">f + Spellcasting     3.4</span>'
    const keys = scrapeCrt('skills', [raw])
    await setLang('zh')
    const display = skillLine(raw, keys)
    const text = crtPlainText(display)
    expect(text).toMatch(/a - \p{Script=Han}+.*f \+ \p{Script=Han}+/u)
    expect(rowLength([{ text: text.slice(0, text.indexOf('f +')) }])).toBe(keys[1].col)
    const maces = '<span class="fg8">b - Maces &amp; Flails  0.0</span>'
    const maceDisplay = skillLine(maces, scrapeCrt('skills', [maces]))
    expect(maceDisplay).toContain('<span class="fg8">锤与链枷</span>')
    expect(rowLength([{ text: crtPlainText(maceDisplay) }])).toBe(crtPlainText(maces).length)
    const hexes = '<span class="fg8">j - Hexes           4.2</span>'
    const hexKeys = scrapeCrt('skills', [hexes])
    const localizedHexes = crtPlainText(skillLine(hexes, hexKeys))
    expect(localizedHexes).toContain('j - 诅咒系')
    expect(localizedHexes).toContain('4.2')
    expect(rowLength([{ text: localizedHexes.slice(0, localizedHexes.indexOf('4.2')) }])).toBe(hexKeys[0].col + 20)
    const cast = '<lightgrey>Select a spell to cast</lightgrey>   [<w>?</w>] help'
    expect(tMore(cast)).toBe('<lightgrey>选择要施放的法术</lightgrey>   [<w>?</w>] 帮助')
    const help = 'Skills enhanced by Heroism and cross-training are in <span class="fg2">green</span>. Skills reduced by jademantle form are in <span class="fg5">magenta</span>.'
    expect(crtPlainText(skillLine(help, []))).toBe('受英雄气概、交叉训练增强的技能以绿色显示。受翡翠披甲形态削弱的技能以品红色显示。')
    expect(promptText('Really attack? (y/N)')).toBe('确定要攻击吗？ (y/N)')
    expect(promptText('Really target yourself? (y/N)')).toBe('确定要以自己为目标吗？ (y/N)')
    expect(promptText('Press: ? - help, v - describe, . - travel, g - get item')).toBe('按键：? - 帮助，v - 描述，. - 前往，g - 拾取物品')
  })
})
