/**
 * Drawing a terminal window.
 *
 * The same description is used for the PNG (drawn on a canvas) and the SVG
 * (written as text), so the two exports always look the same.
 */

export type TerminalShell = 'zsh' | 'bash' | 'powershell' | 'cmd'

export const TERMINAL_SHELLS: Array<{ value: TerminalShell; label: string; prompt: string }> = [
  { value: 'zsh', label: 'zsh', prompt: '❯' },
  { value: 'bash', label: 'bash', prompt: '$' },
  { value: 'powershell', label: 'PowerShell', prompt: 'PS>' },
  { value: 'cmd', label: 'Command prompt', prompt: '>' },
]

export interface TerminalTheme {
  id: string
  label: string
  background: string
  chrome: string
  text: string
  dim: string
  prompt: string
  error: string
  success: string
  accent: string
}

export const TERMINAL_THEMES: TerminalTheme[] = [
  {
    id: 'brutal',
    label: 'Brutalist light',
    background: '#FFFFFF',
    chrome: '#F1EFE8',
    text: '#171717',
    dim: '#7A776E',
    prompt: '#B4451F',
    error: '#C0362C',
    success: '#1F7A4D',
    accent: '#FFE45C',
  },
  {
    id: 'carbon',
    label: 'Carbon dark',
    background: '#12151C',
    chrome: '#1B2029',
    text: '#E6E8EE',
    dim: '#6C7689',
    prompt: '#9FE3BE',
    error: '#FF8066',
    success: '#9FE3BE',
    accent: '#78A9FF',
  },
  {
    id: 'solarized',
    label: 'Solarized light',
    background: '#FDF6E3',
    chrome: '#EEE8D5',
    text: '#073642',
    dim: '#93A1A1',
    prompt: '#CB4B16',
    error: '#DC322F',
    success: '#859900',
    accent: '#268BD2',
  },
]

export function terminalThemeById(id: string): TerminalTheme {
  return TERMINAL_THEMES.find((theme) => theme.id === id) ?? TERMINAL_THEMES[0]
}

export type TerminalLineKind = 'command' | 'output' | 'error' | 'comment' | 'success'

export interface TerminalLine {
  text: string
  kind: TerminalLineKind
}

export interface TerminalScript {
  lines: TerminalLine[]
  /** Lines that were recognised as commands. */
  commandCount: number
}

/**
 * Read a pasted terminal transcript.
 *
 * A line that starts with a shell prompt is a command; everything else is
 * output. Lines beginning with `#` are comments, and `Error:`/`error:` lines
 * are marked as errors so they can be coloured.
 */
export function parseTerminalScript(text: string, prompt: string): TerminalScript {
  const lines: TerminalLine[] = []
  let commandCount = 0

  for (const raw of text.split('\n')) {
    const line = raw.replace(/\t/g, '    ')
    const trimmed = line.trim()

    if (!trimmed) {
      lines.push({ text: '', kind: 'output' })
      continue
    }

    if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
      lines.push({ text: line, kind: 'comment' })
      continue
    }

    const promptIndex = trimmed.startsWith(prompt)
      ? prompt.length
      : trimmed.startsWith('$ ')
        ? 2
        : trimmed.startsWith('> ')
          ? 2
          : -1

    if (promptIndex >= 0) {
      commandCount += 1
      lines.push({ text: line, kind: 'command' })
      continue
    }

    if (/^(error|Error|ERROR|fatal|FAIL)\b/.test(trimmed)) {
      lines.push({ text: line, kind: 'error' })
      continue
    }

    if (/^(success|done|ok|✔|✓)\b/i.test(trimmed)) {
      lines.push({ text: line, kind: 'success' })
      continue
    }

    lines.push({ text: line, kind: 'output' })
  }

  return { lines, commandCount }
}

/** The colour a line is drawn in. */
export function terminalLineColour(theme: TerminalTheme, kind: TerminalLineKind): string {
  switch (kind) {
    case 'command':
      return theme.text
    case 'error':
      return theme.error
    case 'success':
      return theme.success
    case 'comment':
      return theme.dim
    default:
      return theme.dim
  }
}

export interface TerminalLayout {
  width: number
  height: number
  fontSize: number
  lineHeight: number
  padding: number
  chromeHeight: number
}

