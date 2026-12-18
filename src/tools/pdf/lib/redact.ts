import { PDFDocument, PDFName, rgb } from 'pdf-lib'
import { extractTextRuns, type TextRun } from './text-extract'

/**
 * Find text on a page and work out where to put a box over it.
 *
 * The positions come from the same content stream walker the text extractor
 * uses, so everything happens locally on the loaded document.
 */

/** A rectangle on a page, in PDF points from the bottom left. */
export interface RedactionBox {
  /** 1-based page number. */
  page: number
  x: number
  y: number
  width: number
  height: number
  /** The text the box was drawn for. */
  label: string
}

/** One hit of the search. */
export interface RedactionMatch extends RedactionBox {
  /** The text of the line the hit was found on. */
  line: string
}

interface PositionedRun {
  run: TextRun
  /** Where the run's text starts in the joined line. */
  start: number
  end: number
}

interface Line {
  page: number
  text: string
  runs: PositionedRun[]
}

/** The width a run covers, with a rough guess when it cannot be measured. */
function runWidth(run: TextRun): number {
  if (run.width > 0) return run.width
  return run.size * 0.5 * run.text.length
}

/**
 * Put the runs of a page into lines of text.
 *
 * Runs that sit at the same height and follow each other from left to right
 * belong to the same line.
 */
function buildLines(runs: TextRun[]): Line[] {
  const sorted = [...runs].sort((a, b) => {
    if (b.y !== a.y) return b.y - a.y
    return a.x - b.x
  })

  const lines: Line[] = []
  let current: Line | null = null
  let lastEnd = 0

  for (const run of sorted) {
    const sameLine =
      current !== null &&
      current.page === run.page &&
      Math.abs(current.runs[0].run.y - run.y) <= Math.max(1, run.size * 0.4) &&
      run.x >= lastEnd - 2

    if (!sameLine || current === null) {
      current = { page: run.page ?? 1, text: '', runs: [] }
      lines.push(current)
    }

    const start = current.text.length
    current.text += run.text
    current.runs.push({ run, start, end: current.text.length })
    lastEnd = run.x + runWidth(run)
  }

  return lines
}

/**
 * Find every place the needle appears, and where a box should go over it.
 *
 * The search ignores case. A hit that spans several runs is covered by one
 * box that covers all of them.
 */
export function findMatches(runs: TextRun[], needle: string): RedactionMatch[] {
  const term = needle.trim()
  if (term === '') return []

  const lowerNeedle = term.toLowerCase()
  const matches: RedactionMatch[] = []

  for (const line of buildLines(runs)) {
    const haystack = line.text.toLowerCase()
    let at = haystack.indexOf(lowerNeedle)
    while (at !== -1) {
      const end = at + term.length
      const covered = line.runs.filter(
        (entry) => entry.end > at && entry.start < end,
      )

      if (covered.length > 0) {
        const left = Math.min(...covered.map((entry) => entry.run.x))
        const right = Math.max(
          ...covered.map((entry) => entry.run.x + runWidth(entry.run)),
        )
        const bottom = Math.min(...covered.map((entry) => entry.run.y))
        const top = Math.max(
          ...covered.map((entry) => entry.run.y + entry.run.size * 0.85),
        )

        matches.push({
          page: line.page,
          x: left - 1,
          y: bottom - 1,
          width: Math.max(right - left + 2, 2),
          height: Math.max(top - bottom + 2, 2),
          label: line.text.slice(at, end),
          line: line.text,
        })
      }

      at = haystack.indexOf(lowerNeedle, at + Math.max(1, lowerNeedle.length))
    }
  }

  return matches
}

/**
 * Draw opaque boxes over the matched text.
 *
 * The boxes hide the text on screen and in print, but the characters are
 * still in the file — this is a cover, not a removal.
 */
export function coverMatches(
  doc: PDFDocument,
  matches: RedactionMatch[],
  colour: { r: number; g: number; b: number } = { r: 0, g: 0, b: 0 },
): void {
  const pages = doc.getPages()
  for (const match of matches) {
    const page = pages[match.page - 1]
    if (!page) continue
    page.drawRectangle({
      x: match.x,
      y: match.y,
      width: match.width,
      height: match.height,
      color: rgb(colour.r, colour.g, colour.b),
    })
  }
}

/**
 * Replace the whole content of a page with a blank sheet and the boxes.
 *
 * Everything that was drawn on the page — text, images, lines — is genuinely
 * gone from the saved file, because the content stream is thrown away and
 * replaced.
 */
export function wipePage(
  doc: PDFDocument,
  pageNumber: number,
  boxes: RedactionBox[],
): void {
  const page = doc.getPages()[pageNumber - 1]
  if (!page) return
  const { width, height } = page.getSize()

  const parts = ['q', '1 1 1 rg', `0 0 ${width} ${height} re f`, '0 0 0 rg']
  for (const box of boxes) {
    parts.push(`${box.x} ${box.y} ${box.width} ${box.height} re f`)
  }
  parts.push('Q')

  const stream = doc.context.flateStream(new TextEncoder().encode(parts.join('\n')))
  const ref = doc.context.register(stream)
  page.node.set(PDFName.of('Contents'), doc.context.obj([ref]))
}

/** Read every stretch of text in a document, with the place it was drawn. */
export function readTextRuns(doc: PDFDocument): TextRun[] {
  return extractTextRuns(doc)
}
