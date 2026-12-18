import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { imageTools } from './index'
import {
  POSTER_FONTS,
  fontShorthand,
  measurePosterText,
  wrapLine,
  wrapText,
} from './lib/meme-text'
import {
  framesCsv,
  gridFrames,
  planGrid,
  sliceSheet,
  texturePackerJson,
  wastedPixels,
} from './lib/sprite-sheet'

/**
 * A canvas context that measures text without a real canvas.
 *
 * Every character is 0.6 of the font size wide, which is close enough to a
 * real font for the layout maths to be checked.
 */
function fakeContext() {
  let font = '700 16px sans-serif'
  return {
    get font() {
      return font
    },
    set font(value: string) {
      font = value
    },
    measureText(text: string) {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16)
      return { width: text.length * size * 0.6 } as TextMetrics
    },
  } as unknown as CanvasRenderingContext2D
}

const OPTIONS = {
  x: 0,
  y: 0,
  maxWidth: 200,
  maxFontSize: 40,
  fontFamily: 'Impact',
  fill: '#FFFFFF',
  stroke: '#000000',
  lineWidth: 4,
  uppercase: false,
  align: 'center' as const,
}

describe('poster text', () => {
  it('builds a font shorthand', () => {
    expect(fontShorthand(32, 'Impact')).toBe('700 32px Impact')
    expect(fontShorthand(32, 'Impact', '500')).toBe('500 32px Impact')
  })

  it('offers a list of fonts to choose from', () => {
    expect(POSTER_FONTS.length).toBeGreaterThan(3)
    for (const font of POSTER_FONTS) {
      expect(font.value).toBeTruthy()
      expect(font.label).toBeTruthy()
    }
  })

  it('wraps a line of words that fit the width', () => {
    const ctx = fakeContext()
    // At 16px each character is 9.6 wide, so 200px holds about 20 characters.
    const lines = wrapLine(ctx, 'one two three four five', 100)
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.join(' ')).toBe('one two three four five')
  })

  it('keeps a word that is longer than the line whole', () => {
    const ctx = fakeContext()
    const lines = wrapLine(ctx, 'supercalifragilistic word', 50)
    expect(lines[0]).toBe('supercalifragilistic')
  })

  it('wraps a paragraph and keeps blank lines', () => {
    const ctx = fakeContext()
    const lines = wrapText(ctx, 'first line\n\nsecond line', 500)
    expect(lines).toEqual(['first line', '', 'second line'])
  })

  it('measures a block without drawing anything', () => {
    const ctx = fakeContext()
    const block = measurePosterText(ctx, { ...OPTIONS, text: 'hello world', maxWidth: 400 })
    expect(block.lines).toEqual(['hello world'])
    expect(block.fontSize).toBe(40)
    expect(block.height).toBeGreaterThan(0)
    expect(block.width).toBeGreaterThan(0)
  })

  it('shrinks the font until the widest word fits', () => {
    const ctx = fakeContext()
    const block = measurePosterText(ctx, {
      ...OPTIONS,
      text: 'extraordinarily',
      maxWidth: 100,
      maxFontSize: 40,
    })
    expect(block.fontSize).toBeLessThan(40)
    expect(block.fontSize).toBeGreaterThanOrEqual(10)
  })

  it('wraps onto several lines when the text is long', () => {
    const ctx = fakeContext()
    const block = measurePosterText(ctx, {
      ...OPTIONS,
      text: 'a b c d e f g h i j k l m n o p',
      maxWidth: 120,
      maxFontSize: 30,
    })
    expect(block.lines.length).toBeGreaterThan(1)
    expect(block.height).toBeGreaterThan(30)
  })

  it('makes the text uppercase when asked', () => {
    const ctx = fakeContext()
    const block = measurePosterText(ctx, { ...OPTIONS, text: 'shout', uppercase: true })
    expect(block.lines).toEqual(['SHOUT'])
  })
})

