/**
 * Annotations drawn on top of a screenshot.
 *
 * Coordinates are always in the picture's own pixels, so the same annotation
 * list can be drawn at any display size.
 */

export type Annotation =
  | {
      id: string
      kind: 'arrow'
      x1: number
      y1: number
      x2: number
      y2: number
      colour: string
      width: number
    }
  | {
      id: string
      kind: 'rect'
      x: number
      y: number
      width: number
      height: number
      colour: string
      lineWidth: number
    }
  | {
      id: string
      kind: 'blur'
      x: number
      y: number
      width: number
      height: number
      radius: number
    }
  | {
      id: string
      kind: 'text'
      x: number
      y: number
      text: string
      colour: string
      size: number
    }

export type AnnotationKind = Annotation['kind']

export const ANNOTATION_KINDS: Array<{ value: AnnotationKind; label: string; hint: string }> = [
  { value: 'arrow', label: 'Arrow', hint: 'Drag from one point to another' },
  { value: 'rect', label: 'Box', hint: 'Drag a rectangle around something' },
  { value: 'blur', label: 'Blur', hint: 'Drag over the part to hide' },
  { value: 'text', label: 'Text', hint: 'Click to drop a label' },
]

/** Turn two corner points into a rectangle with a positive size. */
export function normaliseRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number; width: number; height: number } {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  }
}

/** The arrow head drawn at the end of an arrow. */
export function arrowHead(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
): Array<{ x: number; y: number }> {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const spread = Math.PI / 7
  return [
    { x: x2, y: y2 },
    { x: x2 - size * Math.cos(angle - spread), y: y2 - size * Math.sin(angle - spread) },
    { x: x2 - size * Math.cos(angle + spread), y: y2 - size * Math.sin(angle + spread) },
  ]
}

export interface DrawAnnotationOptions {
  /** The blur radius used for blur annotations. */
  blurRadius?: number
  /** The font used for text annotations. */
  fontFamily?: string
}

/**
 * Draw the annotations on top of the picture.
 *
 * The picture is expected to have been drawn already at the canvas size.
 */
export function drawAnnotations(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  annotations: Annotation[],
  options: DrawAnnotationOptions = {},
): void {
  const blurRadius = options.blurRadius ?? 12
  const fontFamily = options.fontFamily ?? 'Inter, sans-serif'

  ctx.save()

  for (const annotation of annotations) {
    if (annotation.kind === 'blur') {
      if (annotation.width < 1 || annotation.height < 1) continue
      ctx.save()
      ctx.beginPath()
      ctx.rect(annotation.x, annotation.y, annotation.width, annotation.height)
      ctx.clip()
      ctx.filter = `blur(${blurRadius}px)`
      // Draw a slightly larger crop so the blur does not fade out at the edges.
      const pad = blurRadius * 2
      const sx = Math.max(0, annotation.x - pad)
      const sy = Math.max(0, annotation.y - pad)
      const sw = Math.min(image.naturalWidth - sx, annotation.width + pad * 2)
      const sh = Math.min(image.naturalHeight - sy, annotation.height + pad * 2)
      if (sw > 0 && sh > 0) {
        ctx.drawImage(
          image,
          sx,
          sy,
          sw,
          sh,
          annotation.x - pad,
          annotation.y - pad,
          annotation.width + pad * 2,
          annotation.height + pad * 2,
        )
      }
      ctx.filter = 'none'
      ctx.restore()
      continue
    }

    if (annotation.kind === 'rect') {
      ctx.strokeStyle = annotation.colour
      ctx.lineWidth = annotation.lineWidth
      ctx.strokeRect(
        annotation.x,
        annotation.y,
        annotation.width,
        annotation.height,
      )
      continue
    }

    if (annotation.kind === 'arrow') {
      ctx.strokeStyle = annotation.colour
      ctx.lineWidth = annotation.width
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(annotation.x1, annotation.y1)
      ctx.lineTo(annotation.x2, annotation.y2)
      ctx.stroke()

      const head = arrowHead(
        annotation.x1,
        annotation.y1,
        annotation.x2,
        annotation.y2,
        annotation.width * 3.2,
      )
      ctx.fillStyle = annotation.colour
      ctx.beginPath()
      ctx.moveTo(head[0].x, head[0].y)
      ctx.lineTo(head[1].x, head[1].y)
      ctx.lineTo(head[2].x, head[2].y)
      ctx.closePath()
      ctx.fill()
      continue
    }

    // Text.
    ctx.font = `700 ${annotation.size}px ${fontFamily}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'
    ctx.lineWidth = Math.max(2, annotation.size / 6)
    ctx.strokeText(annotation.text, annotation.x, annotation.y)
    ctx.fillStyle = annotation.colour
    ctx.fillText(annotation.text, annotation.x, annotation.y)
  }

  ctx.restore()
}

/** Count the annotations of each kind. */
export function countAnnotations(annotations: Annotation[]): Record<AnnotationKind, number> {
  const counts: Record<AnnotationKind, number> = { arrow: 0, rect: 0, blur: 0, text: 0 }
  for (const annotation of annotations) counts[annotation.kind] += 1
  return counts
}
