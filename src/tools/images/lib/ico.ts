/**
 * A minimal `.ico` container writer.
 *
 * The ICO format can embed PNG payloads directly (understood by Windows Vista
 * and every modern browser), which lets us ship one small file instead of a
 * ZIP of separate PNGs.
 */

export interface IcoImage {
  /** Square edge length in pixels (16, 32, 48, 64, 128, 256 …). */
  size: number
  /** The PNG bytes for this size. */
  png: Uint8Array<ArrayBuffer>
}

/** Build an `.ico` blob from a set of square PNG images. */
export function buildIco(images: IcoImage[]): Blob {
  if (!images.length) throw new Error('An icon file needs at least one image.')

  const header = new Uint8Array(6 + images.length * 16)
  const view = new DataView(header.buffer)

  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // 1 = icon
  view.setUint16(4, images.length, true)

  let offset = header.length
  images.forEach((image, index) => {
    const entry = 6 + index * 16
    // A dimension byte of 0 means 256 pixels.
    view.setUint8(entry, image.size >= 256 ? 0 : image.size)
    view.setUint8(entry + 1, image.size >= 256 ? 0 : image.size)
    view.setUint8(entry + 2, 0) // palette size (0 = true colour)
    view.setUint8(entry + 3, 0) // reserved
    view.setUint16(entry + 4, 1, true) // colour planes
    view.setUint16(entry + 6, 32, true) // bits per pixel
    view.setUint32(entry + 8, image.png.length, true)
    view.setUint32(entry + 12, offset, true)
    offset += image.png.length
  })

  const parts: BlobPart[] = [header]
  for (const image of images) parts.push(image.png)

  return new Blob(parts, { type: 'image/x-icon' })
}
