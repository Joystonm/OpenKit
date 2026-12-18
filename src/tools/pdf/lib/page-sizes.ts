/**
 * The page sizes the PDF tools know about, and the maths for resizing a page.
 *
 * Sizes are in PostScript points (1/72 inch), which is what PDF uses.
 */

export interface PageSize {
  id: string
  /** The short name, e.g. `A4`. */
  label: string
  /** The size in millimetres, for the picker. */
  description: string
  width: number
  height: number
}

/** The common paper sizes, portrait. */
export const PAGE_SIZE_PRESETS: PageSize[] = [
  { id: 'a4', label: 'A4', description: '210 × 297 mm', width: 595.28, height: 841.89 },
  { id: 'letter', label: 'Letter', description: '8.5 × 11 in', width: 612, height: 792 },
  { id: 'legal', label: 'Legal', description: '8.5 × 14 in', width: 612, height: 1008 },
  { id: 'a3', label: 'A3', description: '297 × 420 mm', width: 841.89, height: 1190.55 },
  { id: 'a5', label: 'A5', description: '148 × 210 mm', width: 419.53, height: 595.28 },
  { id: 'tabloid', label: 'Tabloid', description: '11 × 17 in', width: 792, height: 1224 },
  { id: 'executive', label: 'Executive', description: '7.25 × 10.5 in', width: 521.86, height: 612 },
]

/** How the existing content should be treated when the page size changes. */
export type ScaleMode =
  /** Scale everything down until it fits, keeping the proportions. */
  | 'fit'
  /** Change the page size only; whatever falls outside is cut off. */
  | 'crop'
  /** Stretch the content to fill the new size, changing its proportions. */
  | 'stretch'

/** What has to be done to a page to reach the new size. */
export interface ResizePlan {
  width: number
  height: number
  scaleX: number
  scaleY: number
  offsetX: number
  offsetY: number
}

/**
 * Work out how to get from the current page size to the target one.
 *
 * `fit` scales by the smaller of the two ratios and centres the result;
 * `crop` leaves the content where it is; `stretch` scales each axis
 * separately so the content fills the page exactly.
 */
export function planResize(
  currentWidth: number,
  currentHeight: number,
  target: Pick<PageSize, 'width' | 'height'>,
  mode: ScaleMode,
): ResizePlan {
  const width = target.width
  const height = target.height

  if (mode === 'crop') {
    return { width, height, scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 }
  }

  if (mode === 'stretch') {
    return {
      width,
      height,
      scaleX: currentWidth > 0 ? width / currentWidth : 1,
      scaleY: currentHeight > 0 ? height / currentHeight : 1,
      offsetX: 0,
      offsetY: 0,
    }
  }

  const scale = Math.min(
    currentWidth > 0 ? width / currentWidth : 1,
    currentHeight > 0 ? height / currentHeight : 1,
  )
  return {
    width,
    height,
    scaleX: scale,
    scaleY: scale,
    offsetX: (width - currentWidth * scale) / 2,
    offsetY: (height - currentHeight * scale) / 2,
  }
}

/**
 * Name a page size if it matches one of the known sizes, whether it is
 * portrait or landscape.
 */
export function describePageSize(width: number, height: number): string {
  const round = (value: number) => Math.round(value * 2) / 2
  for (const size of PAGE_SIZE_PRESETS) {
    if (
      (round(width) === round(size.width) && round(height) === round(size.height)) ||
      (round(width) === round(size.height) && round(height) === round(size.width))
    ) {
      return size.id.toUpperCase()
    }
  }
  return `${Math.round(width)} × ${Math.round(height)} pt`
}

/** Find a known size by its id. */
export function findPageSize(id: string): PageSize | undefined {
  return PAGE_SIZE_PRESETS.find((size) => size.id === id)
}
