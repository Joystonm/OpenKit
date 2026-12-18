/**
 * A very small Word (.docx) writer.
 *
 * A .docx file is a ZIP archive holding a handful of XML parts. This module
 * writes the smallest set of parts that Word, Pages and LibreOffice accept:
 * the content types, the package relationships and the document body.
 */

import JSZip from 'jszip'

/** One paragraph of text with optional character formatting. */
export interface DocxParagraph {
  text: string
  bold?: boolean
  italic?: boolean
  /** Heading level, 1 for the title, 2 for a section heading. */
  heading?: 1 | 2
}

/** Escape the five characters XML cares about. */
export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function runXml(paragraph: DocxParagraph): string {
  const properties: string[] = []
  if (paragraph.bold) properties.push('<w:b/>')
  if (paragraph.italic) properties.push('<w:i/>')
  const runProperties = properties.length
    ? `<w:rPr>${properties.join('')}</w:rPr>`
    : ''
  return `<w:r>${runProperties}<w:t xml:space="preserve">${escapeXml(paragraph.text)}</w:t></w:r>`
}

function paragraphXml(paragraph: DocxParagraph): string {
  if (paragraph.heading) {
    const style = paragraph.heading === 1 ? 'Heading1' : 'Heading2'
    const size = paragraph.heading === 1 ? '32' : '26'
    return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:rPr><w:sz w:val="${size}"/><w:b/></w:rPr><w:t xml:space="preserve">${escapeXml(
      paragraph.text,
    )}</w:t></w:r></w:p>`
  }
  if (!paragraph.text) return '<w:p/>'
  return `<w:p>${runXml(paragraph)}</w:p>`
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`

const PACKAGE_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style></w:styles>`

function coreProperties(title: string): string {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(
    title,
  )}</dc:title><dc:creator>OpenKit</dc:creator><cp:lastModifiedBy>OpenKit</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`
}

export interface DocxOptions {
  /** Document title shown in the file properties. */
  title?: string
  /** Page size in twips (1/1440 inch). Defaults to A4. */
  pageWidthTwips?: number
  pageHeightTwips?: number
  /** Margins in twips. */
  margins?: { top: number; right: number; bottom: number; left: number }
}

/** Build a .docx file from a list of paragraphs. */
export async function buildDocx(
  paragraphs: DocxParagraph[],
  options: DocxOptions = {},
): Promise<Blob> {
  const zip = new JSZip()

  zip.file('[Content_Types].xml', CONTENT_TYPES)
  zip.file('_rels/.rels', PACKAGE_RELS)
  zip.file('word/_rels/document.xml.rels', DOCUMENT_RELS)
  zip.file('word/styles.xml', STYLES)
  zip.file('docProps/core.xml', coreProperties(options.title ?? 'OpenKit export'))

  const body = paragraphs.map(paragraphXml).join('')
  const pageWidth = options.pageWidthTwips ?? 11906
  const pageHeight = options.pageHeightTwips ?? 16838
  const margins = options.margins ?? { top: 1134, right: 1134, bottom: 1134, left: 1134 }

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="${pageWidth}" w:h="${pageHeight}"/><w:pgMar w:top="${margins.top}" w:right="${margins.right}" w:bottom="${margins.bottom}" w:left="${margins.left}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`

  zip.file('word/document.xml', document)

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}
