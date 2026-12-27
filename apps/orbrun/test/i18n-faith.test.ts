import { afterEach, expect, it } from 'vitest'
import { setLang, t } from '../src/i18n'
import { describeDisplay, godLine, godCost, godProse, powerRows } from '../src/i18n/game-display'
import { gameMessageText } from '../src/i18n/messages'
import { translateStatusLight, translateStatusTooltip, translateXomLight } from '../src/i18n/status'
import samples from './fixtures/describes.json'

afterEach(() => setLang('en'))

it('keeps trunk transaction amounts and binding targets in game messages', async () => {
  await setLang('zh')
  expect(t('Gozag exacts a cancellation fee of 127 gold.')).toContain('127 枚金币')
  expect(t("You bind Zura in chains and feel the brush of Ashenzari's sight against your mind.")).toContain('Zura')
  expect(t('Purchase which blessing?')).toContain('购买')
  expect(t('You grip the centipede bauble in your tentacle and it winds around your tentacle and fuses with it.')).toContain('触手')
  expect(t('Divine Alms')).toBe('神圣施济')
})

it('keeps stable Xom rules distinct from the trunk rework and preserves appended rules', async () => {
  await setLang('zh')
  const stable = 'To worship Xom is to live riskily. In a good mood Xom may shower worshippers with gifts.'
  const trunk = "Mortals who attract Xom's interest through their devotion will be granted powerful chaos blessings."
  const extra = "Xom's powers are not affected by the Invocations skill."
  expect(godProse('Xom', 'powers', stable)).not.toContain('星标')
  expect(godProse('Xom', 'powers', `${trunk}\n\n${extra}`)).toMatch(/星标[\s\S]*踏法[\s\S]*不受祈祷技能影响/)
  expect(godLine('<white>A plaything of Xom.</white>')).toBe('<white>佐姆的玩物。</white>')
  await setLang('en')
  expect(godProse('Xom', 'powers', trunk)).toBe(trunk)
})

it('localizes Xom combat messages without dropping spell highlights, counts or unknown names', async () => {
  await setLang('zh')
  const show = (s: string) => gameMessageText(s, 0)
  expect(show('<magenta>Xom</magenta> grants you chaotic knowledge of <lightblue>Magic Dart</lightblue>.'))
    .toBe(`<magenta>佐姆</magenta>赐予你关于「<lightblue>${t('Magic Dart')}</lightblue>」的混沌知识。`)
  expect(show('Xom grants you <yellow>three</yellow> devoted guardians.')).toBe('佐姆赐给你<yellow>三</yellow>名忠心的守卫。')
  expect(show('Xom returns <cyan>Gribble</cyan> to life.')).toBe('佐姆让<cyan>Gribble</cyan>复活了。')
  expect(show('Your divinely inspired misunderstanding of Magic Dart fades.')).toContain('」的误解消散了。')
  expect(show('Xom locks all of the stairs on the floor! (Kill monsters to unlock them again.)')).toContain('击杀怪物可解除封锁')
})

it('retains the live contamination warning and spellset in the Eisegesis detail', async () => {
  await setLang('zh')
  const detail = describeDisplay('describe-ability', 'Chaos Eisegesis', [
    'Harnesses raw chaos (and tempts fate) to cast the following spell without risk\nof failure:',
    '', 'SPELLSET_PLACEHOLDER', '', 'Using this now could inflict up to 17% magic contamination.',
    '', 'This ability costs:', 'Magic contamination',
  ].join('\n'))
  expect(detail.title).toBe('混沌释经')
  expect(detail.body).toMatch(/施法不会失败[\s\S]*SPELLSET_PLACEHOLDER[\s\S]*17% 的魔法污染/)
  expect(detail.body).not.toMatch(/Harnesses|This ability costs|Magic contamination/)
})

it('keeps the colour of a live Xom bonus after localizing a rainbow HUD label', async () => {
  await setLang('zh')
  const light = [...'Troupe'].map((text, fg) => ({ text, fg })).concat({ text: ' (+3)', fg: 9 })
  const shown = translateXomLight(light)
  expect(shown.map(span => span.text).join('')).toBe('傀儡剧团 (+3)')
  expect(shown.at(-1)).toBe(light.at(-1))
  expect(translateStatusLight('Lock (14)')).toBe('楼梯封锁（14）')
  expect(translateStatusTooltip('blessing of spellstride (Magic Dart)')).toBe(`踏法祝福（${t('Magic Dart')}）`)
})

it('keeps the last divine power, live modifiers and inactive costs without a trailing newline', async () => {
  await setLang('zh')
  const data = samples.find(d => d.id === 'god-okawaru')!.fields as { powers_list: string }
  const rows = powerRows(data.powers_list.trimEnd())
  expect(rows).toHaveLength(7)
  expect(rows[1].inactive).toBe(true)
  expect(godCost(rows[1].cost)).toContain('虔诚-')
  expect(rows.map(row => godLine(row.label)).join('')).not.toMatch(/You can|Okawaru/)
  const extra = powerRows('Cheibriados supports your attributes. (+12)\nGodly wrath is upon you!')
  expect(godLine(extra[0].label)).toContain('+12')
  expect(godLine(extra[1].label)).toContain('神罚')
})

it('preserves coloured names, amounts and direction of changes', async () => {
  await setLang('zh')
  const show = (s: string) => gameMessageText(s, 0)
  expect(show('You pray to <yellow>the Shining One</yellow>.')).toBe('你向<yellow>' + t('the Shining One') + '</yellow>祈祷。')
  expect(show('You lose <red>14</red> piety!')).toBe('你失去了<red>14</red>点虔诚！')
  expect(show('You can no longer enter into single combat with a foe.')).toContain('无法')
  expect(show('You can once again enter into single combat with a foe.')).toContain('又可以')
  expect(show('<cyan>Zin</cyan> is mollified.')).toBe('<cyan>' + t('Zin') + '</cyan>的怒火已经平息。')
})
