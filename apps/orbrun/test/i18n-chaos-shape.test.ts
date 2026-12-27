import { expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { describeDisplay } from '../src/i18n/game-display'

it('uses shared chaos lore under variable form names and retains live stats', async () => {
  const lore = "A scintillating and ever-changing prism of pure chaos that resonates with its\npartner's actions.\n\nEach time its partner performs a melee attack, it will launch a barrage of\nchaotic energy at a random enemy and change its form. After doing this several\ntimes, it will become fully charged and stop resonating with attacks.\n\nIf its partner casts a spell in this state, it will violently release its stored\npower with an effect that scales to the level of spell used:\n\n Level 1-4: Blast 3 random enemies with chaos.\\n\nLevel 5-7: Blast 5 random enemies with chaos and create shooting stars.\\n\nLevel 8-9: Blast 7 random enemies with chaos explosions and create even more shooting stars."
  await setLang('zh')
  try {
    for (const name of ['A battledodecahedron.', 'A battlecube.', 'A battleoctahedron.']) {
      const view = describeDisplay('describe-monster', name, lore.replaceAll('\\n', '') + '\n\nMax HP: ~37')
      expect(view.title).toMatch(/战斗/)
      expect(view.body).not.toMatch(/Level|partner|chaos|shooting stars/)
      expect(view.body).toMatch(/3 名[\s\S]*5 名[\s\S]*7 名[\s\S]*37/)
    }
  } finally { await setLang('en') }
})