/**
 * Work out the size of the window for a given number of lines.
 *
 * The width is fixed by the caller (so the image can be a known size) and the
 * height grows with the content.
 */
export function terminalLayout(
  width: number,
  lines: number,
  fontSize: number,
  padding = 28,
): TerminalLayout {
  const chromeHeight = Math.round(fontSize * 2.6)
  const lineHeight = Math.round(fontSize * 1.55)
  const height = chromeHeight + padding * 2 + Math.max(1, lines) * lineHeight
  return {
    width,
    height,
    fontSize,
    lineHeight,
    padding,
    chromeHeight,
  }
}

/** The widest line in the script, in characters. */
export function widestLine(lines: TerminalLine[]): number {
  return lines.reduce((max, line) => Math.max(max, line.text.length), 0)
}

/**
 * Draw the terminal window on a canvas.
 *
 * `x` and `y` place the window on the canvas; the caller decides the canvas
 * size and the background.
 */
export function drawTerminalWindow(
  ctx: CanvasRenderingContext2D,
  options: {
    x: number
    y: number
    width: number
    height: number
    lines: TerminalLine[]
    theme: TerminalTheme
    fontSize: number
    fontFamily: string
    title: string
    radius?: number
  },
): void {
  const { x, y, width, height, lines, theme, fontSize, fontFamily, title } = options
  const radius = options.radius ?? 14
  const chromeHeight = Math.round(fontSize * 2.6)
  const lineHeight = Math.round(fontSize * 1.55)
  const padding = Math.round(fontSize * 1.6)

  ctx.save()

  // Window body.
  ctx.fillStyle = theme.background
  roundRect(ctx, x, y, width, height, radius)
  ctx.fill()

  // Chrome bar.
  ctx.fillStyle = theme.chrome
  roundRect(ctx, x, y, width, chromeHeight + radius, radius)
  ctx.fill()
  ctx.fillRect(x, y + chromeHeight - 1, width, 1)

  // Traffic lights.
  const dotRadius = Math.max(4, Math.round(fontSize * 0.34))
  const dotGap = Math.round(dotRadius * 2.6)
  const dotY = y + Math.round(chromeHeight / 2)
  const dotX = x + padding
  const colours = ['#FF5F57', '#FEBC2E', '#28C840']
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath()
    ctx.fillStyle = colours[index]
    ctx.arc(dotX + index * dotGap, dotY, dotRadius, 0, Math.PI * 2)
    ctx.fill()
  }

  // Title.
  if (title) {
    ctx.fillStyle = theme.dim
    ctx.font = `600 ${Math.round(fontSize * 0.86)}px ${fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(title, x + width / 2, dotY)
  }

  // Body text.
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = `${Math.round(fontSize * 0.95)}px ${fontFamily}`
  const startY = y + chromeHeight + padding + lineHeight / 2
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    ctx.fillStyle = terminalLineColour(theme, line.kind)
    ctx.fillText(line.text, x + padding, startY + index * lineHeight)
  }

  ctx.restore()
}

/** Build the same terminal window as an SVG string. */
export function terminalSvg(options: {
  width: number
  height: number
  lines: TerminalLine[]
  theme: TerminalTheme
  fontSize: number
  fontFamily: string
  title: string
}): string {
  const { width, height, lines, theme, fontSize, fontFamily, title } = options
  const chromeHeight = Math.round(fontSize * 2.6)
  const lineHeight = Math.round(fontSize * 1.55)
  const padding = Math.round(fontSize * 1.6)
  const radius = 14

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  )
  parts.push(`<rect width="${width}" height="${height}" rx="${radius}" fill="${theme.background}"/>`)
  parts.push(
    `<path d="M ${radius} 0 H ${width - radius} A ${radius} ${radius} 0 0 1 ${width} ${radius} V ${chromeHeight} H 0 V ${radius} A ${radius} ${radius} 0 0 1 ${radius} 0 Z" fill="${theme.chrome}"/>`,
  )
  parts.push(`<line x1="0" y1="${chromeHeight}" x2="${width}" y2="${chromeHeight}" stroke="${theme.text}" stroke-opacity="0.12"/>`)

  const dotRadius = Math.max(4, Math.round(fontSize * 0.34))
  const dotGap = Math.round(dotRadius * 2.6)
  const dotY = chromeHeight / 2
  const colours = ['#FF5F57', '#FEBC2E', '#28C840']
  for (let index = 0; index < 3; index += 1) {
    parts.push(
      `<circle cx="${padding + index * dotGap}" cy="${dotY}" r="${dotRadius}" fill="${colours[index]}"/>`,
    )
  }

  if (title) {
    parts.push(
      `<text x="${width / 2}" y="${dotY}" fill="${theme.dim}" font-family="${fontFamily}" font-size="${Math.round(fontSize * 0.86)}" font-weight="600" text-anchor="middle" dominant-baseline="middle">${escapeXml(title)}</text>`,
    )
  }

  const startY = chromeHeight + padding + lineHeight / 2
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line.text) continue
    parts.push(
      `<text x="${padding}" y="${startY + index * lineHeight}" fill="${terminalLineColour(theme, line.kind)}" font-family="${fontFamily}" font-size="${Math.round(fontSize * 0.95)}" dominant-baseline="middle" xml:space="preserve">${escapeXml(line.text)}</text>`,
    )
  }

  parts.push('</svg>')
  return parts.join('\n')
}

/** Escape the characters that matter inside XML text. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * The same terminal window as an SVG that fades each line in.
 *
 * The animation is plain SMIL, so it plays in any browser without a script
 * and stays animated when the file is embedded in a page.
 */
export function terminalAnimatedSvg(options: {
  width: number
  height: number
  lines: TerminalLine[]
  theme: TerminalTheme
  fontSize: number
  fontFamily: string
  title: string
  /** Seconds between one line appearing and the next. */
  step?: number
}): string {
  const { width, height, lines, theme, fontSize, fontFamily, title } = options
  const step = options.step ?? 0.25
  const chromeHeight = Math.round(fontSize * 2.6)
  const lineHeight = Math.round(fontSize * 1.55)
  const padding = Math.round(fontSize * 1.6)
  const radius = 14

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  )
  parts.push(`<rect width="${width}" height="${height}" rx="${radius}" fill="${theme.background}"/>`)
  parts.push(
    `<path d="M ${radius} 0 H ${width - radius} A ${radius} ${radius} 0 0 1 ${width} ${radius} V ${chromeHeight} H 0 V ${radius} A ${radius} ${radius} 0 0 1 ${radius} 0 Z" fill="${theme.chrome}"/>`,
  )
  parts.push(`<line x1="0" y1="${chromeHeight}" x2="${width}" y2="${chromeHeight}" stroke="${theme.text}" stroke-opacity="0.12"/>`)

  const dotRadius = Math.max(4, Math.round(fontSize * 0.34))
  const dotGap = Math.round(dotRadius * 2.6)
  const dotY = chromeHeight / 2
  const colours = ['#FF5F57', '#FEBC2E', '#28C840']
  for (let index = 0; index < 3; index += 1) {
    parts.push(
      `<circle cx="${padding + index * dotGap}" cy="${dotY}" r="${dotRadius}" fill="${colours[index]}"/>`,
    )
  }

  if (title) {
    parts.push(
      `<text x="${width / 2}" y="${dotY}" fill="${theme.dim}" font-family="${fontFamily}" font-size="${Math.round(fontSize * 0.86)}" font-weight="600" text-anchor="middle" dominant-baseline="middle">${escapeXml(title)}</text>`,
    )
  }

  const startY = chromeHeight + padding + lineHeight / 2
  lines.forEach((line, index) => {
    if (!line.text) return
    const begin = (index * step).toFixed(2)
    parts.push(
      `<text x="${padding}" y="${startY + index * lineHeight}" fill="${terminalLineColour(theme, line.kind)}" font-family="${fontFamily}" font-size="${Math.round(fontSize * 0.95)}" dominant-baseline="middle" xml:space="preserve" opacity="0">${escapeXml(line.text)}` +
        `<animate attributeName="opacity" from="0" to="1" begin="${begin}s" dur="0.18s" fill="freeze"/></text>`,
    )
  })

  parts.push('</svg>')
  return parts.join('\n')
}

/** Trace a rounded rectangle. */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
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
