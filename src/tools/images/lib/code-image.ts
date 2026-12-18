/**
 * Laying out and drawing a block of code.
 *
 * The text is split into tokens, the tokens are broken into visual lines that
 * fit the available width, and the result is drawn in a monospace font so
 * every column lines up.
 */

import { tokenize, tokenColour, type CodeTheme, type Language, type TokenKind } from './code-highlight'

export interface CodeSpan {
  kind: TokenKind
  value: string
}

export interface CodeLine {
  spans: CodeSpan[]
  text: string
  /** The number shown in the gutter, or `null` for a wrapped continuation. */
  number: number | null
  /** Whether this line is the tail of a line that was too long. */
  continuation: boolean
}

export interface CodeLayoutOptions {
  code: string
  language: Language
  /** The widest the text may be, in pixels. */
  maxWidth: number
  fontSize: number
  fontFamily: string
}

interface Cell {
  kind: TokenKind
  char: string
}

/** Split a token stream into cells, one per character. */
function toCells(code: string, language: Language): Cell[][] {
  const lines: Cell[][] = [[]]

  for (const token of tokenize(code, language)) {
    const parts = token.value.split('\n')
    parts.forEach((part, index) => {
      if (index > 0) lines.push([])
      for (const char of part) lines[lines.length - 1].push({ kind: token.kind, char })
    })
  }

  return lines
}

/** Group neighbouring cells of the same kind back into spans. */
function toSpans(cells: Cell[]): CodeSpan[] {
  const spans: CodeSpan[] = []
  for (const cell of cells) {
    const last = spans[spans.length - 1]
    if (last && last.kind === cell.kind) last.value += cell.char
    else spans.push({ kind: cell.kind, value: cell.char })
  }
  return spans
}

/**
 * Work out how the code will be laid out.
 *
 * Lines longer than `maxWidth` are wrapped; the continuation is marked so the
 * gutter can leave it without a line number.
 */
export function layoutCode(
  ctx: CanvasRenderingContext2D,
  options: CodeLayoutOptions,
): CodeLine[] {
  const { code, language, maxWidth, fontSize, fontFamily } = options

  ctx.save()
  ctx.font = `${fontSize}px ${fontFamily}`
  const charWidth = Math.max(1, ctx.measureText('0').width)
  ctx.restore()

  const maxChars = Math.max(8, Math.floor(maxWidth / charWidth))
  const raw = toCells(code, language)

  const result: CodeLine[] = []
  let lineNumber = 0

  raw.forEach((cells) => {
    lineNumber += 1
    if (cells.length === 0) {
      result.push({ spans: [], text: '', number: lineNumber, continuation: false })
      return
    }

    const chunks: Cell[][] = []
    for (let index = 0; index < cells.length; index += maxChars) {
      chunks.push(cells.slice(index, index + maxChars))
    }

    chunks.forEach((chunk, chunkIndex) => {
      result.push({
        spans: toSpans(chunk),
        text: chunk.map((cell) => cell.char).join(''),
        number: chunkIndex === 0 ? lineNumber : null,
        continuation: chunkIndex > 0,
      })
    })
  })

  return result
}

export interface CodeImageOptions extends CodeLayoutOptions {
  theme: CodeTheme
  /** Show the window chrome with traffic lights and a title. */
  showChrome: boolean
  /** Show the line-number gutter. */
  showLineNumbers: boolean
  /** The text in the window title bar. */
  title: string
  /** Padding inside the window, in pixels. */
  padding: number
  /** The widest the code may be, in pixels. */
  maxWidth: number
  /**
   * Draw only this many lines. The image is still measured for the whole
   * block, so the frame does not change size while the lines appear.
   */
  visibleLines?: number
  /**
   * Draw only this many characters, counted across the whole block. Used for
   * the typing effect — the frame keeps its full size while the text grows.
   */
  maxChars?: number
  /** The zero-based index of the line to tint, used while typing. */
  highlightLine?: number
}

export interface CodeImageMetrics {
  width: number
  height: number
  lineHeight: number
  chromeHeight: number
  gutterWidth: number
}

