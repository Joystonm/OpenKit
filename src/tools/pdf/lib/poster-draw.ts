import { rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib'

/**
 * Shared drawing helpers for the poster-style PDF tools (the LinkedIn
 * carousel and the conference badge).
 *
 * Everything is drawn with `pdf-lib`'s own operators, so the finished file is
 * a normal vector PDF with selectable text.
 */

/** Turn a `#rrggbb` string into a pdf-lib colour. */
export function hexToRgb(hex: string): RGB {
  const clean = hex.trim().replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((character) => character + character)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const value = Number.parseInt(full, 16)
  if (!Number.isFinite(value)) return rgb(0, 0, 0)
  return rgb(
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  )
}

/** Break a paragraph into lines that fit the given width. */
export function wrapText(
  font: PDFFont,
  text: string,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter((word) => word.length > 0)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let current: string[] = []
    for (const word of words) {
      const candidate = [...current, word]
      if (current.length > 0 && font.widthOfTextAtSize(candidate.join(' '), size) > maxWidth) {
        lines.push(current.join(' '))
        current = [word]
      } else {
        current = candidate
      }
    }
    if (current.length) lines.push(current.join(' '))
  }
  return lines
}

/**
 * Shrink the font until the text fits in one line.
 *
 * Returns the size that was used, so the caller can draw with it.
 */
export function fitSingleLine(
  font: PDFFont,
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize = 8,
): number {
  let size = maxSize
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 1
  }
  return size
}

/**
 * Shrink the font until the whole paragraph fits in `maxLines` lines.
 */
export function fitParagraph(
  font: PDFFont,
  text: string,
  maxWidth: number,
  maxSize: number,
  maxLines: number,
  minSize = 8,
): { size: number; lines: string[] } {
  let size = maxSize
  let lines = wrapText(font, text, size, maxWidth)
  while (size > minSize && lines.length > maxLines) {
    size -= 1
    lines = wrapText(font, text, size, maxWidth)
  }
  return { size, lines: lines.slice(0, maxLines) }
}

/** Draw a filled rectangle. */
export function fillRect(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number,
  colour: RGB,
): void {
  page.drawRectangle({ x, y, width, height, color: colour })
}

/** Draw a rectangle with a thick outline. */
export function strokeRect(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number,
  colour: RGB,
  lineWidth = 3,
): void {
  page.drawRectangle({
    x,
    y,
    width,
    height,
    borderColor: colour,
    borderWidth: lineWidth,
  })
}

/**
 * Draw a rectangle with a hard offset shadow — the neo-brutalist look.
 */
export function drawBlock(
  page: PDFPage,
  options: {
    x: number
    y: number
    width: number
    height: number
    fill?: RGB
    border?: RGB
    lineWidth?: number
    shadowOffset?: number
    shadowColour?: RGB
  },
): void {
  const {
    x,
    y,
    width,
    height,
    fill,
    border,
    lineWidth = 3,
    shadowOffset = 6,
    shadowColour = rgb(0.09, 0.09, 0.09),
  } = options

  if (shadowOffset > 0) {
    fillRect(page, x + shadowOffset, y - shadowOffset, width, height, shadowColour)
  }
  if (fill) fillRect(page, x, y, width, height, fill)
  if (border) strokeRect(page, x, y, width, height, border, lineWidth)
}

/** Draw a line of text and return the width it took. */
export function drawText(
  page: PDFPage,
  text: string,
  options: {
    x: number
    y: number
    size: number
    font: PDFFont
    colour: RGB
    align?: 'left' | 'center' | 'right'
    width?: number
  },
): number {
  const { x, y, size, font, colour, align = 'left', width } = options
  const textWidth = font.widthOfTextAtSize(text, size)
  let drawX = x
  if (align !== 'left' && typeof width === 'number') {
    if (align === 'center') drawX = x + (width - textWidth) / 2
    else drawX = x + width - textWidth
  }
  page.drawText(text, { x: drawX, y, size, font, color: colour })
  return textWidth
}

/**
 * Draw a QR code as a matrix of filled squares.
 *
 * The matrix is the same format the `qrcode` library produces: a square array
 * of booleans, `true` meaning a dark module.
 */
export function drawQrMatrix(
  page: PDFPage,
  matrix: boolean[][],
  options: {
    x: number
    y: number
    size: number
    dark: RGB
    light?: RGB
  },
): void {
  const { x, y, size, dark, light } = options
  const rows = matrix.length
  if (rows === 0) return
  const columns = matrix[0].length
  if (columns === 0) return
  const module = size / rows

  if (light) fillRect(page, x, y, size, size, light)

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (!matrix[row][column]) continue
      fillRect(
        page,
        x + column * module,
        y + (rows - 1 - row) * module,
        module,
        module,
        dark,
      )
    }
  }
}
