/**
 * Badge and shield images, drawn as SVG.
 *
 * The badges are built here rather than fetched from a badge service, so no
 * request ever leaves the page and the SVG can be saved straight to a file.
 */

/** The shapes a badge can take. */
export type BadgeStyle = 'flat' | 'flat-square' | 'plastic' | 'for-the-badge'

export interface BadgeStyleInfo {
  value: BadgeStyle
  label: string
  hint: string
}

export const BADGE_STYLES: BadgeStyleInfo[] = [
  { value: 'flat', label: 'Flat', hint: 'Rounded ends — the shields.io default' },
  { value: 'flat-square', label: 'Flat square', hint: 'Square ends, no rounding' },
  { value: 'plastic', label: 'Plastic', hint: 'A soft gradient highlight across the top' },
  { value: 'for-the-badge', label: 'For the badge', hint: 'Wide caps and a taller, narrower shape' },
]

export type BadgeAlign = 'left' | 'right'

export interface BadgeSpec {
  style: BadgeStyle
  /** The text on the left-hand block. */
  label: string
  /** The text on the right-hand block. */
  message: string
  /** The colour of the left-hand block. */
  labelColour: string
  /** The colour of the right-hand block. */
  messageColour: string
  /** The colour of the text on the right-hand block. */
  messageTextColour: string
  /** The colour of the text on the left-hand block. */
  labelTextColour: string
  /** Which side the label sits on. */
  align: BadgeAlign
  /** Show the logo, and which one. */
  logo: string
}

export const DEFAULT_BADGE: BadgeSpec = {
  style: 'flat',
  label: 'build',
  message: 'passing',
  labelColour: '#555555',
  messageColour: '#4C1',
  messageTextColour: '#FFFFFF',
  labelTextColour: '#FFFFFF',
  align: 'left',
  logo: 'none',
}

/** The logos the badge can carry, drawn as inline SVG paths. */
export interface LogoDefinition {
  id: string
  label: string
  /** The path data, drawn on a 16 × 16 grid. */
  path: string
  /** A fill colour for the path, when the logo needs one. */
  fill?: string
}

