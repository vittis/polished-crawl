// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { gameMessageText, translateMessageHistory } from '../src/i18n/messages'
import { promptText } from '../src/i18n/prompts'

afterEach(() => setLang('en'))

it('keeps the original slot and failure percentage highlighted across different WebTiles colour runs', async () => {
  await setLang('zh')
  const casting = 'Casting: <white>Magic Dart</white> (dangerous; <red>17%</red> risk of failure)'
  expect(gameMessageText(casting, 0)).toMatch(/^施法：\s*<white>[^a-z]+<\/white>\s*（危险；<red>17%<\/red> 失败率）$/)
  const firing = 'Fire: <white>k)</white> <green>a stone</green>'
  expect(gameMessageText(firing, 0)).toMatch(/^射击： <white>k\)<\/white> <green>[^a-z]+<\/green>$/)
  expect(gameMessageText(casting, 32)).toBe(casting)
  await setLang('en')
  expect(gameMessageText(firing, 0)).toBe(firing)
})

it('keeps unknown messages and distinguishes zero damage in both live and replay text', async () => {
  await setLang('zh')
  const line = 'The blast of poison engulfs you but does no damage.'
  expect(gameMessageText(line, 0)).toBe('毒气冲击吞没了你，但没有造成伤害。')
  expect(translateMessageHistory('_' + line)).toBe('_毒气冲击吞没了你，但没有造成伤害。')
  expect(gameMessageText('The blast of poison engulfs you!', 0)).toBe('毒气冲击吞没了你！')
  expect(gameMessageText('Unrecognised event. ' + line, 0)).toBe('Unrecognised event. 毒气冲击吞没了你，但没有造成伤害。')
  expect(promptText('How many to drop? (max: 23)')).toContain('最多 23')
})