describe('sprite sheet planning', () => {
  it('plans a grid that holds every frame', () => {
    const layout = planGrid(10, 4, 32, 32, 0)
    expect(layout.columns).toBe(4)
    expect(layout.rows).toBe(3)
    expect(layout.sheetWidth).toBe(128)
    expect(layout.sheetHeight).toBe(96)
  })

  it('never plans more columns than there are frames', () => {
    const layout = planGrid(2, 8, 16, 16, 0)
    expect(layout.columns).toBe(2)
    expect(layout.rows).toBe(1)
  })

  it('adds the gap between cells to the sheet size', () => {
    const layout = planGrid(4, 2, 32, 32, 2)
    expect(layout.sheetWidth).toBe(2 * 32 + 3 * 2)
    expect(layout.sheetHeight).toBe(2 * 32 + 3 * 2)
  })

  it('places the frames in reading order', () => {
    const layout = planGrid(4, 2, 32, 32, 0)
    const frames = gridFrames(layout, 4)
    expect(frames.map((frame) => [frame.x, frame.y])).toEqual([
      [0, 0],
      [32, 0],
      [0, 32],
      [32, 32],
    ])
    expect(frames[0].name).toBe('frame_000')
  })

  it('cuts a sheet into equal cells', () => {
    const cut = sliceSheet(128, 64, {
      mode: 'grid',
      columns: 4,
      rows: 2,
      cellWidth: 0,
      cellHeight: 0,
    })
    expect(cut.frames).toHaveLength(8)
    expect(cut.cellWidth).toBe(32)
    expect(cut.cellHeight).toBe(32)
    expect(cut.frames[4]).toMatchObject({ x: 0, y: 32, width: 32, height: 32 })
  })

  it('cuts a sheet by a fixed cell size', () => {
    const cut = sliceSheet(100, 100, {
      mode: 'fixed',
      columns: 0,
      rows: 0,
      cellWidth: 25,
      cellHeight: 50,
    })
    expect(cut.columns).toBe(4)
    expect(cut.rows).toBe(2)
    expect(cut.frames).toHaveLength(8)
  })

  it('writes the TexturePacker JSON format', () => {
    const json = JSON.parse(
      texturePackerJson(
        [{ name: 'frame_000', x: 0, y: 0, width: 32, height: 32 }],
        { image: 'sheet.png', width: 64, height: 64 },
      ),
    )
    expect(json.frames['frame_000.png'].frame).toEqual({ x: 0, y: 0, w: 32, h: 32 })
    expect(json.frames['frame_000.png'].rotated).toBe(false)
    expect(json.meta.image).toBe('sheet.png')
    expect(json.meta.size).toEqual({ w: 64, h: 64 })
  })

  it('writes a CSV of the frame rectangles', () => {
    const csv = framesCsv([
      { name: 'frame_000', x: 1, y: 2, width: 32, height: 48, source: 'walk.png' },
    ])
    const lines = csv.trim().split('\n')
    expect(lines[0]).toBe('name,x,y,width,height,source')
    expect(lines[1]).toBe('frame_000,1,2,32,48,walk.png')
  })

  it('reports the pixels that are not used by any frame', () => {
    const layout = planGrid(4, 2, 32, 32, 0)
    expect(wastedPixels(layout, 4 * 32 * 32)).toBe(0)
    expect(wastedPixels(layout, 32 * 32)).toBe(3 * 32 * 32)
  })
})

describe('the new image tools', () => {
  it('registers the meme, thumbnail and sprite sheet tools', () => {
    const ids = imageTools.map((tool) => tool.id)
    expect(ids).toContain('meme-generator')
    expect(ids).toContain('youtube-thumbnail-maker')
    expect(ids).toContain('sprite-sheet-maker')
  })

  it('gives every tool a unique id and slug', () => {
    expect(new Set(imageTools.map((tool) => tool.id)).size).toBe(imageTools.length)
    expect(new Set(imageTools.map((tool) => tool.slug)).size).toBe(imageTools.length)
  })

  it('gives every new tool a description, keywords and aliases', () => {
    for (const id of ['meme-generator', 'youtube-thumbnail-maker', 'sprite-sheet-maker']) {
      const tool = imageTools.find((entry) => entry.id === id)
      expect(tool, `${id} is missing`).toBeTruthy()
      expect(tool?.description.length ?? 0).toBeGreaterThan(30)
      expect(tool?.keywords.length ?? 0).toBeGreaterThan(2)
      expect(tool?.aliases.length ?? 0).toBeGreaterThan(2)
      expect(tool?.categoryId).toBe('images')
    }
  })

  it('loads and renders each new tool', async () => {
    for (const id of ['meme-generator', 'youtube-thumbnail-maker', 'sprite-sheet-maker']) {
      const tool = imageTools.find((entry) => entry.id === id)!
      const module = await tool.load()
      const view = render(<module.default tool={tool} params={new URLSearchParams()} />)
      expect(view.container.firstChild, `nothing rendered for ${id}`).toBeTruthy()
      view.unmount()
    }
  })
})
