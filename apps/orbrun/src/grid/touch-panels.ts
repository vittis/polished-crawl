import type { TouchPanel, TouchPanelLayout } from '../settings'

type PanelBand = { left: readonly TouchPanel[]; right: readonly TouchPanel[] }
type PanelHeights = Record<TouchPanel, number>

/** Bands stack in order, with up to two independent columns within each band. */
export function touchPanelBands(layout: TouchPanelLayout, order: readonly TouchPanel[]): PanelBand[] {
  switch (layout) {
    case 'stacked': return [{ left: order, right: [] }]
    case 'split': return [{ left: order.slice(-1), right: order.slice(0, -1) }]
    case 'split-left': return [{ left: order.slice(0, -1), right: order.slice(-1) }]
    case 'rows-top':
    case 'rows-bottom': {
      const wide = { left: [order[1]], right: [] }
      const pair = { left: [order[0]], right: [order[2]] }
      return layout === 'rows-top' ? [wide, pair] : [pair, wide]
    }
  }
}

export function columnHeight(panels: readonly TouchPanel[], heights: PanelHeights) {
  return panels.reduce((height, panel) => height + heights[panel], 0)
}

/** When sizing a panel, reserve room for the other bands and its own column. */
export function touchPanelHeight(bands: readonly PanelBand[], heights: PanelHeights, sizing?: TouchPanel) {
  return bands.reduce((height, { left, right }) => {
    const leftHeight = columnHeight(left, heights)
    const rightHeight = columnHeight(right, heights)
    if (sizing && left.includes(sizing)) return height + leftHeight
    if (sizing && right.includes(sizing)) return height + rightHeight
    return height + Math.max(leftHeight, rightHeight)
  }, 0)
}
