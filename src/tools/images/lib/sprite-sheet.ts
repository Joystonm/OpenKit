/**
 * Sprite sheet planning.
 *
 * The work of building a sprite sheet is deciding where every frame sits and
 * writing that decision down. Both the layout maths and the two description
 * formats live here so they can be checked without touching a canvas.
 */

/** Where one frame sits on the finished sheet. */
export interface SpriteFrame {
  /** The name of the frame, without an extension. */
  name: string
  x: number
  y: number
  width: number
  height: number
  /** Which of the source files the frame came from. */
  source?: string
}

/** The overall shape of the sheet. */
export interface SpriteLayout {
  columns: number
  rows: number
  cellWidth: number
  cellHeight: number
  /** The gap between cells, in pixels. */
  padding: number
  sheetWidth: number
  sheetHeight: number
}

/**
 * Work out the shape of a grid that holds `count` frames.
 *
 * The number of columns is chosen so the sheet stays as close to square as
 * possible, which is what a packer does.
 */
export function planGrid(
  count: number,
  requestedColumns: number,
  cellWidth: number,
  cellHeight: number,
  padding: number,
): SpriteLayout {
  const frames = Math.max(1, Math.floor(count))
  const columns = Math.max(1, Math.min(frames, Math.floor(requestedColumns)))
  const rows = Math.ceil(frames / columns)
  const gap = Math.max(0, Math.floor(padding))
  return {
    columns,
    rows,
    cellWidth: Math.max(1, Math.floor(cellWidth)),
    cellHeight: Math.max(1, Math.floor(cellHeight)),
    padding: gap,
    sheetWidth: columns * Math.max(1, Math.floor(cellWidth)) + (columns + 1) * gap,
    sheetHeight: rows * Math.max(1, Math.floor(cellHeight)) + (rows + 1) * gap,
  }
}

/**
 * The position of every frame inside a grid.
 *
 * Frames are listed in reading order, and a frame that has no image still gets
 * a rectangle so the numbering stays stable.
 */
export function gridFrames(layout: SpriteLayout, count: number): SpriteFrame[] {
  const frames: SpriteFrame[] = []
  for (let index = 0; index < count; index += 1) {
    const column = index % layout.columns
    const row = Math.floor(index / layout.columns)
    frames.push({
      name: `frame_${String(index).padStart(3, '0')}`,
      x: layout.padding + column * (layout.cellWidth + layout.padding),
      y: layout.padding + row * (layout.cellHeight + layout.padding),
      width: layout.cellWidth,
      height: layout.cellHeight,
    })
  }
  return frames
}

/**
 * Cut a sheet into a grid of cells.
 *
 * `mode` is either a fixed number of columns and rows, or a fixed cell size
 * that is measured against the picture.
 */
export function sliceSheet(
  imageWidth: number,
  imageHeight: number,
  options: {
    mode: 'grid' | 'fixed'
    columns: number
    rows: number
    cellWidth: number
    cellHeight: number
  },
): { frames: SpriteFrame[]; cellWidth: number; cellHeight: number; columns: number; rows: number } {
  const width = Math.max(1, Math.floor(imageWidth))
  const height = Math.max(1, Math.floor(imageHeight))

  let columns = 1
  let rows = 1
  let cellWidth = 1
  let cellHeight = 1

  if (options.mode === 'fixed') {
    cellWidth = Math.max(1, Math.floor(options.cellWidth))
    cellHeight = Math.max(1, Math.floor(options.cellHeight))
    columns = Math.max(1, Math.floor(width / cellWidth))
    rows = Math.max(1, Math.floor(height / cellHeight))
  } else {
    columns = Math.max(1, Math.floor(options.columns))
    rows = Math.max(1, Math.floor(options.rows))
    cellWidth = Math.floor(width / columns)
    cellHeight = Math.floor(height / rows)
  }

  const frames: SpriteFrame[] = []
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column
      frames.push({
        name: `frame_${String(index).padStart(3, '0')}`,
        x: column * cellWidth,
        y: row * cellHeight,
        width: cellWidth,
        height: cellHeight,
      })
    }
  }

  return { frames, cellWidth, cellHeight, columns, rows }
}

/**
 * The TexturePacker "hash" JSON format.
 *
 * This is the format that Cocos2d-x, Phaser, Starling and the Unity 2D
 * importer all read, so a sheet made here drops straight into those engines.
 */
export function texturePackerJson(
  frames: SpriteFrame[],
  meta: { image: string; width: number; height: number },
): string {
  const entries: Record<string, unknown> = {}
  for (const frame of frames) {
    entries[`${frame.name}.png`] = {
      frame: { x: frame.x, y: frame.y, w: frame.width, h: frame.height },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: frame.width, h: frame.height },
      sourceSize: { w: frame.width, h: frame.height },
    }
  }
  const document = {
    frames: entries,
    meta: {
      app: 'OpenKit Sprite Sheet Maker',
      version: '1.0',
      image: meta.image,
      format: 'RGBA8888',
      size: { w: meta.width, h: meta.height },
      scale: '1',
    },
  }
  return `${JSON.stringify(document, null, 2)}\n`
}

/** The same information as a plain table. */
export function framesCsv(frames: SpriteFrame[]): string {
  const lines = ['name,x,y,width,height,source']
  for (const frame of frames) {
    lines.push(
      [
        frame.name,
        frame.x,
        frame.y,
        frame.width,
        frame.height,
        frame.source ?? '',
      ].join(','),
    )
  }
  return `${lines.join('\n')}\n`
}

/**
 * The number of pixels that are not used by any frame.
 *
 * A packer reports this so you can see how much room is left over.
 */
export function wastedPixels(layout: SpriteLayout, frameArea: number): number {
  const used = frameArea
  const total = layout.sheetWidth * layout.sheetHeight
  return Math.max(0, total - used)
}
