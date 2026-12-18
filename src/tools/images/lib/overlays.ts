/**
 * Broadcast overlays — the graphics that sit on top of a stream.
 *
 * Everything is drawn on a transparent canvas so the result can be placed over
 * a video feed in OBS, Streamlabs or any editor.
 */

export type OverlayKind = 'lower-third' | 'title-card' | 'countdown' | 'corner'

export const OVERLAY_KINDS: Array<{ value: OverlayKind; label: string; hint: string }> = [
  { value: 'lower-third', label: 'Lower third', hint: 'A name bar in the corner of the frame' },
  { value: 'title-card', label: 'Title card', hint: 'A big centred card for the start of a talk' },
  { value: 'countdown', label: 'Countdown', hint: 'A large number that counts down' },
  { value: 'corner', label: 'Corner tag', hint: 'A small box in the corner of the frame' },
]

export interface OverlayOptions {
  kind: OverlayKind
  width: number
  height: number
  primary: string
  secondary: string
  accent: string
  background: string
  textColour: string
  fontFamily: string
  /** How opaque the panel is, from 0 to 1. */
  opacity: number
  /** The position of the lower third and the corner tag. */
  position: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'
}

export const OVERLAY_POSITIONS: Array<{ value: OverlayOptions['position']; label: string }> = [
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'top-left', label: 'Top left' },
  { value: 'top-right', label: 'Top right' },
]

/** Where a panel is placed inside the frame. */
export function panelOrigin(
  options: OverlayOptions,
  panelWidth: number,
  panelHeight: number,
): { x: number; y: number } {
  const margin = Math.round(options.width * 0.04)
  switch (options.position) {
    case 'bottom-left':
      return { x: margin, y: options.height - panelHeight - margin }
    case 'bottom-right':
      return { x: options.width - panelWidth - margin, y: options.height - panelHeight - margin }
    case 'top-right':
      return { x: options.width - panelWidth - margin, y: margin }
    default:
      return { x: margin, y: margin }
  }
}

/** Draw the overlay on a transparent canvas. */
export function drawOverlay(
  ctx: CanvasRenderingContext2D,
  options: OverlayOptions,
): void {
  const { kind, width, height, primary, secondary, accent, background, textColour, fontFamily } =
    options

  ctx.save()
  ctx.textBaseline = 'middle'

  if (kind === 'countdown') {
    const size = Math.round(height * 0.52)
    ctx.font = `800 ${size}px ${fontFamily}`
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'
    ctx.lineWidth = Math.max(4, size / 14)
    ctx.strokeText(primary, width / 2, height / 2)
    ctx.fillStyle = textColour
    ctx.fillText(primary, width / 2, height / 2)
    ctx.restore()
    return
  }

  if (kind === 'title-card') {
    const panelWidth = Math.round(width * 0.72)
    const panelHeight = Math.round(height * 0.3)
    const x = Math.round((width - panelWidth) / 2)
    const y = Math.round((height - panelHeight) / 2)

    ctx.globalAlpha = options.opacity
    ctx.fillStyle = background
    ctx.fillRect(x, y, panelWidth, panelHeight)
    ctx.fillStyle = accent
    ctx.fillRect(x, y, Math.round(panelWidth * 0.02), panelHeight)
    ctx.globalAlpha = 1

    const primarySize = Math.round(panelHeight * 0.34)
    const secondarySize = Math.round(panelHeight * 0.18)
    ctx.textAlign = 'left'
    ctx.font = `700 ${primarySize}px ${fontFamily}`
    ctx.fillStyle = textColour
    ctx.fillText(primary, x + panelWidth * 0.06, y + panelHeight * 0.4)
    if (secondary.trim()) {
      ctx.font = `600 ${secondarySize}px ${fontFamily}`
      ctx.fillStyle = accent
      ctx.fillText(secondary, x + panelWidth * 0.06, y + panelHeight * 0.68)
    }
    ctx.restore()
    return
  }

  // Lower third and corner tag.
  const isCorner = kind === 'corner'
  const panelWidth = isCorner
    ? Math.round(width * 0.2)
    : Math.round(Math.min(width * 0.52, Math.max(primary.length, secondary.length) * 22 + 120))
  const primarySize = isCorner ? Math.round(height * 0.04) : Math.round(height * 0.062)
  const secondarySize = Math.round(primarySize * 0.62)
  const panelHeight = isCorner
    ? Math.round(height * 0.075)
    : Math.round(primarySize * 2.7) + (secondary.trim() ? Math.round(secondarySize * 1.4) : 0)

  const { x, y } = panelOrigin(options, panelWidth, panelHeight)

  ctx.globalAlpha = options.opacity
  ctx.fillStyle = background
  ctx.fillRect(x, y, panelWidth, panelHeight)
  ctx.fillStyle = accent
  ctx.fillRect(x, y, Math.round(panelWidth * 0.012), panelHeight)
  ctx.globalAlpha = 1

  ctx.textAlign = 'left'
  ctx.font = `700 ${primarySize}px ${fontFamily}`
  ctx.fillStyle = textColour
  ctx.fillText(primary, x + panelWidth * 0.045, y + panelHeight * 0.4)

  if (secondary.trim()) {
    ctx.font = `600 ${secondarySize}px ${fontFamily}`
    ctx.fillStyle = accent
    ctx.fillText(secondary, x + panelWidth * 0.045, y + panelHeight * 0.72)
  }

  ctx.restore()
}
