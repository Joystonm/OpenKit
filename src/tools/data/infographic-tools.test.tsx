import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { dataTools } from './index'
import {
  itemColours,
  largestValue,
  numericValue,
  parseItems,
  planBars,
  planTiles,
  valuePrecision,
} from './lib/infographic'

describe('reading the infographic items', () => {
  it('reads one item per line', () => {
    const items = parseItems('Revenue | £412,000 | up 9%\nCustomers | 1,284')
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ label: 'Revenue', value: '£412,000', note: 'up 9%' })
    expect(items[1]).toMatchObject({ label: 'Customers', value: '1,284', note: '' })
  })

  it('ignores blank lines', () => {
    expect(parseItems('a | 1\n\n\nb | 2\n')).toHaveLength(2)
  })

  it('ignores a line with nothing on it', () => {
    expect(parseItems('   \n  |  \n')).toHaveLength(0)
  })

  it('reads a colour from a fourth part', () => {
    const items = parseItems('Revenue | 100 | note | #FFE45C')
    expect(items[0].colour).toBe('#FFE45C')
  })

  it('leaves the colour unset when the fourth part is not one', () => {
    const items = parseItems('Revenue | 100 | note | yellow')
    expect(items[0].colour).toBeUndefined()
  })
})

describe('reading the numbers', () => {
  it('finds the number inside a value', () => {
    expect(numericValue('£412,000')).toBe(412000)
    expect(numericValue('1,284')).toBe(1284)
    expect(numericValue('9.5%')).toBe(9.5)
  })

  it('returns nothing when there is no number', () => {
    expect(numericValue('no digits')).toBeNull()
    expect(numericValue('')).toBeNull()
  })

  it('finds the largest value', () => {
    const items = parseItems('a | 10\nb | 90\nc | 40')
    expect(largestValue(items)).toBe(90)
    expect(largestValue([])).toBe(0)
  })

  it('counts the decimals in a value', () => {
    expect(valuePrecision('9.5%')).toBe(1)
    expect(valuePrecision('412,000')).toBe(0)
    expect(valuePrecision('1.234')).toBe(3)
  })
})

describe('the colours of the items', () => {
  it('uses the palette in order', () => {
    const items = parseItems('a | 1\nb | 2\nc | 3')
    expect(itemColours(items, ['#111111', '#222222', '#333333'])).toEqual([
      '#111111',
      '#222222',
      '#333333',
    ])
  })

  it('wraps around when there are more items than colours', () => {
    const items = parseItems('a | 1\nb | 2\nc | 3')
    expect(itemColours(items, ['#111111', '#222222'])[2]).toBe('#111111')
  })

  it('keeps a colour the item set for itself', () => {
    const items = parseItems('a | 1 | | #ABCDEF')
    expect(itemColours(items, ['#111111'])[0]).toBe('#ABCDEF')
  })
})

describe('the layout of the tiles', () => {
  it('divides the space into equal cells', () => {
    const tiles = planTiles(4, 200, 200, 2, 0)
    expect(tiles).toHaveLength(4)
    expect(tiles[0]).toMatchObject({ x: 0, y: 0, width: 100, height: 100 })
    expect(tiles[3]).toMatchObject({ x: 100, y: 100, width: 100, height: 100 })
  })

  it('leaves room for the gap between cells', () => {
    const tiles = planTiles(2, 200, 100, 1, 10)
    expect(tiles[0].width).toBe(180)
    expect(tiles[0].x).toBe(10)
    expect(tiles[0].height).toBe(35)
    expect(tiles[1].x).toBe(10)
    expect(tiles[1].y).toBe(55)
  })

  it('never makes more columns than there are items', () => {
    const tiles = planTiles(2, 200, 200, 8, 0)
    expect(tiles[0].width).toBe(100)
    expect(tiles[1].y).toBe(0)
  })

  it('returns nothing when there are no items', () => {
    expect(planTiles(0, 200, 200, 2, 0)).toHaveLength(0)
  })
})

describe('the layout of the bars', () => {
  it('makes the longest bar fill the whole track', () => {
    const items = parseItems('a | 10\nb | 20\nc | 5')
    const bars = planBars(items, 300, 150, 0)
    expect(bars[1].ratio).toBe(1)
    expect(bars[0].ratio).toBe(0.5)
    expect(bars[2].ratio).toBe(0.25)
  })

  it('gives an item with no number an empty bar', () => {
    const items = parseItems('a | 10\nb | no number')
    const bars = planBars(items, 300, 100, 0)
    expect(bars[1].ratio).toBe(0)
  })

  it('divides the height between the rows', () => {
    const items = parseItems('a | 1\nb | 2\nc | 3')
    const bars = planBars(items, 300, 150, 0)
    expect(bars[0].height).toBe(50)
    expect(bars[1].y).toBe(50)
  })
})

describe('the infographic maker', () => {
  it('is registered in the data category', () => {
    const tool = dataTools.find((entry) => entry.id === 'infographic-maker')
    expect(tool).toBeTruthy()
    expect(tool?.name).toBe('Infographic Maker')
    expect(tool?.categoryId).toBe('data')
  })

  it('gives the tool a description, keywords and aliases', () => {
    const tool = dataTools.find((entry) => entry.id === 'infographic-maker')!
    expect(tool.description.length).toBeGreaterThan(30)
    expect(tool.keywords.length).toBeGreaterThan(2)
    expect(tool.aliases.length).toBeGreaterThan(2)
  })

  it('loads and renders', async () => {
    const tool = dataTools.find((entry) => entry.id === 'infographic-maker')!
    const module = await tool.load()
    const view = render(<module.default tool={tool} params={new URLSearchParams()} />)
    expect(view.container.firstChild).toBeTruthy()
    view.unmount()
  })
})
