import { expect } from '@playwright/test'
import { cm, MenuFlag, MouseMode } from '../../packages/webtiles/src/protocol'
import { smoke, test } from './fixtures'
import skills from '../../apps/orbrun/test/fixtures/skills-crt.json' with { type: 'json' }

for (const touch of [false, true]) {
  test.describe(touch ? 'Chinese portrait' : 'Chinese desktop', () => {
    test.use({ appLanguage: 'zh', ...(touch ? { viewport: { width: 390, height: 735 }, isMobile: true, hasTouch: true } : {}) })

    test('opens settings from the translated home menu', smoke, async ({ page }) => {
      await page.goto('/')
      const closeNews = page.getByRole('button', { name: '关闭更新内容' })
      const home = page.getByRole('navigation', { name: '主菜单' })
      await expect(home.or(closeNews)).toBeVisible()
      if (await closeNews.isVisible()) await closeNews.click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await expect(page.getByRole('textbox', { name: '用户名' })).toBeVisible()
      await expect(home.getByRole('button', { name: '离线游玩' })).toBeVisible()
      await expect(home.getByRole('button', { name: /开始游戏/ })).toBeVisible()
      await page.screenshot({ path: test.info().outputPath('home.png') })
      await home.getByRole('button', { name: '设置' }).click()
      await expect(page.getByRole('heading', { name: '设置' })).toBeVisible()
      await expect(page.getByRole('navigation', { name: '设置' }).getByText('界面', { exact: true })).toBeVisible()
      if (touch) {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('body')!).getPropertyValue('--cjk-sans'))).toContain('HarmonyOS Sans SC')
      }
      await page.getByRole('navigation', { name: '设置' }).getByText('画面', { exact: true }).click()
      const view = page.locator('.settings').filter({ hasText: '2.5D 透视' })
      await expect(view.getByText('动态光照', { exact: true })).toBeVisible()
      await expect(view.getByText('生命条位置', { exact: true })).toBeVisible()
      await expect(view.getByText('双指缩放', { exact: true })).toBeVisible()
    })

    if (touch) test('localizes the portrait dungeon HUD without clipping the touch controls', smoke, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 735 })
      await page.goto('/testbed/map-lifecycle.html?preview-touch&action-panel')
      const hud = page.locator('.hud')
      const deck = hud.locator('.command-deck')
      for (const caption of ['探索', '战斗', '技能', '地图', '装备', '等待']) {
        await expect(deck.getByRole('button', { name: caption, exact: true })).toBeInViewport({ ratio: 1 })
      }
      await expect(hud.locator('.monsters')).toContainText('地精')
      await expect(hud.locator('.monsters')).toContainText('蝙蝠')
      await expect(hud.locator('.messages > .line')).toContainText([
        '你向下攀爬。', '你遭遇了地精。', '地精怒吼！', '蝙蝠进入了视野。',
      ])
      await expect(hud.locator('.stats')).toContainText('投网×3')
      expect(await hud.locator('.stats .line').evaluateAll(lines => lines.filter(line => line.scrollWidth > line.clientWidth + 1).map(line => line.textContent))).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-weight').trim())).toBe('500')
      await page.screenshot({ path: test.info().outputPath('portrait-dungeon.png') })
    })

    if (touch) test('names mobile spell shortcuts in Chinese and casts with the original key', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch&spells')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(mode => {
        const fixture = window.__orbrunMapLifecycle
        fixture.showSpellbook()
        fixture.receive({ msg: 'close_menu' })
        fixture.receive({ msg: 'input_mode', mode })
      }, MouseMode.COMMAND)
      const rail = page.getByRole('group', { name: '法术快捷栏' })
      const spellbook = rail.getByRole('button', { name: '法术布局设置', exact: true })
      await expect(spellbook).toBeInViewport({ ratio: 1 })
      await rail.getByRole('button', { name: '狐火，失败率 4%', exact: true }).tap()
      const lastInput = () => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))
      await expect.poll(lastInput).toEqual({ msg: 'input', text: 'z' })
    })

    if (touch) test('searches localized touch layout actions without changing the key', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.getByRole('button', { name: '编辑触屏布局' }).tap()
      const editor = page.getByRole('dialog', { name: '编辑触屏布局' })
      await expect(editor.getByRole('option', { name: '近战' })).toHaveAttribute('value', 'Melee')
      const search = editor.getByRole('searchbox', { name: '搜索动作' })
      await search.fill('探索')
      const options = editor.locator('.layout-options')
      await expect(options.getByRole('button', { name: /探索/ }).first()).toBeVisible()
      await search.fill('explore')
      await expect(options.getByRole('button', { name: /探索/ }).first()).toBeVisible()
      await editor.getByRole('checkbox', { name: '显示所有操作' }).check()
      await search.fill('自动射击')
      const autofire = options.getByRole('button').filter({ hasText: '自动射击' }).filter({ has: page.locator('kbd').getByText('Shift+Tab', { exact: true }) })
      await expect(autofire).toBeVisible()
      await search.fill('旅行')
      await expect(options.getByRole('heading', { name: '旅行', exact: true })).toBeVisible()
      await expect(options.getByRole('button', { name: /上楼梯/ })).toBeVisible()
      await editor.getByRole('tab', { name: '调整尺寸' }).tap()
      await expect(editor.getByRole('checkbox', { name: '交换方向键区与动作区' })).toBeVisible()
      await editor.getByRole('button', { name: '关闭布局编辑器' }).tap()
      await expect(editor).toHaveCount(0)
    })

    if (touch) test('localizes the mobile shortcut drawer and finds Force attack in Chinese', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.getByRole('button', { name: '添加快捷按钮' }).tap()
      const picker = page.getByRole('dialog', { name: '添加快捷按钮' })
      await picker.getByRole('searchbox').fill('强制攻击')
      await expect(picker.getByRole('button', { name: '强制攻击' })).toBeVisible()
    })

    if (touch) test('translates the character, system and native game menus', smoke, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 735 })
      await page.goto('/testbed/map-lifecycle.html?mobile-hud')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.ready())
      await page.getByRole('button', { name: '打开系统菜单', exact: true }).tap()
      await expect(page.getByRole('tab', { name: '角色' })).toBeVisible()
      await expect(page.getByRole('tab', { name: '系统' })).toBeVisible()
      await expect(page.getByRole('tabpanel', { name: '角色' }).getByText('角色状态', { exact: true })).toBeVisible()
      for (const label of ['技能', '抗性与装备', '记忆法术', '已记忆法术', '消息记录', '重新分配快捷键', '已知物品与自动拾取']) {
        await expect(page.getByRole('tabpanel', { name: '角色' }).getByText(label, { exact: true })).toBeAttached()
      }
      await page.getByRole('tab', { name: '系统' }).tap()
      for (const label of ['继续游戏', '重复上一个指令', '游戏菜单', '帮助', '手柄操作', '设置']) {
        await expect(page.getByRole('button', { name: new RegExp(label) })).toBeVisible()
      }
      await expect(page.locator('.menu-hint .line')).toContainText('回到地牢')

      await page.getByRole('tabpanel', { name: '系统' }).getByRole('button', { name: /^游戏菜单/ }).tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('~'))
      await page.evaluate(flags => window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'game_menu', flags, total_items: 7, title: { text: 'Dungeon Crawl Stone Soup 0.36' }, items: [
        { text: ' Esc - Return to game', level: 2, hotkeys: [27] },
        { text: ' S - Save and exit', level: 2, hotkeys: [83] },
        { text: ' # - Generate and view character dump', level: 2, hotkeys: [35] },
        { text: ' ~ - Edit macros', level: 2, hotkeys: [126] },
        { text: ' ? - Help and manual', level: 2, hotkeys: [63] },
        { text: ' / - Lookup info', level: 2, hotkeys: [47] },
        { text: ' Q - Quit and <lightred>abandon character</lightred>', level: 2, hotkeys: [81] },
      ] }), MenuFlag.SINGLESELECT | MenuFlag.ALLOW_FORMATTING | MenuFlag.ARROWS_SELECT)
      const native = page.locator('.menu_game_menu')
      await expect(native.locator('.title')).toContainText('地牢爬行：石头汤 0.36')
      for (const label of ['Esc - 返回游戏', 'S - 保存并退出', '# - 生成并查看角色记录', '~ - 编辑宏', '? - 帮助与手册', '/ - 查询资料', 'Q - 退出并放弃角色', 'o - Polished Crawl 设置']) {
      await expect(native).toContainText(label)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
      await page.screenshot({ path: test.info().outputPath('portrait-native-menu.png') })
    })

    test('localizes the skill cost screen while preserving skill and switch keys', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle, undefined, { timeout: 30_000 })
      await page.evaluate(([menu, text]) => {
        window.__orbrunMapLifecycle.receive(menu)
        window.__orbrunMapLifecycle.receive(text)
      }, [skills[0], skills[1]])
      const panel = page.locator('.menu_skills .crt')
      await expect(panel).toContainText(/技能\s+等级\s+消耗\s+资质/)
      await expect(panel).toContainText(/- 格斗/)
      await expect(panel.getByTitle('格斗', { exact: true })).toBeEmpty()
      expect(await panel.locator('.skill-key').allTextContents()).toEqual(expect.arrayContaining(['a ', 'i ']))
      await expect(panel).toContainText('提高各项技能的相对消耗以青色显示。')
      await expect(panel).toContainText('设定技能目标')
      await expect(panel).not.toContainText(/\b(?:Fighting|Spellcasting|Help|manual|training|targets)\b/)
      await expect(panel.locator('.fg3').filter({ hasText: '4.2' })).toHaveCSS('color', 'rgb(6, 152, 154)')
      expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      if (!touch) {
        const stats = page.locator('.hud .stats')
        await expect(stats).toContainText(/力量[:：]/)
        expect(await stats.locator('.line').evaluateAll(lines => lines.filter(line => line.scrollWidth > line.clientWidth + 1).map(line => line.textContent))).toEqual([])
      }
      const switches = panel.locator('.crt-footer button')
      await expect(switches).toHaveCount(5)
      expect(await switches.evaluateAll(buttons => buttons.every((button, i) => {
        const a = button.getBoundingClientRect()
        return a.width > 0 && button.scrollWidth <= button.clientWidth + 1 && buttons.slice(i + 1).every(other => {
          const b = other.getBoundingClientRect()
          return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
        })
      }))).toBe(true)
      if (touch) {
        await expect(page.getByRole('button', { name: '目标模式', exact: true })).toBeVisible()
        await expect(page.getByRole('button', { name: '训练|消耗|目标', exact: true })).toHaveAttribute('aria-description', '已选：消耗')
        const visibility = page.getByRole('button', { name: /^(?:实用|有用)\|全(?:部)?$/ })
        await expect(visibility.locator('.label')).toHaveText(/(?:实用|有用)\|全(?:部)?/)
        await expect(visibility.locator('wbr')).toHaveCount(1)
        await expect(page.getByText(/投掷[:：]\s*投网×3/)).toBeVisible()
      }
      await page.screenshot({ path: test.info().outputPath('skill-cost.png') })
      for (const [label, key] of [['格斗', 'a'], ['施法能力', 'i'], ['帮助', '?'], ['设定技能目标', '='], ['训练|消耗|目标', '!']]) {
        const control = panel.getByTitle(label, { exact: true })
        if (key === 'a' || key === 'i') {
          // Hit the actual printed skill name, not just the marker's center.
          const glyph = panel.locator('.crt-line').filter({ has: page.getByTitle(label, { exact: true }) }).locator('.crt-wide-cell').filter({ hasText: key === 'a' ? '格' : '施' }).first()
          const hit = await glyph.evaluate(el => {
            el.scrollIntoView({ block: 'nearest' })
            const r = el.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
          })
          if (touch) await page.touchscreen.tap(hit.x, hit.y)
          else await page.mouse.click(hit.x, hit.y)
        } else if (touch) await control.tap()
        else await control.click()
        expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input(key))
      }
      await page.evaluate(text => window.__orbrunMapLifecycle.receive(text), skills[3])
      await expect(panel).toContainText(/技能\s+等级\s+目标\s+资质/)
      await expect(panel.getByTitle('清除所选目标', { exact: true })).toBeVisible()
    })

    test('keeps read-only Gnoll skill rows intact and preserves the training switch', smoke, async ({ page }) => {
      if (touch) await page.setViewportSize({ width: 320, height: 735 })
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'menu', type: 'crt', tag: 'skills', 'ui-centred': true })
        // Stable engine CRT: the two blanks before each + replace the absent key.
        game.receive({ msg: 'txt', id: 'crt', lines: {
          0: '      <span class="fg1 bg0">Skill           Level Train  Apt       Skill           Level Train  Apt',
          1: '    <span class="fg7 bg0">+ Fighting         0.0   </span><span class="fg6 bg0">4%    </span><span class="fg15 bg0">+8      </span><span class="fg7 bg0">+ Spellcasting     4.8   </span><span class="fg6 bg0">3%    </span><span class="fg15 bg0">+8',
          2: '                                           <span class="fg7 bg0">+ Fire Magic       0.0   </span><span class="fg6 bg0">3%    </span><span class="fg15 bg0">+6',
          4: ' <span class="fg7 bg0">[</span><span class="fg14 bg0">!</span><span class="fg7 bg0">] </span><span class="fg15 bg0">training</span><span class="fg7 bg0">|</span><span class="fg8 bg0">cost',
        } })
      })
      const panel = page.locator('.menu_skills .crt')
      const fighting = panel.locator('.crt-line').filter({ hasText: '格斗' })
      const casting = panel.locator('.crt-line').filter({ hasText: '施法能力' })
      await expect(fighting).toContainText(/格斗\s+0\.0\s+4%\s+\+8/)
      await expect(casting).toContainText(/施法能力\s+4\.8\s+3%\s+\+8/)
      await expect(panel).toContainText(/火焰魔法\s+0\.0\s+3%\s+\+6/)
      await expect(panel.locator('.crt-hot.row')).toHaveCount(0)
      if (touch) await expect(fighting).not.toContainText('施法能力')
      expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      await page.screenshot({ path: test.info().outputPath('gnoll-skills.png') })
      await panel.getByTitle('训练|消耗', { exact: true }).click()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('!'))
    })

    test('translates wrapped warnings in both the message log and confirmation card', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(mode => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'msgs', messages: [{ text: 'Your <white>icy armour</white> and frozen ramparts will break if you move. Continue?', channel: 2, turn: 1 }] })
        game.receive({ msg: 'menu', tag: 'prompt', flags: 0, total_items: 2,
          title: { text: 'Your <white>icy armour</white> and frozen ramparts will break if you\nmove. Continue? ' },
          items: [{ text: 'Y - Yes', hotkeys: [89], level: 2 }, { text: 'N - No', hotkeys: [78], level: 2 }],
        })
        game.receive({ msg: 'input_mode', mode })
      }, MouseMode.YESNO)
      const warning = '移动会打破你的冰甲和冰封壁垒。继续吗？'
      await expect(page.locator('.prompt-card .text')).toHaveText(warning)
      await expect(page.locator('.hud .messages')).toContainText(warning)
      await page.locator('.prompt-card .chip').filter({ hasText: '否' }).click()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toContainEqual(cm.input('N'))
    })

    if (touch) test('labels spell targeting as confirmation without changing its key', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(mode => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'msgs', messages: [
          { text: '<cyan>Aiming: <white>Freezing Cloud<cyan> (<red>quite dangerous<cyan>; <red>26%<cyan> risk of failure)', channel: 2, turn: 1 },
          { text: '<cyan>Press: ? - help, Dir - move target', channel: 2, turn: 1 },
        ] })
        game.receive({ msg: 'input_mode', mode })
      }, MouseMode.TARGET)
      const confirm = page.getByRole('button', { name: '确认目标', exact: true })
      await expect(confirm.locator('.label')).toHaveText('确认目标')
      await confirm.tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent)).toContainEqual(cm.input('f'))
    })

    if (touch) test('localizes the item spell failure switch without changing its command', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle, undefined, { timeout: 30_000 })
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-push', type: 'describe-item',
        title: 'a plate armour', body: "Your spell failure would increase (press '!' for details)." }))
      const toggle = page.locator('.touchbar.context-controls').getByRole('button', { name: '施法失败率', exact: true })
      await expect(toggle).toHaveAttribute('aria-pressed', 'false')
      await toggle.tap()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('!'))
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-state', type: 'describe-spell-success',
        body: 'If you equipped this item, your spell failure would increase.' }))
      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    })

    if (touch) test('hides the Chinese inventory jump hint without hiding its category', smoke, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ keyboardHints: 'Hide' })))
      await page.goto('/testbed/map-lifecycle.html?preview-touch')
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle, undefined, { timeout: 30_000 })
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'inventory', flags: 0, total_items: 2,
        title: { text: 'Inventory' }, items: [
          { text: 'Hand Weapons       (go to first with <blue>)</blue>)', level: 1 },
          { text: 'a - a long sword', level: 2, hotkeys: [97] },
        ] }))
      const heading = page.locator('.menu_inventory li.level1')
      await expect(heading).toBeVisible()
      await expect(heading).not.toHaveText(/跳至首项/, { useInnerText: true })
      await expect(heading).toContainText(/跳至首项/)
      await expect(page.locator('.menu_inventory li.level2')).toBeVisible()
    })

    test('honors hidden skill footers without losing touch switches or keyboard input', smoke, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ keyboardHints: 'Hide', menuFooters: 'Hide' })))
      if (!touch) await page.setViewportSize({ width: 640, height: 735 })
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle, undefined, { timeout: 30_000 })
      await page.evaluate(([menu, text]) => {
        window.__orbrunMapLifecycle.receive(menu)
        window.__orbrunMapLifecycle.receive(text)
      }, [skills[0], skills[1]])
      const panel = page.locator('.menu_skills .crt')
      await expect(panel.locator('.skill-key').first()).toBeHidden()
      await expect(panel.getByTitle('帮助', { exact: true })).toBeHidden()
      if (touch) await page.getByRole('button', { name: '训练|消耗|目标', exact: true }).tap()
      else await page.keyboard.press('!')
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('!'))
    })

    test('localizes inventory tabs and keeps the equipment shortcut', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(flags => window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'inventory', flags, total_items: 2,
        title: { text: 'Gear: 1/52 gear slots    (Left/Right/Tab to switch category)' },
        items: [{ text: 'Hand Weapons       (go to first with <blue>)</blue>)', level: 1 },
          { text: 'c - a ring (flight) (worn)', hotkeys: [99], level: 2 }],
      }), MenuFlag.PAGED_INVENTORY)
      const tabs = page.getByRole('tablist', { name: '背包分类' })
      await expect(tabs.getByRole('tab', { name: /装备 \(\d+\/52\)/ })).toHaveAttribute('aria-selected', 'true')
      await expect(tabs.getByRole('tab', { name: '药水' })).toBeVisible()
      await expect(tabs.getByRole('tab', { name: '卷轴' })).toBeVisible()
      await expect(page.locator('.menu_inventory .body')).toContainText('按键跳至首项：')
      await expect(page.locator('.menu_inventory .body .fg1')).toContainText(')')
      await expect(page.locator('.menu_inventory .body')).toContainText('戒指（飞行）（已穿戴）')
      if (touch) await expect(page.getByText('切换武器', { exact: true })).toBeVisible()
      await page.screenshot({ path: test.info().outputPath('inventory.png') })
    })

    test('localizes worn rings and charged wands in the inventory', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'menu', tag: 'inventory', flags: 0, total_items: 3,
        title: { text: 'Inventory' },
        items: [
          { text: 'a - a ring of wizardry (worn)', hotkeys: [97], level: 2 },
          { text: 'Wands      (go to first with <blue>/</blue>)', level: 1 },
          { text: 'b - <yellow>a wand (iceblast) (3)</yellow>', hotkeys: [98], level: 2 },
        ],
      }))
      const body = page.locator('.menu_inventory .body')
      await expect(body).toContainText('a - 法术精通戒指（已穿戴）')
      await expect(body).toContainText('b - 冰爆魔杖（3）')
      await expect(body.locator('.fg1')).toContainText('/')
      await expect(body.locator('.fg14')).toContainText('冰爆魔杖（3）')
    })

    test('shares spell column positions across rows with different school names', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => {
        const columns = (name: string, school: string, failure: string, level: string) => name.padEnd(34) + school.padEnd(28) + failure.padEnd(9) + level
        window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'spell', flags: 0, total_items: 2,
          title: { text: columns('Your spells (cast)', 'Type', 'Failure', 'Level') },
          items: [
            { text: columns('a - Magic Dart', 'Conjuration', '3%', '1'), hotkeys: [97], level: 2 },
            { text: columns('b - Fireball', 'Conjuration/Fire', '18%', '5'), hotkeys: [98], level: 2 },
          ],
        })
      })
      const panel = page.locator('.menu_spell.localized-columns')
      const failures = panel.locator('.cols > .col:nth-child(3)')
      await expect(failures).toHaveText(['失败率', '3%', '18%'])
      const xs = await failures.evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().x))
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(1)
      expect(await panel.locator('.body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    })

    test('keeps spell and item detail fields readable after Chinese localization', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-push', type: 'describe-spell', title: 'Magic Dart',
        desc: 'Fires a small bolt of magical energy which never misses.\n\nLevel: 1        School: Conjuration        Fail: 3%\n\nPower: 64%\nDamage: 1d6 (max 1d8)\nRange: 7\nNoise: Almost silent' }))
      const spell = page.locator('.type-describe-spell')
      await expect(spell.locator('.describe-fields > span')).toHaveText(['等级：1', '学派：咒法系', '失败率：3%'])
      expect(await spell.locator('.body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-push', type: 'describe-item', title: 'a +0 long sword', body:
        'A sword with a long, slashing blade.\n\nBase accuracy: +1  Base damage: <yellow>10</yellow>  Base attack delay: 1.4' }))
      const item = page.locator('.type-describe-item .localized-describe')
      await expect(item.locator('.describe-fields > span')).toHaveText(['基础命中：+1', '基础伤害：10', '基础攻击延迟：1.4'])
      await expect(item.locator('.describe-fields .fg14')).toHaveText('10')
      await page.screenshot({ path: test.info().outputPath('spell-item-layout.png') })
      expect(await item.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    })

    test('localizes the quoted enchantment heading in armour details', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'ui-push', type: 'describe-item',
        title: 'a +2 cloak of poison resistance', body: "'Of poison resistance': It insulates you from poison." }))
      const panel = page.locator('.type-describe-item')
      await expect(panel).toContainText('抗毒的+2斗篷')
      await expect(panel.locator('.localized-describe')).toContainText('抗毒：它能使你免受毒素。')
      await expect(panel).not.toContainText('poison resistance')
    })

    test('localizes danger prompts and priced spell parchments while preserving keys and amounts', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => {
        window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'shop', flags: 0, total_items: 1,
          title: { text: 'Welcome to Rimeuduz the Minotaur’s bookshop! What would you like to do?' },
          items: [{ text: 'l - 105 gold pieces  parchment of Passwall', hotkeys: [108], level: 2 }],
        })
      })
      await expect(page.locator('.menu_shop')).toContainText('l - 105 金币 穿墙术羊皮纸')
    })


    test('keeps localized monster stats and attacks in their own cells', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'describe-monster', title: 'A rat draugr.',
        body: [
          '<lightgrey>Max HP: ~5      </lightgrey><lightgrey>Will: +         </lightgrey><lightgrey> AC: +++        </lightgrey><lightgrey> EV: +    </lightgrey>',
          '<darkgrey>rF: ...         </darkgrey><darkgrey>  rC: ++.       </darkgrey><darkgrey>rPois: ∞        </darkgrey><darkgrey>rNeg: ∞    </darkgrey><darkgrey>rElec: .</darkgrey>',
          '<lightgrey>Threat: Minor   </lightgrey><lightgrey>Class: Undead   </lightgrey><lightgrey>Size: Tiny      </lightgrey><lightgrey> Int: Mindless  </lightgrey><lightgrey>Regen: None</lightgrey>',
          'Speed: 80% (normally travels slower than you)', '',
          'You have about 87% to hit with your +0 dagger of electrocution.',
          'It has about 52% to hit you.', '',
          'Attack          Max Damage    After Damaging Hits',
          'Hit: +0 dagger  7             inflict doom',
          'Bite            2', '',
          'It is currently targeted by:', '  your inugami', '  <lightgreen>your quokka</lightgreen>',
        ].join('\n'),
      }))
      const popup = page.locator('.popup.type-describe-monster')
      await expect(popup.locator('.header')).toHaveText('老鼠尸鬼')
      await expect(popup.locator('.monster-stats').nth(0).locator(':scope > span')).toHaveText(['最大生命： ~5', '意志： +', '护甲： +++', '闪避： +'])
      await expect(popup.locator('.monster-stats .fg8').first()).toHaveText('火抗： ...')
      await expect(popup.locator('.monster-stats').nth(2)).toContainText('智力： 无心智')
      await expect(popup.locator('.monster-attacks th')).toHaveText(['攻击', '最大伤害', '造成伤害后'])
      await expect(popup.locator('.monster-attacks tbody td')).toHaveText(['击打：+0 匕首', '7', '施加厄运', '撕咬', '2'])
      await expect(popup.locator('.body')).toContainText('你的犬灵')
      await expect(popup.locator('.body .fg10')).toHaveText('你的短尾矮袋鼠')
      await expect(popup.locator('.body')).toContainText('87%')
      await expect(popup.locator('.body')).toContainText('52%')
      expect(await popup.locator('.body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    })

    test('keeps coloured artefact bonuses and usable search tokens in item details', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'describe-item', title: 'a - a +2 robe',
        body: 'It is an ancient artefact.\nEV+5:     <yellow>It affects your evasion (+5).</yellow>\n\nStash search prefixes: {inventory} {artefact} {artifact} {body armour} {body armor}\nMenu/colouring prefixes: identified unrand artefact armour',
      }))
      const detail = page.locator('.popup.type-describe-item .body')
      await expect(detail.locator('.fg14')).toHaveText('闪避修正（+5）。')
      await expect(detail).toContainText('储藏搜索词（请用原文搜索）：{inventory} {artefact} {artifact} {body armour} {body armor}')
      await expect(detail).toContainText('菜单/着色前缀：已鉴定 固定神器 神器 护甲')
    })

    test('localizes the Sif Muna altar fields and keeps the join keys', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'describe-god', name: 'Sif Muna', title: 'Sif Muna the Loreminder',
        favour: 'Sif Muna is neutral towards you.', is_altar: true, service_fee: '',
      }))
      const popup = page.locator('.popup.type-describe-god')
      await expect(popup.locator('.god-favour td:first-child')).toHaveText(['称号', '眷顾'])
      await expect(popup.locator('.god-favour')).toContainText('对你持中立态度。')
      await expect(popup.locator('.footer')).toContainText('J/Enter: 加入信仰')
    })

    test('localizes mixed-colour combat history without changing its shortcut', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'formatted-scroller', tag: 'message_history', title: '',
        text: '_<red>Something grabs your seismosaurus egg.<lightgrey> Your seismosaurus egg is constricted.\n_<red>The invisible Erica is probably nearby! (Press <white>*t</white> to temporarily disregard this.)</red>\n_<lightgrey>The air around you briefly surges with heat, but it <yellow>dissipates.</yellow></lightgrey>',
      }))
      const history = page.locator('.popup.type-formatted-scroller .body')
      await expect(history).toContainText('某个东西抓住了你的地震龙蛋。 你的地震龙蛋被缠住了。')
      await expect(history.locator('.fg4').first()).toHaveText('某个东西抓住了你的地震龙蛋。')
      await expect(history).toContainText('隐形的艾丽卡可能就在附近！（按 *t 暂时忽略此警告。）')
      await expect(history.locator('.fg15')).toHaveText('*t')
      await expect(history).toContainText('你周围的空气骤然一热，但热浪消散了。')
      await expect(history.locator('.fg14')).toHaveText('消散了。')
    })

    test('reflows dungeon overview entries without separating names from their details', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'formatted-scroller', tag: 'dungeon_overview', title: '',
        text: [
          '                    <white>Dungeon Overview and Level Annotations</white>', '',
          '<green>Branches:</green> (press <white>G</white> to reach them and <white>?/b</white> for more information)',
          '<yellow>Dungeon</yellow> <darkgrey>(15/15)*</darkgrey>       <yellow> Temple</yellow> <darkgrey>(1/1)</darkgrey> D:5     <yellow> Spider</yellow> <darkgrey>(0/4)</darkgrey> Lair:3',
          '', '<green>Altars:</green>',
          '<yellow>Ashenzari</yellow>          <white>Gozag ($854)</white>           <darkgrey>Kikubaaqudgha</darkgrey>',
          '', '<green>Shops:</green> (press <white>$</white> to reach them - yellow denotes antique shop)',
          '<lightgrey>D:7 </lightgrey><yellow>[</yellow>?!   <lightgrey>Orc:2 </lightgrey>[*',
          '', '<green>Annotations:</green> (press <white>!</white> to add a new annotation)',
          '<yellow>Lair:4</yellow> My note: Orc:2',
        ].join('\n'),
      }))
      const overview = page.locator('.popup .dungeon-overview')
      await expect(overview.locator('.branches > div')).toHaveText(['地牢 (15/15)*', '神殿 (1/1) 地牢:5', '蛛巢 (0/4) 兽巢:3'])
      await expect(overview.locator('.altars > div')).toHaveCount(3)
      await expect(overview.locator('.altars > div').nth(1)).toContainText('($854)')
      await expect(overview.locator('.shops .fg14')).toHaveText('[')
      await expect(overview).toContainText('兽巢:4 My note: Orc:2')
      expect(await overview.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    })

    test('localizes complete travel destinations in both the prompt card and message log', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate((mode) => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'msgs', messages: [
          { text: '(N) <yellow>Spider Nest</yellow>   (M) Slime Pits   (O) Orcish Mines', channel: 2 },
          { text: '(E) Elven Halls   (V) Vaults   (U) Depths', channel: 2 },
          { text: 'Where to? (? - help)', channel: 2 },
        ] })
        game.receive({ msg: 'input_mode', mode })
      }, MouseMode.PROMPT)
      const card = page.locator('.prompt-card')
      await expect(card.locator('.chip .label')).toHaveText(['蛛巢', '史莱姆坑', '兽人矿坑', '精灵大厅', '宝库', '深层', '帮助'])
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({
        msg: 'ui-push', type: 'formatted-scroller', tag: 'message_history', title: '',
        text: ' (N) <yellow>Spider Nest</yellow>   (M) Slime Pits   (O) Orcish Mines\n (E) Elven Halls   (V) Vaults   (U) Depths',
      }))
      const log = page.locator('.popup.type-formatted-scroller .body')
      await expect(log.locator('.fg14')).toHaveText('蛛巢')
      for (const place of ['(M) 史莱姆坑', '(O) 兽人矿坑', '(E) 精灵大厅', '(V) 宝库', '(U) 深层']) await expect(log).toContainText(place)
    })

    test('localizes nearby creatures and their inspect controls', smoke, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('orbrun.settings', JSON.stringify({ showNearbyMonsters: true })))
      await page.goto('/testbed/map-lifecycle.html?nearby-monsters' + (touch ? '&preview-touch' : ''))
      await page.addStyleTag({ content: '#controls { display: none }' })
      const group = page.locator('.monsters .group').filter({ hasText: touch ? '地精' : '地精×2' })
      await expect(group).toBeVisible()
      if (touch) {
        const singleton = group.getByRole('button', { name: '查看地精', exact: true })
        await singleton.tap()
        await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual({ msg: 'click_cell', x: 12, y: 3, button: 3 })
        await expect(page.locator('.monster-picker')).toBeHidden()
      } else {
        await group.getByRole('button', { name: '选择要查看的怪物：地精×2', exact: true }).press('Enter')
        const picker = page.getByRole('region', { name: '选择要查看的怪物：地精×2' })
        await expect(picker.getByRole('button', { name: '查看地精（2/2） · 未受伤 · 敌对 · 无状态效果' })).toBeVisible()
      }
      await page.screenshot({ path: test.info().outputPath('nearby-creatures.png') })
    })

    if (!touch) test('localizes live chat counts without changing the shortcut', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html?nearby-monsters')
      await expect(page.locator('.chat_caption')).toContainText('0 位观众 0 条新消息')
      await page.evaluate(() => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'update_spectators', count: 2, names: 'Alice, Bob' })
        game.receive({ msg: 'chat', sender: 'Alice', content: 'Hello' })
      })
      await expect(page.locator('.chat_caption')).toContainText('2 位观众 1 条新消息（按 F12 查看）')
    })

    test('localizes the live Divine Exegesis ability popup', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'menu', tag: 'ability', flags: 0, total_items: 1,
          title: { text: 'Abilities' }, alt_more: '[?] toggle between ability selection and description.',
          items: [{ text: 'a - Divine Exegesis', hotkeys: [97], level: 2 }] })
        game.receive({ msg: 'ui-push', type: 'describe-generic', title: 'Divine Exegesis',
          body: 'Casts any spell from your spell library with guaranteed success. You receive a\nbonus to spell power based on your Spellcasting skill that is worth the same as\nequivalent levels of training in the relevant skills of the spell itself.\n\nFor a short time afterward, you may recast the same spell (using the Recast\nability), at a greatly reduced piety cost.\n\nThis ability costs:\nPiety: <blue>---</blue> (about 8% of your maximum possible piety)' })
      })
      const popup = page.locator('.popup.type-describe-generic')
      await expect(popup).toBeVisible()
      await expect(popup).toContainText('神圣释经')
      await expect(popup).toContainText('取决于施法技能')
      await expect(popup).toContainText('「重施」')
      await expect(popup).toContainText('（约占虔诚度上限的 8%）')
      await expect(popup.locator('.fg1')).toContainText('---')
      await expect(page.locator('.menu_ability .more')).toContainText('[?] 在选择能力与查看说明之间切换。')
      await page.screenshot({ path: test.info().outputPath('divine-exegesis.png') })
    })

    test('localizes pickup, equipment switches and warnings without changing commands', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle, undefined, { timeout: 30_000 })
      await page.evaluate(() => window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'pickup', flags: 4,
        title: { text: 'Pick up what?' }, total_items: 2,
        alt_more: '[Enter] accept (1 chosen)  [XXX]',
        items: [{ text: 'Hand Weapons   (select all with <blue>)</blue>)', level: 1 },
          { text: 'a + a dagger', hotkeys: [97], level: 2 }],
      }))
      await expect(page.locator('.menu_pickup .level1')).toContainText('近战武器')
      await expect(page.locator('.menu_pickup .more')).toContainText('确认（已选 1 项）  [顶部]')
      await page.evaluate(() => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'close_menu' })
        game.receive({ msg: 'menu', tag: 'use_item', flags: 0, total_items: 1,
          title: { text: 'Put on or remove which jewellery?' },
          alt_more: '[!] equip|wield|wear|<white>put on</white>  [tab] equip|unequip',
          items: [{ text: 'd - a +5 ring of evasion (worn)', hotkeys: [100], level: 2 }],
        })
      })
      const toggle = page.locator('.menu_use_item .more-hot').filter({ hasText: '装备|持握|穿戴|戴上' })
      if (touch) await toggle.tap()
      else await toggle.click()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('!'))
      await page.evaluate(mode => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'close_menu' })
        game.receive({ msg: 'msgs', messages: [{ text: 'Really equip e - the +5 staff of Five Virtues {rebuke, VirtueSH\nVirtueRefl\n^Fragile Will+}? (y/N)', channel: 2, turn: 1 }] })
        game.receive({ msg: 'input_mode', mode })
      }, MouseMode.YESNO)
      await expect(page.locator('.prompt-card .text')).toContainText(/确定要装备.*五德之杖.*五德反射/)
      const no = page.locator('.prompt-card .chip').filter({ hasText: '否' })
      if (touch) await no.tap()
      else await no.click()
      await expect.poll(() => page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('N'))
    })

    test('localizes a shop and confirmation without changing its answer key', smoke, async ({ page }) => {
      await page.goto('/testbed/map-lifecycle.html' + (touch ? '?preview-touch' : ''))
      await page.waitForFunction(() => !!window.__orbrunMapLifecycle)
      await page.evaluate(() => {
        window.__orbrunMapLifecycle.receive({ msg: 'menu', tag: 'shop', flags: 4, total_items: 1,
          title: { text: "Welcome to <white>Bob</white>'s General Store!" },
          alt_more: '[!] buy|examine items    [/] sort (price)    [Enter] buy marked items',
          items: [{ text: 'a -   <yellow>30</yellow> gold   a potion of curing', hotkeys: [97], level: 2 }],
        })
      })
      await expect(page.getByText('Bob的杂货店', { exact: false })).toBeVisible()
      await expect(page.locator('li').filter({ hasText: /a -\s*30 金币/ })).toBeVisible()
      await expect(page.locator('.menu_shop .more')).toContainText('购买已标记物品')
      const toggle = page.locator('.menu_shop .more-hot').filter({ hasText: '[!]' })
      if (touch) await toggle.tap()
      else await toggle.click()
      expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('!'))

      await page.evaluate(mode => {
        const game = window.__orbrunMapLifecycle
        game.receive({ msg: 'close_menu' })
        game.receive({ msg: 'msgs', messages: [{ text: 'Really attack? (y/N)', channel: 2, turn: 1 }] })
        game.receive({ msg: 'input_mode', mode })
      }, MouseMode.YESNO)
      const no = page.locator('.prompt-card .chip').filter({ hasText: '否' })
      await expect(page.locator('.prompt-card .text')).toHaveText('确定要攻击吗？ (y/N)')
      await page.screenshot({ path: test.info().outputPath('confirmation.png') })
      if (touch) await no.tap()
      else await no.click()
      expect(await page.evaluate(() => window.__orbrunMapLifecycle.snapshot().sent.at(-1))).toEqual(cm.input('N'))
    })
  })
}