export const LOGOS: LogoDefinition[] = [
  {
    id: 'none',
    label: 'No logo',
    path: '',
  },
  {
    id: 'npm',
    label: 'npm',
    path: 'M1 3h14v10H9.5L6 16v-3H1z',
    fill: '#CB3837',
  },
  {
    id: 'node',
    label: 'Node.js',
    path: 'M8 0l6.5 3.7v7.6L8 15l-6.5-3.7V3.7z M8 2.4L3.5 4.8v4.8L8 12l4.5-2.4V4.8z M6 5.6h4v4.8H6z',
    fill: '#5FA04E',
  },
  {
    id: 'python',
    label: 'Python',
    path: 'M7.9 1c-2 0-2.2 1-2.2 1v1.1h4.4v.4H4.2S2 3.2 2 6.4c0 3.2 1.9 3.3 1.9 3.3h1.1v-1.4s-.1-1.9 1.9-1.9h3.9s1.8 0 1.8-1.7V2.6S12 1 7.9 1z M6 1.9a.6.6 0 110 1.2.6.6 0 010-1.2z M7.9 15c2 0 2.2-1 2.2-1v-1.1H5.7v-.4h5.9s2.2-.3 2.2-3c0-2.7-1.9-3.2-1.9-3.2h-1.1v1.3s.1 1.9-1.9 1.9H6s-1.8 0-1.8 1.7v2.5S4.2 15 7.9 15z M9.8 13.1a.6.6 0 110 1.2.6.6 0 010-1.2z',
    fill: '#3776AB',
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    path: 'M0 2h16v12H9l-3 3v-3H0z M11 5h1.4v4.2c0 .7-.2 1.1-.7 1.4-.4.2-.9.3-1.4.3-.5 0-1-.1-1.3-.2l-.2-.1.2-.9c.3.1.7.2 1 .2.3 0 .5 0 .7-.2.1-.1.2-.3.2-.6V5zm2.6 3.4c.3-.3.8-.5 1.3-.5.8 0 1.3.4 1.3 1.2V12h-1.3V9.3c0-.3-.1-.5-.4-.5-.2 0-.4.1-.5.3V12h-1.3z',
    fill: '#3178C6',
  },
  {
    id: 'docker',
    label: 'Docker',
    path: 'M0 10h15v3H0z M1 8h2v2H1z M4 8h2v2H4z M7 8h2v2H7z M10 8h2v2h-2z M1 6h2v2H1z M4 6h2v2H4z M7 6h2v2H7z M10 6h2v2h-2z M2 4h2v2H2z M5 4h2v2H5z M8 4h2v2H8z M11 4h2v2h-2z M3 2h2v2H3z M6 2h2v2H6z M9 2h2v2H9z M4 0h2v2H4z M7 0h2v2H7z',
    fill: '#2496ED',
  },
  {
    id: 'github',
    label: 'GitHub',
    path: 'M8 0C3.6 0 0 3.6 0 8c0 3.5 2.3 6.5 5.5 7.6.4.1.5-.2.5-.4v-1.4c-2.2.5-2.7-1-2.7-1-.4-1-.9-1.2-.9-1.2-.7-.5 0-.5 0-.5.8.1 1.2.8 1.2.8.7 1.2 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.4 7.4 0 014 0c1.5-1 2.2-.8 2.2-.8.4 1.1.1 1.9.1 2.1.5.5.8 1.2.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.2.5.7.5 1.4v2.2c0 .2.1.5.6.4A8 8 0 0016 8c0-4.4-3.6-8-8-8z',
    fill: '#181717',
  },
  {
    id: 'discord',
    label: 'Discord',
    path: 'M13.5 3c-.2 0-.5 0-.8.1-.3-.4-.9-.9-1.9-1.2l-.4-.1-.2.3c-.6.2-1 .5-1.4.8a13 13 0 00-3.6 0c-.4-.3-.8-.6-1.4-.8L3.6 2l-.4.1c-1 .3-1.6.8-1.9 1.2C.4 5.3.1 7.5.3 9.6c.6.5 1.2 1 1.9 1.2l.7-.9-.6-.4c.2-.1.4-.3.6-.4h.1c1.7.8 3.7.8 5.4 0h.1c.2.1.4.3.6.4l-.6.4.7.9c.7-.2 1.3-.7 1.9-1.2.3-2.4-.3-4.5-1.3-6.6l-.2-.4c-.3 0-.5 0-.8 0zM5.3 8.3c-.5 0-1-.5-1-1.1s.4-1.1 1-1.1 1 .5 1 1.1-.5 1.1-1 1.1zm5.4 0c-.5 0-1-.5-1-1.1s.4-1.1 1-1.1 1 .5 1 1.1-.5 1.1-1 1.1z',
    fill: '#5865F2',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    path: 'M8 0L6.9 3.4 3.4 4.5l1.1 3.5L1 10l3.5 2-.1 3.6 3.6-1 1.1 3.4L12 14.6l3.4 1.1-1.1-3.5 3.5-2-3.5-2 .1-3.6-3.6 1L9.6.6z',
    fill: '#10A37F',
  },
]

/** Find a logo by id. */
export function logoById(id: string): LogoDefinition {
  return LOGOS.find((logo) => logo.id === id) ?? LOGOS[0]
}

/** The fonts used by the badge SVG. */
const FONT_STACK =
  'Verdana,DejaVu Sans,Geneva,Lucida Grande,Helvetica,sans-serif'

/** Rough width of a string, in pixels, for the badge font. */
export function measureBadgeText(text: string, size: number, bold: boolean): number {
  // The shield font is Verdana at 11px (or 10px for "for the badge"), so the
  // average glyph is about 0.72 of the font size and the bold weight a little
  // wider. This is an estimate — the SVG itself carries the exact metrics.
  const factor = bold ? 0.76 : 0.72
  return Math.max(0, text.length * size * factor)
}

export interface BadgeMetrics {
  labelWidth: number
  messageWidth: number
  width: number
  height: number
  labelTextX: number
  messageTextX: number
  fontSize: number
}

/** Work out the size of a badge. */
export function measureBadge(spec: BadgeSpec): BadgeMetrics {
  const forTheBadge = spec.style === 'for-the-badge'
  const fontSize = forTheBadge ? 10 : 11
  const bold = true
  const height = forTheBadge ? 28 : 20

  const logo = logoById(spec.logo)
  const logoWidth = logo.id === 'none' ? 0 : 16
  const labelTextWidth = measureBadgeText(spec.label, fontSize, bold)
  const messageTextWidth = measureBadgeText(spec.message, fontSize, bold)

  const padding = 5
  const labelWidth = Math.ceil(labelTextWidth) + padding * 2 + logoWidth
  const messageWidth = Math.ceil(messageTextWidth) + padding * 2
  const width = labelWidth + messageWidth

  const labelTextX = logoWidth + padding
  const messageTextX = labelWidth + padding

  return {
    labelWidth,
    messageWidth,
    width,
    height,
    labelTextX,
    messageTextX,
    fontSize,
  }
}

