import type { Billboard } from '@orbrun/scene'
import { h } from './dom'
import { monsterGroupLabel, monsterInspectLabel, monsterPickerDetails, monsterPickerLabel } from './i18n/monster-detail'

/** A nonmodal list of confirmed targets, outside the HUD's clipped sidebar. */
export class MonsterPicker {
  readonly root = h('section', { class: 'monster-picker', hidden: true })
  private anchor: HTMLButtonElement | null = null

  get open() { return this.anchor !== null }

  toggle(anchor: HTMLButtonElement, label: string, group: readonly Billboard[],
    iconName: (tile: number) => string | undefined, inspect: (item: Billboard) => void,
    insets: { left: number; top: number; right: number; bottom: number } | undefined) {
    const sameAnchor = this.anchor === anchor
    this.close()
    if (sameAnchor) return
    this.anchor = anchor
    anchor.setAttribute('aria-expanded', 'true')
    const title = monsterPickerLabel(label)
    this.root.setAttribute('aria-label', title)
    const entries = group.map((item, i) => {
      const name = item.name ?? ''
      const details = monsterPickerDetails(item, iconName)
      const button = h('button', {
        type: 'button', 'aria-label': `${monsterInspectLabel(name, i, group.length)} · ${details}`,
      }, h('span', { class: 'monster-picker-index' }, `${i + 1}/${group.length}`),
      h('span', null, monsterGroupLabel(name, undefined, 1), h('small', null, details)))
      button.onclick = () => {
        if (this.anchor !== anchor || !this.root.contains(button)) return
        this.close(true)
        inspect(item)
      }
      return h('li', null, button)
    })
    this.root.replaceChildren(h('strong', null, title), h('ol', null, ...entries))

    const viewport = window.visualViewport
    const left = (viewport?.offsetLeft ?? 0) + (insets?.left ?? 0) + 8
    const top = (viewport?.offsetTop ?? 0) + (insets?.top ?? 0) + 8
    const right = (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth) - (insets?.right ?? 0) - 8
    const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - (insets?.bottom ?? 0) - 8
    this.root.style.maxWidth = `${Math.max(1, right - left)}px`
    this.root.style.maxHeight = `${Math.max(1, bottom - top)}px`
    this.root.hidden = false
    const at = anchor.getBoundingClientRect()
    const { width, height } = this.root.getBoundingClientRect()
    const y = at.bottom + 4 + height <= bottom ? at.bottom + 4 : at.top - 4 - height
    this.root.style.left = `${Math.max(left, Math.min(at.left, right - width))}px`
    this.root.style.top = `${Math.max(top, Math.min(y, bottom - height))}px`
    this.root.querySelector('button')?.focus({ preventScroll: true })
  }

  close(restoreFocus = false): boolean {
    const anchor = this.anchor
    if (!anchor) return false
    this.anchor = null
    this.root.hidden = true
    this.root.replaceChildren()
    anchor.setAttribute('aria-expanded', 'false')
    if (restoreFocus && anchor.isConnected) anchor.focus({ preventScroll: true })
    return true
  }

  dismissOutside(target: Element | null) {
    if (!this.root.contains(target) && target !== this.anchor) this.close()
  }
}
