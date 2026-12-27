import { h } from './dom'
import type { Focusable } from './focus'
import type { LastCharacter, ServerInfo } from './servers'
import type { GameLink } from '@orbrun/webtiles'
import { charOf } from './morgues'
import { getLang } from './i18n'
import { gameChoice, shellText as tr } from './i18n/shell'
import { translateSaveSummary } from './i18n/char-overview'

export type MainPage = 'home' | 'play' | 'offline'

export interface HomeRow {
  id: string
  label: string
  sub?: string | null
  /** Keep one line for a detail that can arrive or disappear after the row is shown. */
  reserveSub?: boolean
  marker?: string
  off?: boolean
  fn?: () => void
  /** Actions beside the row, reached with left and right. */
  also?: { id: string; label: string; title?: string; ariaLabel?: string; fn?: () => void; href?: string }[]
}

/** WebTiles variant IDs follow mode[-web]-version, independently of save text. */
export function homeGame(game: GameLink): boolean {
  return !/(?:^|[-_])descent(?:[-_]|$)/i.test(game.id) && !/^Descent(?:\s|$)/i.test(game.label)
}

interface ContinueGame {
  label: string
  sub: string
  character?: LastCharacter
}

export function continueHint(games: readonly ContinueGame[]): string | null {
  return games.map(game => {
    // WebTiles and the device's save notes use the same short description.
    const desc = /(?:^|,\s*)(?:a )?level (\d+) ([^,]+?)(?: of .+)?$/i.exec(game.sub)
    const xl = game.character?.xl || desc?.[1]
    const species = game.character?.species || desc?.[2]
    const char = species && (/^[A-Z][A-Za-z](?:[A-Z][A-Za-z])?$/.test(species) ? species : charOf(species))
    const details = [xl && `XL${xl}`, char].filter(Boolean).join(' ')
    return `Continue ${game.label}` + (details ? ` · ${details}` : '')
  }).join('\n') || null
}

interface HomeActions {
  server(id: string): void
  login(user: string, password: string): boolean
  logout(): void
  register(): void
  quit(): void
  about(): void
  news(): void
}

