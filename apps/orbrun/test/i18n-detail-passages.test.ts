import { afterEach, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { loadDescript } from '../src/i18n/describe'
import { describeDisplay, displayProse } from '../src/i18n/game-display'
import samples from './fixtures/describes.json'

afterEach(() => setLang('en'))

it('distinguishes spell versions and keeps live notes after multi-paragraph prose', async () => {
  await setLang('zh')
  await loadDescript()
  const show = (body: string) => describeDisplay('describe-spell', 'Invisibility', body).body
  const source = 'Turns the caster invisible and randomly displaces them a short distance away.\n\nWhile an enemy is invisible to you, your accuracy against them is reduced and\nyou suffer a major penalty to your evasion and ability to block any attacks they make against you.'
  expect(show('Turns the caster invisible.')).not.toContain('随机移')
  for (const suffix of ['', '\nLevel: 6        School: Hexes        Fail: 22%']) {
    const shown = show(source + '\n\n<yellow>17/24</yellow>' + suffix)
    expect(shown.match(/随机移/g)).toHaveLength(1)
    expect(shown).not.toContain('While an enemy')
    expect(shown).toContain('<yellow>17/24</yellow>')
    if (suffix) expect(shown).toContain('失败率：22%')
  }
})

it('keeps live stats and spell slots while localizing both engines’ wrapped detail passages', async () => {
  await setLang('zh')
  for (const d of samples) {
    const fields = d.fields as { body?: string; desc?: string }
    const raw = fields.body || fields.desc || ''
    if (!raw) continue
    const shown = displayProse(describeDisplay(d.type, '', raw).body)
    expect(shown, d.id).not.toMatch(/Nought can Deform|While we were at grips|Nebuchadnezzar|Wie die Mächtigen|A jagged cluster|A miniature, desiccated|You have horns on your head|\bnone\b|Trigger chance:|Bite speed:/)
    expect(shown.match(/SPELLSET_PLACEHOLDER/g), d.id).toEqual(raw.match(/SPELLSET_PLACEHOLDER/g))
    if (d.id === 'mutation-horns') expect(shown).toMatch(/35%[\s\S]*11[\s\S]*身体构造/)
    if (d.id === 'talisman-maw') expect(shown).toContain('15 aut')
  }
})