/** Work out the size of the image a block of code needs. */
export function measureCodeImage(
  ctx: CanvasRenderingContext2D,
  options: CodeImageOptions,
): CodeImageMetrics {
  const { fontSize, padding, showChrome, showLineNumbers, maxWidth } = options

  const chromeHeight = showChrome ? Math.round(fontSize * 2.4) : 0
  const lineHeight = Math.round(fontSize * 1.6)
  const lines = layoutCode(ctx, options)

  ctx.save()
  ctx.font = `${fontSize}px ${options.fontFamily}`
  const charWidth = Math.max(1, ctx.measureText('0').width)
  ctx.restore()

  const longest = lines.reduce((max, line) => Math.max(max, line.text.length), 0)
  const codeWidth = longest * charWidth
  const gutterWidth = showLineNumbers ? Math.round(charWidth * 4.6) : 0

  const width = Math.min(
    maxWidth,
    Math.max(240, Math.round(padding * 2 + gutterWidth + codeWidth)),
  )

  return {
    width,
    height: chromeHeight + padding * 2 + Math.max(1, lines.length) * lineHeight,
    lineHeight,
    chromeHeight,
    gutterWidth,
  }
}

/** Draw a block of code onto the canvas, with its background. */
export function drawCodeImage(
  ctx: CanvasRenderingContext2D,
  options: CodeImageOptions,
): CodeImageMetrics {
  const { theme, padding, showChrome, showLineNumbers, title, fontSize, fontFamily } = options
  const metrics = measureCodeImage(ctx, options)
  const lines = layoutCode(ctx, options)

  ctx.save()

  // Background.
  ctx.fillStyle = theme.background
  ctx.fillRect(0, 0, metrics.width, metrics.height)

  if (showChrome) {
    ctx.fillStyle = theme.chrome
    ctx.fillRect(0, 0, metrics.width, metrics.chromeHeight)
    ctx.fillStyle = theme.text
    ctx.globalAlpha = 0.12
    ctx.fillRect(0, metrics.chromeHeight - 1, metrics.width, 1)
    ctx.globalAlpha = 1

    const dotRadius = Math.max(3, Math.round(fontSize * 0.3))
    const dotGap = Math.round(dotRadius * 2.6)
    const dotY = Math.round(metrics.chromeHeight / 2)
    const colours = ['#FF5F57', '#FEBC2E', '#28C840']
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath()
      ctx.fillStyle = colours[index]
      ctx.arc(padding + index * dotGap, dotY, dotRadius, 0, Math.PI * 2)
      ctx.fill()
    }

    if (title.trim()) {
      ctx.fillStyle = theme.comment
      ctx.font = `600 ${Math.round(fontSize * 0.85)}px ${fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(title.trim(), metrics.width / 2, dotY)
    }
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = `${fontSize}px ${fontFamily}`
  const charWidth = Math.max(1, ctx.measureText('0').width)
  const top = metrics.chromeHeight + padding

  const limit = options.visibleLines === undefined ? lines.length : options.visibleLines
  const highlight = options.highlightLine
  let budget = options.maxChars

  lines.forEach((line, index) => {
    if (index >= limit) return
    if (budget !== undefined && budget <= 0) return
    const y = top + index * metrics.lineHeight + metrics.lineHeight / 2

    if (highlight === index) {
      ctx.fillStyle = theme.accent
      ctx.globalAlpha = 0.16
      ctx.fillRect(0, y - metrics.lineHeight / 2, metrics.width, metrics.lineHeight)
      ctx.globalAlpha = 1
    }

    if (showLineNumbers && line.number !== null) {
      ctx.fillStyle = theme.comment
      ctx.textAlign = 'right'
      ctx.fillText(String(line.number), padding + metrics.gutterWidth - Math.round(fontSize * 0.6), y)
      ctx.textAlign = 'left'
    }

    let x = padding + metrics.gutterWidth
    for (const span of line.spans) {
      if (budget !== undefined && budget <= 0) break
      const value = budget === undefined ? span.value : span.value.slice(0, budget)
      if (value.length === 0) break
      ctx.fillStyle = tokenColour(theme, span.kind)
      ctx.fillText(value, x, y)
      x += value.length * charWidth
      if (budget !== undefined) budget -= value.length
    }
  })

  ctx.restore()
  return metrics
}
