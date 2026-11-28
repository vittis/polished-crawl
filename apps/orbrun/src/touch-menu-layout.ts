import type { TouchLabel } from './bindings'

/** Rows count up from the bottom edge shared by the menu and the compass. */
interface Place {
  label: TouchLabel
  row: number
  col: number
  width: number
  height: number
}

export function touchMenuLayout(actions: readonly TouchLabel[], columns: number, compass: boolean, more: boolean, anchor?: Pick<Place, 'label' | 'row' | 'col'>) {
  const back = actions.find(l => l.cell === 'esc')
  const select = actions.find(l => l.cell === 'select')
  const confirm = actions.find(l => l.button === 'START')
  const primary = anchor?.label ?? select ?? actions.find(l => l.lit) ?? confirm ?? actions.find(l => l.fresh) ?? (actions.length === 1 ? back : undefined)
  const rows = Math.max(compass ? 3 : 1, primary ? (more ? 3 : 2) : 1, Math.ceil(actions.length / columns))
  const places: Place[] = []
  const occupied = new Set<number>()
  let remaining = actions.length

  const place = (label: TouchLabel, row: number, col: number, width: number, height: number) => {
    const cells: number[] = []
    for (let y = row; y < row + height; y++) {
      for (let x = col; x < col + width; x++) cells.push(y * columns + x)
    }
    if (cells.some(cell => occupied.has(cell))) return false
    for (const cell of cells) occupied.add(cell)
    places.push({ label, row, col, width, height })
    remaining--
    return true
  }
  const fit = (label: TouchLabel, width: number, height: number, fromLeft = false) => {
    if (width * height + remaining - 1 > rows * columns - occupied.size) return false
    for (let row = 0; row <= rows - height; row++) {
      for (let offset = 0; offset <= columns - width; offset++) {
        const col = fromLeft ? offset : columns - width - offset
        if (place(label, row, col, width, height)) return true
      }
    }
    return false
  }

  const prominent = (label: TouchLabel) => fit(label, 2, 2) || fit(label, 2, 1) || fit(label, 1, 2) || fit(label, 1, 1)
  const anchored = anchor && actions.length + 3 <= rows * columns
  if (anchored) place(anchor.label, Math.min(anchor.row, rows - 2), Math.min(anchor.col, columns - 2), 2, 2)
  if (back && back !== primary) fit(back, 1, 1, true)
  if (primary && !anchored && !(more && fit(primary, 3, 3))) prominent(primary)
  if (confirm && confirm !== primary) prominent(confirm)
  for (const label of actions) {
    if (label !== primary && label !== confirm && label !== back && (label.lit || label.fresh || label.reserveProminence)) prominent(label)
  }
  for (const label of [...actions].reverse()) {
    if (places.some(place => place.label === label)) continue
    if (label.span && fit(label, label.span, 1)) continue
    fit(label, 1, 1)
  }
  return { rows, places }
}
