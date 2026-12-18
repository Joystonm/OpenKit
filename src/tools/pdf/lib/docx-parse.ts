/**
 * A small reader for Word (.docx) files.
 *
 * The document body lives in `word/document.xml` inside the ZIP archive. This
 * module pulls the paragraphs out, keeping the bold and italic run flags, and
 * reads the page size from the section properties.
 */

import JSZip from 'jszip'
import type { DocxParagraph } from './docx'

export interface ParsedDocx {
  paragraphs: DocxParagraph[]
  /** Page size in twips (1/1440 inch). */
  pageWidthTwips: number
  pageHeightTwips: number
  /** Margins in twips. */
  margins: { top: number; right: number; bottom: number; left: number }
  /** Number of paragraphs that carried no text. */
  emptyParagraphs: number
}

function numberAttribute(element: Element | null, name: string, fallback: number): number {
  if (!element) return fallback
  const value = element.getAttribute(`w:${name}`)
  if (value === null) return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Read a .docx file and return its paragraphs and page setup. */
export async function parseDocx(bytes: Uint8Array): Promise<ParsedDocx> {
  const zip = await JSZip.loadAsync(bytes)
  const entry = zip.file('word/document.xml')
  if (!entry) {
    throw new Error('That file is not a Word document — word/document.xml is missing.')
  }
  const xml = await entry.async('string')

  const parser = new DOMParser()
  const xmlDocument = parser.parseFromString(xml, 'application/xml')
  if (xmlDocument.getElementsByTagName('parsererror').length > 0) {
    throw new Error('The Word document could not be parsed — its XML looks damaged.')
  }

  const paragraphs: DocxParagraph[] = []
  let emptyParagraphs = 0

  const paragraphElements = Array.from(xmlDocument.getElementsByTagName('w:p'))
  for (const paragraphElement of paragraphElements) {
    const runs = Array.from(paragraphElement.getElementsByTagName('w:r'))
    let text = ''
    let bold = false
    let italic = false
    for (const run of runs) {
      const properties = run.getElementsByTagName('w:rPr')[0]
      if (properties) {
        if (properties.getElementsByTagName('w:b').length > 0) bold = true
        if (properties.getElementsByTagName('w:i').length > 0) italic = true
      }
      const texts = Array.from(run.getElementsByTagName('w:t'))
      for (const textElement of texts) {
        text += textElement.textContent ?? ''
      }
      if (run.getElementsByTagName('w:tab').length > 0) text += '\t'
      if (run.getElementsByTagName('w:br').length > 0) text += '\n'
    }
    const headingMatch = /Heading\s*([12])/i.exec(
      paragraphElement.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') ?? '',
    )
    if (text.trim()) {
      paragraphs.push({
        text,
        bold,
        italic,
        heading: headingMatch
          ? (Number(headingMatch[1]) === 1 ? 1 : 2)
          : undefined,
      })
    } else {
      emptyParagraphs += 1
      paragraphs.push({ text: '' })
    }
  }

  const section = xmlDocument.getElementsByTagName('w:sectPr')[0]
  const pageSize = section?.getElementsByTagName('w:pgSz')[0] ?? null
  const pageMargin = section?.getElementsByTagName('w:pgMar')[0] ?? null

  return {
    paragraphs,
    pageWidthTwips: numberAttribute(pageSize, 'w', 11906),
    pageHeightTwips: numberAttribute(pageSize, 'h', 16838),
    margins: {
      top: numberAttribute(pageMargin, 'top', 1134),
      right: numberAttribute(pageMargin, 'right', 1134),
      bottom: numberAttribute(pageMargin, 'bottom', 1134),
      left: numberAttribute(pageMargin, 'left', 1134),
    },
    emptyParagraphs,
  }
}
