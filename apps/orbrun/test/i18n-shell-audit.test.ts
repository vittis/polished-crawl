// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import replays from '../data/menu-replays.json'
import serversData from '../data/servers.json'
import { setLang } from '../src/i18n'
import { controlText } from '../src/i18n/controls'
import { gameChoice, shellText } from '../src/i18n/shell'
import { controlsSheet } from '../src/controls-sheet'
import { LoadingScreen } from '../src/loading-screen'
import { morgueDate } from '../src/morgues'
import { newsDoc } from '../src/news'
import { HOME, PAGES, titleAt } from '../src/site'
import { addServer } from '../src/servers'
import { exitReasonMessage } from '../src/menu'
import { HomeView } from '../src/menu-home'
import { checkConnection } from '../src/connection-check'

afterEach(() => setLang('en'))

describe('shell & UI Simplified Chinese localization', () => {
  it('localizes the text-size setting and its three presets', async () => {
    const copy = {
      'Text size': '文字大小',
      'Standard (100%)': '标准（100%）',
      'Medium text (108%)': '稍大（108%）',
      'Large text (115%)': '大号（115%）',
      'Adjust text in the combat log, descriptions and menus.': '调整战斗日志、详情窗口和菜单的文字大小。',
    }
    for (const source of Object.keys(copy)) expect(shellText(source)).toBe(source)
    await setLang('zh')
    for (const [source, localized] of Object.entries(copy)) expect(shellText(source)).toBe(localized)
  })

  it('translates all replay clip titles in zh and keeps them unchanged in en', async () => {
    expect(replays.clips.length).toBeGreaterThan(0)
    for (const clip of replays.clips) {
      expect(shellText(clip.title)).toBe(clip.title)
    }
    await setLang('zh')
    for (const clip of replays.clips) {
      const zh = shellText(clip.title)
      expect(zh, clip.title).not.toBe(clip.title)
      expect(zh, clip.title).toMatch(/\p{Script=Han}/u)
      expect(shellText(`Current scene: ${clip.title}`)).toBe(`当前场景：${zh}`)
    }
  })

  it('translates all bundled server locations and city prefixes in zh', async () => {
    for (const server of serversData) {
      const city = server.location.split(',', 1)[0].trim()
      expect(shellText(server.location)).toBe(server.location)
      expect(shellText(city)).toBe(city)
    }
    await setLang('zh')
    for (const server of serversData) {
      const city = server.location.split(',', 1)[0].trim()
      expect(shellText(server.location), server.location).toMatch(/\p{Script=Han}/u)
      expect(shellText(city), city).toMatch(/\p{Script=Han}/u)
    }
  })

  it('translates dynamic shellText templates and multi-line gameChoice', async () => {
    const samples = [
      'Loading game data… 3/12',
      'Could not load game data: network error',
      'The server couldn’t close your previous game session. Force it to close?',
      'Your previous DCSS 0.34 session is still open. The server will try to close it in 12 seconds.',
      '72 degrees',
      'Level up. You are now level 5.',
      'Connecting to crawl.dcss.io…',
      'No connection to crawl.dcss.io.',
      'Connection closed: normal',
      'Signing you back in as Alice…',
      'The original engine for your 0.34 character is unknown. Its save is preserved on this device.',
      'Stable · Ready offline · 0.34.1',
      'A new character in DCSS 0.34, on this device.',
      'A new game of DCSS 0.34 on crawl.dcss.io.',
      'Down the stairs to your game, still open on the server. Dungeon:3 lies below.',
      'Edit your DCSS 0.34 rc file on crawl.dcss.io — Sprint 0.34 and Tutorial 0.34 read it too. Shared with WebTiles on this server.',
      'Watch · CDI',
      'Morgues · CDI',
      'crawl.dcss.io · Alice · 14 playing',
      '3 new · press Y to bring them in',
      'Alice · looking on this device…',
      'Alice · 5 games',
      'Reading 2 of 5…',
      'Alice has not finished a game on this device yet.',
      'CDI has no morgues for Alice yet.',
      'Could not read it here (HTTP 404).',
      'Saved on crawl.dcss.io. It counts from the next game you start or continue.',
      'Take custom.example.org off the list.',
      'Watch who is playing on crawl.dcss.io.',
      'Your name on crawl.dcss.io. Press X to type.',
      'A new account on CDI',
      '(continue sprint)',
      '42 ms',
    ]
    for (const s of samples) expect(shellText(s)).toBe(s)

    await setLang('zh')
    for (const s of samples) {
      const zh = shellText(s)
      expect(zh, s).not.toBe(s)
      expect(zh, s).toMatch(/\p{Script=Han}/u)
    }

    const multi = 'Continue DCSS 0.34 · XL3 MiBe\nContinue DCSS trunk · XL1 DeFE'
    expect(gameChoice(multi)).toBe('继续 DCSS 0.34 · XL3 MiBe\n继续 DCSS 开发版 · XL1 DeFE')
    expect(gameChoice('Play DCSS trunk')).toBe('游玩 DCSS 开发版')

    await setLang('en')
    expect(gameChoice(multi)).toBe(multi)
  })

  it('translates controls captions and preserves repeat previous command', async () => {
    expect(controlText('repeat previous command')).toBe('repeat previous command')
    await setLang('zh')
    expect(controlText('repeat previous command')).toBe('重复上一个指令')
    for (const key of ['Menu', 'Map', 'Chat', 'Submit', 'Cancel', 'Delete', 'Auto-fight', 'Fire / quiver', 'Search items', 'Explore', 'Rest']) {
      const zh = controlText(key)
      expect(zh, key).not.toBe(key)
      expect(zh, key).toMatch(/\p{Script=Han}/u)
    }
  })

  it('localizes site titles without breaking English', () => {
    for (const page of [HOME, ...PAGES]) {
      expect(titleAt(page.path)).toBe(page.title)
      expect(titleAt(page.path, true)).toMatch(/\p{Script=Han}/u)
    }
  })

  it('localizes morgueDate, news badges, controlsSheet, LoadingScreen', async () => {
    const now = new Date('2026-10-01T12:00:00Z')
    expect(morgueDate('20260915-155745', now)).toBe('Sep 15')
    expect(morgueDate('20251231-235959', now)).toBe('Dec 31, 2025')

    const md = '# Changelog\n\n## 0.2.10 — 2026-10-01\n\n- Added stuff.\n\n## 0.2.9 — 2026-09-01\n\n- Older.\n'
    expect(newsDoc(md, '0.2.8').querySelector('.tag')?.textContent).toBe('Latest')

    await setLang('zh')
    expect(morgueDate('20260915-155745', now)).toBe('9月15日')
    expect(morgueDate('20251231-235959', now)).toBe('2025年12月31日')
    expect(newsDoc(md, '0.2.8').querySelector('.tag')?.textContent).toBe('最新')
    expect(newsDoc(md, '0.2.8').querySelectorAll('.tag')[1]?.textContent).toBe('新')

    const sheet = controlsSheet('xbox')
    expect(sheet.textContent).toContain('移动')
    expect(sheet.textContent).toContain('平移楼层地图')
    expect(sheet.textContent).toContain('打开动作分页')

    const loader = new LoadingScreen()
    loader.text('Loading game data… 2/5')
    loader.setActions(['Keep previous session', () => {}], ['Force close', () => {}])
    expect(loader.root.querySelector('[role=status]')?.textContent).toBe(shellText('Loading game data… 2/5'))
    expect([...loader.root.querySelectorAll('button')].map(b => b.textContent)).toEqual([
      shellText('Keep previous session'), shellText('Force close'),
    ])
  })

  it('localizes exitReasonMessage, addServer errors, and checkConnection errors in zh while preserving en', async () => {
    expect(exitReasonMessage('crash', null)).toBe('Unfortunately your game crashed.')
    expect(exitReasonMessage('saved', 'Alice')).toBe('Alice stopped playing (saved).')
    expect(() => addServer('')).toThrow(shellText('Enter a host or an address.'))

    await setLang('zh')
    expect(exitReasonMessage('crash', null)).toBe('很遗憾，你的游戏崩溃了。')
    expect(exitReasonMessage('saved', 'Alice')).toBe('Alice 已停止游玩（游戏已保存）。')
    expect(exitReasonMessage('error', 'Alice')).toBe('Alice 的游戏因错误而终止。')
    expect(exitReasonMessage('disconnect', null)).toBe('你已断开连接。')
    expect(() => addServer('')).toThrow(shellText('Enter a host or an address.'))

    const ac = new AbortController()
    ac.abort()
    await expect(checkConnection('wss://crawl.dcss.io/socket', ac.signal, () => {})).rejects.toThrow(shellText('Check cancelled'))
  })

  it('refreshes persistent HomeView labels on live language switch', async () => {
    const view = new HomeView({
      server() {},
      login: () => false,
      logout() {},
      register() {},
      quit() {},
      about() {},
      news() {},
    })
    const server = { id: 'cdi', name: 'CDI', location: 'New York, USA', ws: 'wss://crawl.dcss.io/socket', http: 'https://crawl.dcss.io', host: 'crawl.dcss.io' }
    const baseOpts = {
      page: 'home' as const,
      quit: true,
      servers: [server],
      server,
      username: null,
      remembered: '',
      busy: false,
      restoring: false,
      authStatus: 'Connecting…',
      rows: [{ id: 'play', label: 'Play', sub: 'Log in to play' }],
      notices: [],
      unread: false,
    }
    view.update(baseOpts)
    expect(view.user.placeholder).toBe('Username')
    expect(view.el.querySelector('option')?.textContent).toBe('CDI · New York')

    await setLang('zh')
    view.update(baseOpts)
    expect(view.user.placeholder).toBe('用户名')
    expect(view.el.querySelector('option')?.textContent).toBe('CDI · 纽约')
    expect(view.el.querySelector('.polished-subtitle')?.textContent).toContain('2.5D')
    expect(view.el.querySelector('.auth-status')?.textContent).toBe('正在连接…')
  })
})
