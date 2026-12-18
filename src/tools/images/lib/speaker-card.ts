/**
 * Drawing a speaker card — the picture that announces a talk.
 *
 * The card follows the site's own look: a heavy black border, an offset
 * shadow, one accent colour and bold type.
 */

import { drawPosterText, measurePosterText } from './meme-text'
import { drawImageFitted } from './canvas'

export type SpeakerCardLayout = 'stack' | 'photo-left'

export interface SpeakerCardOptions {
  width: number
  height: number
  title: string
  speaker: string
  role: string
  event: string
  date: string
  photo: HTMLImageElement | null
  accent: string
  background: string
  textColour: string
  layout: SpeakerCardLayout
  fontFamily: string
  /** The thickness of the black border, in pixels. */
  border?: number
  /** How far the shadow sits from the card, in pixels. */
  shadow?: number
}

/**
 * Draw the card.
 *
 * Everything is positioned from the card's own size, so the same routine
 * works for a square card and a wide Open Graph image.
 */
export function drawSpeakerCard(
  ctx: CanvasRenderingContext2D,
  options: SpeakerCardOptions,
): void {
  const {
    width,
    height,
    title,
    speaker,
    role,
    event,
    date,
    photo,
    accent,
    background,
    textColour,
    layout,
    fontFamily,
  } = options

  const border = options.border ?? Math.round(Math.min(width, height) * 0.016)
  const shadow = options.shadow ?? Math.round(Math.min(width, height) * 0.02)

  ctx.save()

  // Offset shadow behind the card.
  ctx.fillStyle = '#171717'
  ctx.fillRect(shadow, shadow, width - shadow, height - shadow)

  // The card itself.
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width - shadow, height - shadow)

  const inner = {
    left: border,
    top: border,
    width: width - shadow - border * 2,
    height: height - shadow - border * 2,
  }

  if (layout === 'photo-left' && photo) {
    const side = Math.min(inner.width * 0.42, inner.height)
    ctx.save()
    ctx.beginPath()
    ctx.rect(inner.left, inner.top, side, inner.height)
    ctx.clip()
    drawImageFitted(ctx, photo, inner.left, inner.top, side, inner.height, 'cover')
    ctx.restore()

    ctx.strokeStyle = '#171717'
    ctx.lineWidth = border
    ctx.strokeRect(inner.left + border / 2, inner.top + border / 2, side - border, inner.height - border)

    // Accent strip down the right of the photo.
    ctx.fillStyle = accent
    ctx.fillRect(inner.left + side, inner.top, border * 2, inner.height)
  } else {
    // Accent bar across the top.
    const barHeight = Math.round(inner.height * 0.11)
    ctx.fillStyle = accent
    ctx.fillRect(inner.left, inner.top, inner.width, barHeight)
  }

  const textLeft = layout === 'photo-left' && photo
    ? inner.left + Math.min(inner.width * 0.42, inner.height) + border * 3
    : inner.left + border * 2
  const textWidth = inner.left + inner.width - border * 2 - textLeft
  const textTop = layout === 'photo-left' && photo
    ? inner.top + border * 2
    : inner.top + Math.round(inner.height * 0.11) + border * 2

  // Title.
  if (title.trim()) {
    drawPosterText(ctx, {
      text: title,
      x: textLeft,
      y: textTop,
      maxWidth: textWidth,
      maxFontSize: Math.round(inner.height * (layout === 'photo-left' ? 0.12 : 0.155)),
      minFontSize: 16,
      fontFamily,
      fontWeight: '700',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: false,
      align: 'left',
      lineHeight: 1.08,
    })
  }

  // Speaker block, anchored to the bottom of the card.
  const speakerSize = Math.round(inner.height * 0.075)
  const metaSize = Math.round(inner.height * 0.045)
  let y = inner.top + inner.height - border * 2

  if (date.trim()) {
    const block = measurePosterText(ctx, {
      text: date,
      x: textLeft,
      y: 0,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '600',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: true,
      align: 'left',
    })
    y -= block.height
    drawPosterText(ctx, {
      text: date,
      x: textLeft,
      y,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '600',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: true,
      align: 'left',
    })
    y -= Math.round(metaSize * 0.5)
  }

  if (event.trim()) {
    const block = measurePosterText(ctx, {
      text: event,
      x: textLeft,
      y: 0,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '600',
      fill: accent,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: true,
      align: 'left',
    })
    y -= block.height
    drawPosterText(ctx, {
      text: event,
      x: textLeft,
      y,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '600',
      fill: accent,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: true,
      align: 'left',
    })
    y -= Math.round(metaSize * 0.5)
  }

  if (role.trim()) {
    const block = measurePosterText(ctx, {
      text: role,
      x: textLeft,
      y: 0,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '500',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: false,
      align: 'left',
    })
    y -= block.height
    drawPosterText(ctx, {
      text: role,
      x: textLeft,
      y,
      maxWidth: textWidth,
      maxFontSize: metaSize,
      fontFamily,
      fontWeight: '500',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: false,
      align: 'left',
    })
    y -= Math.round(metaSize * 0.4)
  }

  if (speaker.trim()) {
    const block = measurePosterText(ctx, {
      text: speaker,
      x: textLeft,
      y: 0,
      maxWidth: textWidth,
      maxFontSize: speakerSize,
      fontFamily,
      fontWeight: '700',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: false,
      align: 'left',
    })
    y -= block.height
    drawPosterText(ctx, {
      text: speaker,
      x: textLeft,
      y,
      maxWidth: textWidth,
      maxFontSize: speakerSize,
      fontFamily,
      fontWeight: '700',
      fill: textColour,
      stroke: 'transparent',
      lineWidth: 0,
      uppercase: false,
      align: 'left',
    })
  }

  // The black frame sits on top of everything.
  ctx.strokeStyle = '#171717'
  ctx.lineWidth = border
  ctx.strokeRect(border / 2, border / 2, width - shadow - border, height - shadow - border)

  ctx.restore()
}
