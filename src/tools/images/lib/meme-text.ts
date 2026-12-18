/**
 * Text drawing for the poster-style tools.
 *
 * The meme and thumbnail tools both need the same thing: big, bold text that
 * shrinks until it fits, wraps onto several lines, and stays readable on top
 * of a photograph thanks to a heavy outline.
 */

export type TextAlign = 'left' | 'center' | 'right'

export interface PosterTextOptions {
  text: string
  /** The horizontal position of the text block. */
  x: number
  /** The vertical position of the text block. */
  y: number
  /** The widest the text may be. */
  maxWidth: number
  /** The largest font size to try. */
  maxFontSize: number
  /** The smallest font size to fall back to. */
  minFontSize?: number
  fontFamily: string
  fontWeight?: string
  fill: string
  stroke: string
  /** The width of the outline in pixels. */
  lineWidth: number
  uppercase: boolean
  align: TextAlign
  /** How much space there is between lines, as a fraction of the font size. */
  lineHeight?: number
  /** Draw a soft shadow behind the text. */
  shadow?: boolean
}

/** The result of drawing a block of text. */
export interface TextBlock {
  /** The font size that was used. */
  fontSize: number
  /** The lines that were drawn. */
  lines: string[]
  /** The height of the whole block, in pixels. */
  height: number
  /** The width of the widest line, in pixels. */
  width: number
}

/** Build a CSS font shorthand. */
export function fontShorthand(size: number, family: string, weight = '700'): string {
  return `${weight} ${Math.round(size)}px ${family}`
}

/**
 * Split a line of text into the words that fit within `maxWidth`.
 *
 * Words longer than the line are left whole rather than being cut in half.
 */
export function wrapLine(ctx: CanvasRenderingContext2D, line: string, maxWidth: number): string[] {
  const words = line.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

/**
 * Wrap a whole paragraph into lines.
 */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = []
  for (const paragraph of text.split('\n')) {
    const trimmed = paragraph.trim()
    if (!trimmed) {
      out.push('')
      continue
    }
    out.push(...wrapLine(ctx, trimmed, maxWidth))
  }
  return out
}

/**
 * Work out how a block of text will be laid out.
 *
 * The font shrinks until the longest word fits the width, the text is then
 * wrapped into lines. Nothing is drawn.
 */
export function measurePosterText(
  ctx: CanvasRenderingContext2D,
  options: PosterTextOptions,
): TextBlock {
  const {
    maxWidth,
    maxFontSize,
    minFontSize = 10,
    fontFamily,
    fontWeight = '700',
    uppercase,
    lineHeight = 1.05,
  } = options

  const content = uppercase ? options.text.toUpperCase() : options.text

  // Shrink the font until the longest word fits on one line.
  let fontSize = maxFontSize
  ctx.font = fontShorthand(fontSize, fontFamily, fontWeight)
  const words = content.split(/\s+/).filter(Boolean)
  let widest = 0
  for (const word of words) {
    const width = ctx.measureText(word).width
    if (width > widest) widest = width
  }
  if (widest > maxWidth && widest > 0) {
    fontSize = Math.max(minFontSize, Math.floor((fontSize * maxWidth) / widest))
  }
  ctx.font = fontShorthand(fontSize, fontFamily, fontWeight)

  const lines = wrapText(ctx, content, maxWidth)
  const lineHeightPx = fontSize * lineHeight

  let widestLine = 0
  for (const line of lines) {
    widestLine = Math.max(widestLine, ctx.measureText(line).width)
  }

  return {
    fontSize,
    lines,
    height: lines.length * lineHeightPx,
    width: widestLine,
  }
}

/**
 * Draw a block of text with a heavy outline.
 *
 * Every line is stroked before it is filled so the outline never covers the
 * letter itself.
 */
export function drawPosterText(
  ctx: CanvasRenderingContext2D,
  options: PosterTextOptions,
): TextBlock {
  const {
    x,
    y,
    maxWidth,
    fontFamily,
    fontWeight = '700',
    fill,
    stroke,
    lineWidth,
    align,
    shadow = false,
  } = options

  const block = measurePosterText(ctx, options)
  const lineHeightPx = block.fontSize * (options.lineHeight ?? 1.05)

  ctx.save()
  ctx.textAlign = align
  ctx.textBaseline = 'top'
  ctx.lineJoin = 'round'
  ctx.miterLimit = 2
  ctx.font = fontShorthand(block.fontSize, fontFamily, fontWeight)

  block.lines.forEach((line, index) => {
    const lineY = y + index * lineHeightPx
    // Every line is centred on the same point, so wrapped text stays centred.
    let lineX = x
    if (align === 'center') lineX = x + maxWidth / 2
    else if (align === 'right') lineX = x + maxWidth

    if (shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
      ctx.shadowBlur = Math.max(2, block.fontSize / 6)
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = Math.max(1, block.fontSize / 16)
    }

    if (stroke && lineWidth > 0) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = lineWidth
      ctx.strokeText(line, lineX, lineY)
    }
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
    ctx.fillStyle = fill
    ctx.fillText(line, lineX, lineY)
  })

  ctx.restore()

  return block
}

/** The fonts the poster tools offer. */
export const POSTER_FONTS: Array<{ value: string; label: string }> = [
  { value: 'Impact, "Arial Black", "Haettenschweiler", sans-serif', label: 'Impact (the meme font)' },
  { value: '"Arial Black", "Arial Bold", Gadget, sans-serif', label: 'Arial Black' },
  { value: '"Space Grotesk", Inter, sans-serif', label: 'Space Grotesk' },
  { value: 'Georgia, "Times New Roman", serif', label: 'Georgia (serif)' },
  { value: '"Courier New", Courier, monospace', label: 'Courier (mono)' },
]
