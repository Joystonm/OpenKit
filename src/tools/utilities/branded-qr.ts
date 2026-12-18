/**
 * A QR code with a brand frame, a logo and a label drawn around it.
 *
 * The QR matrix itself comes from the `qrcode` package; everything around it
 * is drawn here on a canvas. The logo is a local file — it is never uploaded.
 */

import { toCanvas } from 'qrcode'
import { getContext } from '../images/lib/canvas'

export type BrandedQrErrorLevel = 'L' | 'M' | 'Q' | 'H'

export interface BrandedQrOptions {
  /** The text or URL encoded in the code. */
  content: string
  /** The width of the QR itself, in pixels. */
  qrSize: number
  /** The colour of the QR modules. */
  dark: string
  /** The colour behind the QR modules. */
  light: string
  /** The colour of the frame around the code. */
  frameColour: string
  /** The frame thickness in pixels. */
  frameWidth: number
  /** The radius of the rounded corners, in pixels. */
  cornerRadius: number
  /** The logo drawn in the middle, as a fraction of the QR size (0 disables it). */
  logoScale: number
  /** The logo image, when one has been chosen. */
  logo: HTMLImageElement | null
  /** The caption printed under the code. */
  label: string
  /** The colour of the caption. */
  labelColour: string
  /** The colour behind the caption. */
  labelBackground: string
}

/** The default options for the branded QR tool. */
export const DEFAULT_BRANDED_QR: BrandedQrOptions = {
  content: 'https://openkit.app',
  qrSize: 420,
  dark: '#171717',
  light: '#FFFFFF',
  frameColour: '#171717',
  frameWidth: 10,
  cornerRadius: 0,
  logoScale: 0,
  logo: null,
  label: 'Scan to open',
  labelColour: '#FFFFFF',
  labelBackground: '#171717',
}

/** The height of the caption band, in pixels. */
const LABEL_HEIGHT = 64
/** The quiet space kept between the code and the frame, in pixels. */
const QUIET = 12

export interface BrandedQrLayout {
  width: number
  height: number
  /** Where the QR is drawn. */
  qrX: number
  qrY: number
  /** Where the caption band starts. */
  labelY: number
  /** The height of the caption band. */
  labelHeight: number
}

/** Work out how large the finished image will be. */
export function brandedQrLayout(options: BrandedQrOptions): BrandedQrLayout {
  const frame = Math.max(0, Math.round(options.frameWidth))
  const quiet = QUIET
  const hasLabel = options.label.trim().length > 0
  const width = options.qrSize + (frame + quiet) * 2
  const height = options.qrSize + (frame + quiet) * 2 + (hasLabel ? LABEL_HEIGHT : 0)
  const qrX = frame + quiet
  const qrY = frame + quiet
  return {
    width,
    height,
    qrX,
    qrY,
    labelY: qrY + options.qrSize + quiet,
    labelHeight: hasLabel ? LABEL_HEIGHT : 0,
  }
}

/**
 * Render the QR matrix onto its own canvas.
 *
 * A logo is only scannable when the code can lose a good part of its data, so
 * the error correction is raised to `H` whenever a logo is used.
 */
export async function renderQrCanvas(
  options: BrandedQrOptions,
  errorLevel: BrandedQrErrorLevel,
): Promise<HTMLCanvasElement> {
  const level = options.logo && options.logoScale > 0 ? 'H' : errorLevel
  const canvas = document.createElement('canvas')
  await toCanvas(canvas, options.content, {
    width: options.qrSize,
    margin: 4,
    errorCorrectionLevel: level,
    color: { dark: options.dark, light: options.light },
  })
  return canvas
}

/** Draw a rounded rectangle path. */
function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
  if (r <= 0) {
    ctx.rect(x, y, width, height)
    return
  }
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/**
 * Compose the finished image.
 *
 * The card is drawn as a solid frame colour, the inside is knocked back out in
 * the light colour, the QR is placed in the middle, the logo sits on top of it
 * with a light backing square so it does not swallow the modules underneath,
 * and the caption runs along the bottom.
 */
export function composeBrandedQr(
  target: HTMLCanvasElement,
  qr: HTMLCanvasElement,
  options: BrandedQrOptions,
): void {
  const layout = brandedQrLayout(options)
  target.width = layout.width
  target.height = layout.height

  const ctx = getContext(target)
  const frame = Math.max(0, Math.round(options.frameWidth))

  // The frame.
  ctx.fillStyle = options.frameColour
  roundedRect(ctx, 0, 0, layout.width, layout.height, options.cornerRadius)
  ctx.fill()

  // The inside.
  ctx.fillStyle = options.light
  roundedRect(
    ctx,
    frame,
    frame,
    layout.width - frame * 2,
    layout.height - frame * 2,
    Math.max(0, options.cornerRadius - frame),
  )
  ctx.fill()

  // The code.
  ctx.drawImage(qr, layout.qrX, layout.qrY, options.qrSize, options.qrSize)

  // The logo.
  if (options.logo && options.logoScale > 0) {
    const logoSize = Math.round(options.qrSize * options.logoScale)
    const logoX = layout.qrX + (options.qrSize - logoSize) / 2
    const logoY = layout.qrY + (options.qrSize - logoSize) / 2
    const padding = Math.round(logoSize * 0.14)

    ctx.fillStyle = options.light
    ctx.fillRect(logoX - padding, logoY - padding, logoSize + padding * 2, logoSize + padding * 2)

    const ratio = Math.min(
      logoSize / options.logo.naturalWidth,
      logoSize / options.logo.naturalHeight,
    )
    const drawWidth = options.logo.naturalWidth * ratio
    const drawHeight = options.logo.naturalHeight * ratio
    ctx.drawImage(
      options.logo,
      logoX + (logoSize - drawWidth) / 2,
      logoY + (logoSize - drawHeight) / 2,
      drawWidth,
      drawHeight,
    )
  }

  // The caption.
  if (layout.labelHeight > 0) {
    ctx.fillStyle = options.labelBackground
    ctx.fillRect(frame, layout.labelY, layout.width - frame * 2, layout.labelHeight)

    const fontSize = Math.max(14, Math.round(layout.labelHeight * 0.36))
    ctx.font = `700 ${fontSize}px "Space Grotesk", "Inter", system-ui, sans-serif`
    ctx.fillStyle = options.labelColour
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      options.label.trim(),
      layout.width / 2,
      layout.labelY + layout.labelHeight / 2,
      layout.width - frame * 2 - 16,
    )
  }
}