/** Escape the characters that would break the XML. */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Build the SVG for a badge.
 *
 * The result is a self-contained SVG — no external font or image is
 * referenced, so it can be saved and used anywhere.
 */
export function badgeSvg(spec: BadgeSpec): string {
  const metrics = measureBadge(spec)
  const logo = logoById(spec.logo)
  const forTheBadge = spec.style === 'for-the-badge'
  const radius = spec.style === 'flat-square' ? 0 : forTheBadge ? 3 : 3

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${metrics.width}" height="${metrics.height}" role="img" aria-label="${escapeXml(spec.label)}: ${escapeXml(spec.message)}">`,
  )

  if (spec.style === 'plastic') {
    parts.push(
      `<linearGradient id="s" x2="0" y2="100%">`,
      `<stop offset="0" stop-color="#bbb" stop-opacity=".1"/>`,
      `<stop offset="1" stop-opacity=".1"/>`,
      `</linearGradient>`,
    )
  }

  // The left-hand block.
  parts.push(
    `<linearGradient id="l"${spec.style === 'plastic' ? '' : ' x2="0" y2="100%"'}>${
      spec.style === 'plastic'
        ? `<stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/>`
        : `<stop offset="0" stop-color="${spec.labelColour}" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/>`
    }</linearGradient>`,
  )

  parts.push(
    `<clipPath id="r"><rect width="${metrics.width}" height="${metrics.height}" rx="${radius}" fill="#fff"/></clipPath>`,
  )

  parts.push(`<g clip-path="url(#r)">`)

  if (spec.style === 'plastic') {
    parts.push(`<rect width="${metrics.width}" height="${metrics.height}" fill="#fff"/>`)
    parts.push(`<rect width="${metrics.labelWidth}" height="${metrics.height}" fill="${spec.labelColour}"/>`)
    parts.push(
      `<rect x="${metrics.labelWidth}" width="${metrics.messageWidth}" height="${metrics.height}" fill="${spec.messageColour}"/>`,
    )
    parts.push(
      `<rect width="${metrics.width}" height="${metrics.height}" fill="url(#s)"/>`,
    )
  } else {
    parts.push(
      `<rect width="${metrics.labelWidth}" height="${metrics.height}" fill="${spec.labelColour}"/>`,
    )
    parts.push(
      `<rect x="${metrics.labelWidth}" width="${metrics.messageWidth}" height="${metrics.height}" fill="${spec.messageColour}"/>`,
    )
  }

  parts.push(`</g>`)

  // The logo.
  if (logo.id !== 'none') {
    const logoSize = forTheBadge ? 14 : 14
    const logoX = 5
    const logoY = (metrics.height - logoSize) / 2
    parts.push(
      `<g transform="translate(${logoX} ${logoY}) scale(${logoSize / 16})">`,
      `<path fill="${logo.fill ?? '#FFFFFF'}" d="${logo.path}"/>`,
      `</g>`,
    )
  }

  // The text.
  const textBaseline = forTheBadge ? 19 : 14
  const letterSpacing = forTheBadge ? ' letter-spacing="1"' : ''
  const text = forTheBadge ? spec.label.toUpperCase() : spec.label
  const message = forTheBadge ? spec.message.toUpperCase() : spec.message

  parts.push(
    `<g fill="#fff" text-anchor="middle" font-family="${FONT_STACK}" font-size="${metrics.fontSize}"${letterSpacing}>`,
    `<text x="${metrics.labelTextX + measureBadgeText(text, metrics.fontSize, true) / 2}" y="${textBaseline}" fill="${spec.labelTextColour}"${letterSpacing}>${escapeXml(text)}</text>`,
    `<text x="${metrics.messageTextX + measureBadgeText(message, metrics.fontSize, true) / 2}" y="${textBaseline}" fill="${spec.messageTextColour}"${letterSpacing}>${escapeXml(message)}</text>`,
    `</g>`,
  )

  parts.push(`</svg>`)
  return parts.join('\n')
}

/** The badge as a Markdown snippet, ready to paste into a README. */
export function badgeMarkdown(spec: BadgeSpec): string {
  const url = `https://img.shields.io/badge/${encodeURIComponent(spec.label)}-${encodeURIComponent(spec.message)}-${spec.messageColour.replace('#', '')}`
  return `![${spec.label}: ${spec.message}](${url})`
}

/** The badge as a data-URI, so it can be used inline in a README. */
export function badgeDataUri(spec: BadgeSpec): string {
  const svg = badgeSvg(spec)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
