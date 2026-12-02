import type { TouchPanel, TouchPanelLayout } from '../settings'

export function touchPanelColumns(layout: TouchPanelLayout, order: readonly TouchPanel[]): { left: readonly TouchPanel[]; right: readonly TouchPanel[] } {
  return layout === 'split' ? { left: order.slice(-1), right: order.slice(0, -1) } : { left: order, right: [] }
}
