/**
 * The arithmetic behind the passport photo maker.
 *
 * Passport photo rules are given in millimetres and are enforced at a chosen
 * print resolution, so the tool can print a sheet at the right size.
 */

/** A photo size, in millimetres, with the country or use it belongs to. */
export interface PassportSpec {
  id: string
  name: string
  widthMm: number
  heightMm: number
  /** Where this size is used. */
  note: string
}

/** The sizes the tool knows about. */
export const PASSPORT_SPECS: PassportSpec[] = [
  { id: '35x45', name: '35 × 45 mm', widthMm: 35, heightMm: 45, note: 'Most of Europe and Asia' },
  { id: '30x40', name: '30 × 40 mm', widthMm: 30, heightMm: 40, note: 'China, Hong Kong, visa use' },
  { id: '25x35', name: '25 × 35 mm', widthMm: 25, heightMm: 35, note: 'India' },
  { id: '33x48', name: '33 × 48 mm', widthMm: 33, heightMm: 48, note: 'Schengen visa' },
  { id: '45x35', name: '45 × 35 mm', widthMm: 45, heightMm: 35, note: 'Canada' },
  { id: '50x70', name: '50 × 70 mm', widthMm: 50, heightMm: 70, note: 'Germany, and a large plain photo' },
  { id: '2x2in', name: '2 × 2 in', widthMm: 50.8, heightMm: 50.8, note: 'United States passport' },
  { id: '35x45-square', name: '35 × 45 mm (square crop)', widthMm: 35, heightMm: 45, note: 'Square framing option' },
]

/** The size of a photo in pixels at a given resolution. */
export function pixelsForSpec(
  spec: PassportSpec,
  dpi: number,
): { width: number; height: number } {
  const scale = dpi / 25.4
  return {
    width: Math.round(spec.widthMm * scale),
    height: Math.round(spec.heightMm * scale),
  }
}

/** The aspect ratio (width divided by height) of a photo size. */
export function aspectForSpec(spec: PassportSpec): number {
  return spec.widthMm / spec.heightMm
}

/**
 * Work out which part of the source picture to cut out.
 *
 * The crop is as large as it can be while keeping the photo's aspect ratio;
 * the zoom and the two offsets then move it around inside the picture.
 */
export function cropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspect: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
): { x: number; y: number; width: number; height: number } {
  const scale = Math.max(0.1, zoom)

  // The largest rectangle of the requested aspect that fits in the picture.
  let width = sourceWidth
  let height = width / aspect
  if (height > sourceHeight) {
    height = sourceHeight
    width = height * aspect
  }

  width /= scale
  height /= scale

  // The offsets are given as a share of the leftover room: zero keeps the crop
  // centred, and the ends of the range push it to one side.
  const slackX = sourceWidth - width
  const slackY = sourceHeight - height

  const x = Math.max(0, Math.min(slackX, slackX * (offsetX + 0.5)))
  const y = Math.max(0, Math.min(slackY, slackY * (offsetY + 0.5)))

  return { x, y, width, height }
}

/** One photo placed on a print sheet. */
export interface SheetPlacement {
  /** Where the photo sits on the sheet, in sheet pixels. */
  x: number
  y: number
  width: number
  height: number
  /** The column and row it occupies, counting from zero. */
  column: number
  row: number
}

/**
 * Lay a sheet of photos out on a print sheet.
 *
 * The sheet is a physical size at a physical resolution — 6 × 4 inches at
 * 300 dpi, the usual photo paper — and the photos are tiled across it with a
 * small gap so they can be cut apart.
 */
export function layoutSheet(
  sheetWidthPx: number,
  sheetHeightPx: number,
  photoWidth: number,
  photoHeight: number,
  gap: number,
): SheetPlacement[] {
  const placements: SheetPlacement[] = []
  if (photoWidth <= 0 || photoHeight <= 0) return placements

  const columns = Math.max(1, Math.floor((sheetWidthPx + gap) / (photoWidth + gap)))
  const rows = Math.max(1, Math.floor((sheetHeightPx + gap) / (photoHeight + gap)))

  // Centre the block of photos on the sheet.
  const usedWidth = columns * photoWidth + (columns - 1) * gap
  const usedHeight = rows * photoHeight + (rows - 1) * gap
  const offsetX = Math.max(0, (sheetWidthPx - usedWidth) / 2)
  const offsetY = Math.max(0, (sheetHeightPx - usedHeight) / 2)

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      placements.push({
        x: Math.round(offsetX + column * (photoWidth + gap)),
        y: Math.round(offsetY + row * (photoHeight + gap)),
        width: photoWidth,
        height: photoHeight,
        column,
        row,
      })
    }
  }

  return placements
}

/** The print-sheet sizes the tool offers, in inches. */
export const SHEET_SIZES = [
  { id: '4x6', name: '4 × 6 in', widthIn: 4, heightIn: 6 },
  { id: '5x7', name: '5 × 7 in', widthIn: 5, heightIn: 7 },
  { id: 'a4', name: 'A4 (8.27 × 11.69 in)', widthIn: 8.27, heightIn: 11.69 },
  { id: 'letter', name: 'Letter (8.5 × 11 in)', widthIn: 8.5, heightIn: 11 },
] as const