/** Persistent header/form and keyed command rows. Lobby updates never replace a focused node. */
export class HomeView {
  readonly el = h('div', { class: 'polished-home' })
  private select = h('select', { 'aria-label': tr('Server'), title: tr('Server'), dataset: { focus: 'server' } })
  readonly user = h('input', { name: 'username', 'aria-label': tr('Username'), placeholder: tr('Username'), title: tr('Username'), autocomplete: 'username', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', required: true, pattern: '.*\\S.*', dataset: { focus: 'username' } })
  private pass = h('input', { type: 'password', name: 'password', 'aria-label': tr('Password'), placeholder: tr('Password'), title: tr('Password'), autocomplete: 'current-password', required: true, dataset: { focus: 'password' } })
  private login = h('button', { type: 'submit', dataset: { focus: 'login' } }, tr('Log in'))
  private form: HTMLFormElement
  private identity = h('span')
  private offline = h('span', { class: 'offline-label' }, tr('Offline play'))
  private logout: HTMLButtonElement
  private signedIn: HTMLElement
  private register: HTMLButtonElement
  private recovery = h('a', { target: '_blank', rel: 'noopener noreferrer', title: tr('Open the server’s own account recovery page'), dataset: { focus: 'recovery' } }, tr('Forgot password'))
  private authLinks: HTMLElement
  private authStatus = h('div', { class: 'auth-status', role: 'status' })
  private status = h('div', { class: 'home-status', role: 'status' })
  private commands = h('nav', { class: 'menu polished-commands', 'aria-label': tr('Main menu') })
  private reportToggle = h('summary', { dataset: { focus: 'offline-report' } }, tr('Recent offline startup log'))
  private reportText = h('pre')
  private report = h('details', { class: 'offline-report', hidden: true }, this.reportToggle, this.reportText)
  private content: HTMLElement
  private subtitle: HTMLElement
  private footer: HTMLElement
  private aboutBtn: HTMLButtonElement
  private news: HTMLButtonElement
  private quit: HTMLButtonElement
  private keyed = new Map<string, { el: HTMLElement; button: HTMLButtonElement; label: HTMLElement; sub: HTMLElement; row: HomeRow; also: HTMLElement }>()
  private page: MainPage | undefined
  private serverId = ''
  private remembered = ''
  private serverShape = ''
  private lang = ''

  constructor(private actions: HomeActions, private installPromotion?: HTMLElement) {
    this.select.onchange = () => actions.server(this.select.value)
    this.form = h('form', { class: 'inline-login', onsubmit: (e: Event) => {
      e.preventDefault()
      if (!this.login.disabled && actions.login(this.user.value.trim(), this.pass.value)) this.pass.value = ''
    } },
      this.user, this.pass, this.login)
    this.logout = h('button', { type: 'button', dataset: { focus: 'logout' }, onclick: actions.logout }, tr('Log out'))
    this.signedIn = h('div', { class: 'signed-in' }, this.identity, this.logout)
    this.register = h('button', { type: 'button', dataset: { focus: 'register' }, onclick: actions.register }, tr('Register'))
    this.authLinks = h('div', { class: 'auth-links' }, this.register, this.recovery)
    this.aboutBtn = h('button', { type: 'button', dataset: { focus: 'about' }, onclick: actions.about }, tr('About & credits'))
    this.news = h('button', { type: 'button', dataset: { focus: 'news' }, onclick: actions.news }, tr('What’s new'))
    this.quit = h('button', { type: 'button', dataset: { focus: 'quit' }, onclick: actions.quit }, tr('Quit'))
    this.footer = h('footer', { class: 'polished-footer' },
      h('div', { class: 'polished-footer-links' }, this.aboutBtn, this.news, this.quit))
    this.subtitle = h('p', { class: 'polished-subtitle' }, tr('Classic Crawl, with a 2.5D perspective and enhanced visual effects.'))
    this.content = h('div', { class: 'polished-content' },
      h('header', { class: 'account-bar' },
        this.offline, this.select, this.form, this.signedIn,
        h('div', { class: 'account-details' }, this.authLinks, this.authStatus)),
      h('main', { class: 'polished-main' }, h('h1', { class: 'polished-title', 'aria-label': 'Polished Crawl' }, h('span', { class: 'polished-eyebrow', 'aria-hidden': 'true' }, 'POLISHED'), h('span', { class: 'crawl-title', 'aria-hidden': 'true', 'data-text': 'CRAWL' }, 'CRAWL')),
        this.subtitle, this.status, this.commands, this.report))
    this.el.append(this.content, this.footer)
    this.lang = getLang()
  }

  private refreshLabels() {
    this.lang = getLang()
    this.reportToggle.textContent = tr('Recent offline startup log')
    this.select.setAttribute('aria-label', tr('Server'))
    this.user.setAttribute('aria-label', tr('Username'))
    this.user.placeholder = tr('Username')
    this.user.title = tr('Username')
    this.pass.setAttribute('aria-label', tr('Password'))
    this.pass.placeholder = tr('Password')
    this.pass.title = tr('Password')
    this.login.textContent = tr('Log in')
    this.offline.textContent = tr('Offline play')
    this.logout.textContent = tr('Log out')
    this.register.textContent = tr('Register')
    this.recovery.textContent = tr('Forgot password')
    this.recovery.title = tr('Open the server’s own account recovery page')
    this.aboutBtn.textContent = tr('About & credits')
    this.news.textContent = tr('What’s new')
    this.quit.textContent = tr('Quit')
    this.subtitle.textContent = tr('Classic Crawl, with a 2.5D perspective and enhanced visual effects.')
  }

  focusLogin() {
    if (!this.form.hidden) (this.user.value ? this.pass : this.user).focus()
  }

  resetScroll() { this.content.scrollTop = 0 }

  update(opts: { page: MainPage; quit: boolean; servers: ServerInfo[]; server: ServerInfo; username: string | null; remembered: string; busy: boolean; restoring: boolean; authStatus: string; rows: HomeRow[]; notices: HTMLElement[]; offlineReport?: string | null; unread: boolean }): Focusable[] {
    if (getLang() !== this.lang) this.refreshLabels()
    if (opts.page !== this.page) {
      this.page = opts.page
      if (opts.page === 'home') this.commands.after(this.status)
      else this.commands.before(this.status)
    }
    if (this.installPromotion) {
      if (opts.page !== 'home') this.installPromotion.remove()
      else if (this.installPromotion.parentElement !== this.footer) this.footer.prepend(this.installPromotion)
    }
    this.commands.setAttribute('aria-label', tr(opts.page === 'home' ? 'Main menu' : opts.page === 'play' ? 'Play' : 'Play Offline'))
    this.quit.hidden = !opts.quit
    const shape = JSON.stringify([getLang(), ...opts.servers.map(s => [s.id, s.name, s.location])])
    if (shape !== this.serverShape) {
      this.select.replaceChildren(...opts.servers.map(s => {
        const place = s.location?.split(',', 1)[0].trim()
        return h('option', { value: s.id }, place ? `${s.name} · ${tr(place)}` : s.name)
      }))
      this.serverShape = shape
    }
    if (this.serverId !== opts.server.id || this.remembered !== opts.remembered) {
      this.user.value = opts.remembered
      this.pass.value = ''
      this.serverId = opts.server.id
      this.remembered = opts.remembered
    }
    this.select.value = opts.server.id
    this.select.title = [opts.server.name, opts.server.location ? tr(opts.server.location) : ''].filter(Boolean).join(' · ')
    this.form.hidden = !!opts.username || !!opts.server.offline || opts.restoring
    this.signedIn.hidden = !opts.username || !!opts.server.offline
    this.select.hidden = !!opts.server.offline
    this.offline.hidden = !opts.server.offline
    this.authLinks.hidden = !!opts.username || !!opts.server.offline
    this.register.hidden = this.recovery.hidden = opts.restoring
    this.identity.textContent = opts.username ?? ''
    this.identity.title = opts.username ?? ''
    this.login.disabled = opts.busy
    const authStatus = tr(opts.authStatus)
    if (this.authStatus.textContent !== authStatus) this.authStatus.textContent = authStatus
    // Recovery belongs to WebTiles, whose supported flows differ by server. Link to its existing lobby.
    this.recovery.href = opts.server.http + '/'
    this.news.classList.toggle('unread', opts.unread)
    this.news.setAttribute('aria-label', tr(opts.unread ? 'What’s new (unread)' : 'What’s new'))
    if (this.status.textContent !== opts.notices.map(n => n.textContent).join('')) this.status.replaceChildren(...opts.notices)
    this.report.hidden = !opts.offlineReport
    if (this.report.hidden) this.report.open = false
    const report = opts.offlineReport ?? ''
    if (this.reportText.textContent !== report) this.reportText.textContent = report
    const ids = new Set(opts.rows.map(r => r.id))
    for (const [id, entry] of this.keyed) if (!ids.has(id)) { entry.el.remove(); this.keyed.delete(id) }
    const items: Focusable[] = []
    for (const [i, row] of opts.rows.entries()) {
      let entry = this.keyed.get(row.id)
      if (!entry) {
        const label = h('span', { class: 'label' }), sub = h('span', { class: 'sub' })
        const button = h('button', { type: 'button', class: 'item', dataset: { focus: row.id } }, h('span', { class: 'command-marker', 'aria-hidden': 'true', dataset: { marker: row.marker ?? '' } }), h('span', { class: 'command-copy' }, label, sub))
        const also = h('span', { class: 'command-also' })
        entry = { el: h('div', { class: 'command-line' }, button, also), button, label, sub, row, also }
        const current = entry
        button.onclick = () => current.row.fn?.()
        this.keyed.set(row.id, entry)
      }
      const label = tr(row.label)
      const sub = tr(row.id.startsWith('play:') ? translateSaveSummary(row.sub ?? '') : row.sub ?? '')
      entry.row = row
      entry.label.textContent = row.id.startsWith('play:') ? gameChoice(label) : label
      entry.sub.textContent = sub.startsWith('Continue ') ? gameChoice(sub) : sub
      entry.sub.classList.toggle('reserved-sub', !!row.reserveSub)
      entry.sub.hidden = !row.sub
      if (row.reserveSub) entry.sub.title = entry.sub.textContent
      entry.button.disabled = !!row.off
      // Insert only when ordering changes, because moving a focused DOM node blurs it.
      if (this.commands.children[i] !== entry.el) this.commands.insertBefore(entry.el, this.commands.children[i] ?? null)
      if (row.off) entry.button.classList.remove('focused')
      else items.push({ id: row.id, label: row.label, el: entry.button, row: i, col: 0, activate: () => row.fn?.() })
      for (const child of Array.from(entry.also.children)) if (!row.also?.some(a => a.id === (child as HTMLElement).dataset.focus)) child.remove()
      for (const [j, action] of (row.also ?? []).entries()) {
        let button = Array.from(entry.also.children).find(c => (c as HTMLElement).dataset.focus === action.id) as HTMLButtonElement | undefined
        if (!button) { button = h('button', { type: 'button', dataset: { focus: action.id } }); entry.also.append(button) }
        button.textContent = tr(action.label)
        button.title = tr(action.title ?? '')
        if (action.ariaLabel) button.setAttribute('aria-label', tr(action.ariaLabel))
        else button.removeAttribute('aria-label')
        button.onclick = () => action.fn?.()
        items.push({ id: action.id, label: action.ariaLabel ?? action.label, el: button, row: i, col: j + 1, activate: () => action.fn?.() })
      }
    }
    if (!this.report.hidden) items.push({ id: 'offline-report', label: this.reportToggle.textContent ?? '', el: this.reportToggle, row: opts.rows.length, col: 0,
      activate: () => { this.report.open = !this.report.open } })
    const controls = Array.from(this.el.querySelectorAll<HTMLElement>('.account-bar [data-focus], .polished-footer-links button')).filter(el => {
      if (!el.closest('[hidden]')) return true
      el.classList.remove('focused')
      return false
    })
    for (const [i, el] of controls.entries()) items.push({ id: el.dataset.focus, label: el.getAttribute('aria-label') ?? el.textContent ?? el.dataset.focus!, el, row: el.closest('footer') ? 200 : -2, col: i, activate: () => {
      if (el === this.select) {
        this.select.selectedIndex = (this.select.selectedIndex + 1) % this.select.options.length
        this.select.dispatchEvent(new Event('change'))
      } else el.click()
    } })
    return items
  }
}
