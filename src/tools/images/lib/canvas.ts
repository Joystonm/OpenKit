/**
 * Canvas helpers shared by the image tools.
 *
 * Everything here runs in the browser — no file is ever uploaded.
 */

/** The image MIME types the tools know how to produce. */
export const OUTPUT_TYPES = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
} as const

export type OutputType = keyof typeof OUTPUT_TYPES

/** File extension for each output type. */
export const OUTPUT_EXTENSIONS: Record<OutputType, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
}

/** Human label for each output type. */
export const OUTPUT_LABELS: Record<OutputType, string> = {
  jpeg: 'JPEG',
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
}

/** Create a canvas with the given pixel size (never smaller than 1×1). */
export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

/** Promise wrapper around `canvas.toBlob`. */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('The browser refused to encode this image.'))
      },
      type,
      quality,
    )
  })
}

/**
 * Feature-test whether this browser can *encode* the given image type.
 *
 * `canvas.toBlob` silently falls back to PNG when a type is unsupported, so we
 * always compare the produced blob's type with the one we asked for.
 */
export async function supportsEncodeType(type: string): Promise<boolean> {
  try {
    const canvas = createCanvas(2, 2)
    const ctx = canvas.getContext('2d')
    if (!ctx) return false
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 2, 2)
    const blob = await canvasToBlob(canvas, type, 0.8)
    return blob.type === type
  } catch {
    return false
  }
}

/**
 * Encode a canvas and verify the browser produced the requested format.
 * Throws a helpful error instead of silently returning a different format.
 */
export async function encodeCanvas(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  const blob = await canvasToBlob(canvas, type, quality)
  if (blob.type !== type) {
    throw new Error(
      `This browser cannot encode ${type}. It produced ${blob.type || 'an unknown format'} instead.`,
    )
  }
  return blob
}

/** Draw an image into a fresh canvas at the requested size. */
export function drawImageToCanvas(
  img: HTMLImageElement,
  width?: number,
  height?: number,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width ?? img.naturalWidth))
  const h = Math.max(1, Math.round(height ?? img.naturalHeight))
  const canvas = createCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser does not support the 2D canvas API.')
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

/** Get the 2D context of a canvas, throwing a friendly error when unavailable. */
export function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser does not support the 2D canvas API.')
  return ctx
}

/**
 * Compute the source rectangle needed to draw an image inside a box using
 * either "cover" (fill, crop overflow) or "contain" (fit, letterbox).
 */
export function fitRect(
  sourceWidth: number,
  sourceHeight: number,
  boxWidth: number,
  boxHeight: number,
  mode: 'cover' | 'contain',
): { sx: number; sy: number; sw: number; sh: number } {
  if (mode === 'contain') {
    const scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight)
    const sw = sourceWidth * scale
    const sh = sourceHeight * scale
    return { sx: 0, sy: 0, sw, sh }
  }
  const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight)
  const sw = boxWidth / scale
  const sh = boxHeight / scale
  return { sx: (sourceWidth - sw) / 2, sy: (sourceHeight - sh) / 2, sw, sh }
}

/** Draw an image into a box using "cover" or "contain" fitting. */
export function drawImageFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  mode: 'cover' | 'contain',
): void {
  const rect = fitRect(img.naturalWidth, img.naturalHeight, width, height, mode)
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, x, y, width, height)
}

/** Scale a number down to the nearest multiple of `step` (at least `step`). */
export function snapTo(value: number, step: number): number {
  if (step <= 1) return Math.max(1, Math.round(value))
  return Math.max(step, Math.round(value / step) * step)
}

/** Clamp a number into a range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/**
 * The content box of an element — its bounding rectangle minus the border.
 *
 * `getBoundingClientRect` includes the border, so mapping a click onto an
 * image's pixels needs the content box, not the border box.
 */
export function contentRect(element: HTMLElement): {
  left: number
  top: number
  width: number
  height: number
} {
  const box = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0
  const borderRight = Number.parseFloat(style.borderRightWidth) || 0
  const borderTop = Number.parseFloat(style.borderTopWidth) || 0
  const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0
  return {
    left: box.left + borderLeft,
    top: box.top + borderTop,
    width: Math.max(1, box.width - borderLeft - borderRight),
    height: Math.max(1, box.height - borderTop - borderBottom),
  }
}

/** Read a `Blob` as an `ArrayBuffer`. */
export function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return blob.arrayBuffer()
}

/**
 * Paint a solid colour *behind* whatever is already on the canvas.
 *
 * JPEG has no alpha channel: when the browser encodes a canvas that still has
 * transparent pixels it throws the alpha away and the pixels come out black.
 * Filling with `destination-over` flattens the picture onto the given colour
 * instead, and leaves the opaque parts untouched.
 */
export function fillBehind(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  colour = '#ffffff',
): void {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = colour
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

/** Convert a base64 payload (no data-url prefix) into a `Uint8Array`. */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/\s+/g, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Convert bytes into a base64 payload (no data-url prefix). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}
