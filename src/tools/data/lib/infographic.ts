/**
 * The layout maths for the infographic maker.
 *
 * Everything here is plain arithmetic on numbers so the geometry can be
 * checked without a canvas.
 */

/** One thing shown on the infographic. */
export interface InfographicItem {
  /** The name of the thing. */
  label: string
  /** The number or phrase shown next to it. */
  value: string
  /** A small note under the value. */
  note: string
  /** The colour of this item, if the caller set one. */
  colour?: string
}

/**
 * Parse the items out of a block of text.
 *
 * One item per line, with the parts separated by a pipe:
 * `Revenue | £42,000 | up 12% year on year`
 */
export function parseItems(text: string): InfographicItem[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim())
      const label = parts[0] ?? ''
      const value = parts[1] ?? ''
      const note = parts.slice(2).join(' | ')
      const colour = parts[3] && parts[3].startsWith('#') ? parts[3] : undefined
      return { label, value, note, colour }
    })
    .filter((item) => item.label || item.value)
}

/** The number in a value, if there is one. */
export function numericValue(value: string): number | null {
  const cleaned = value.replace(/[^0-9.,-]/g, '')
  if (!cleaned) return null
  const normalised = cleaned.replace(/,/g, '')
  const parsed = Number.parseFloat(normalised)
  return Number.isFinite(parsed) ? parsed : null
}

/** The largest number among the items. */
export function largestValue(items: InfographicItem[]): number {
  let largest = 0
  for (const item of items) {
    const value = numericValue(item.value)
    if (value !== null && Math.abs(value) > largest) largest = Math.abs(value)
  }
  return largest
}

/** The colour of each item, taken from the palette where none was given. */
export function itemColours(items: InfographicItem[], palette: string[]): string[] {
  return items.map((item, index) => {
    if (item.colour) return item.colour
    if (palette.length === 0) return '#FFE45C'
    return palette[index % palette.length]
  })
}

/** Where one statistic tile sits. */
export interface TileBox {
  x: number
  y: number
  width: number
  height: number
  /** Which item this tile belongs to. */
  index: number
}

/**
 * Lay the statistic tiles out in a grid.
 *
 * The grid is as square as possible so the tiles do not end up as one long
 * thin row.
 */
export function planTiles(
  count: number,
  width: number,
  height: number,
  columns: number,
  gap: number,
): TileBox[] {
  const items = Math.max(0, Math.floor(count))
  if (items === 0) return []
  const cols = Math.max(1, Math.min(items, Math.floor(columns)))
  const rows = Math.ceil(items / cols)
  const cellWidth = (width - gap * (cols + 1)) / cols
  const cellHeight = (height - gap * (rows + 1)) / rows
  const boxes: TileBox[] = []
  for (let index = 0; index < items; index += 1) {
    const column = index % cols
    const row = Math.floor(index / cols)
    boxes.push({
      x: gap + column * (cellWidth + gap),
      y: gap + row * (cellHeight + gap),
      width: cellWidth,
      height: cellHeight,
      index,
    })
  }
  return boxes
}

/** Where one bar sits and how long it is. */
export interface BarBox {
  x: number
  y: number
  width: number
  height: number
  /** The bar length as a fraction of the track. */
  ratio: number
  index: number
}

/**
 * Lay out horizontal bars.
 *
 * The longest bar fills the whole track, so the bars are always in
 * proportion to each other.
 */
export function planBars(
  items: InfographicItem[],
  width: number,
  height: number,
  gap: number,
): BarBox[] {
  const maximum = largestValue(items)
  const rows = Math.max(1, items.length)
  const rowHeight = (height - gap * (rows + 1)) / rows
  const track = width
  return items.map((item, index) => {
    const value = numericValue(item.value)
    const ratio = maximum > 0 && value !== null ? Math.min(1, Math.abs(value) / maximum) : 0
    return {
      x: gap,
      y: gap + index * (rowHeight + gap),
      width: track,
      height: rowHeight,
      ratio,
      index,
    }
  })
}

/** The number of decimals a value is shown with. */
export function valuePrecision(value: string): number {
  const match = value.replace(/[^0-9.,]/g, '').match(/\.(\d+)/)
  return match ? match[1].length : 0
}
