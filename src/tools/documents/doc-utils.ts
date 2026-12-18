/**
 * Shared helpers for the document tools.
 *
 * Everything here runs in the browser: `.docx` files are built and read with
 * JSZip, and the Markdown / HTML conversions are hand-written so no external
 * converter is needed.
 */
import JSZip from 'jszip'

/* ------------------------------------------------------------------ */
/* XML helpers                                                         */
/* ------------------------------------------------------------------ */

/** Escape a string for use as XML character data. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip characters that are illegal in XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  times: '×',
  middot: '·',
  bull: '•',
  trade: '™',
  euro: '€',
  pound: '£',
  yen: '¥',
  deg: '°',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
}

/** Decode XML/HTML entities (named, decimal and hexadecimal). */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()]
    return named ?? match
  })
}

/* ------------------------------------------------------------------ */
/* Document model                                                      */
/* ------------------------------------------------------------------ */

/** A run of text inside a paragraph, with optional inline formatting. */
export interface InlineRun {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
}

/** The kinds of block the Markdown → DOCX converter produces. */
export type DocxBlockKind = 'heading' | 'paragraph' | 'bullet' | 'number' | 'quote' | 'code'

export interface DocxBlock {
  kind: DocxBlockKind
  text: string
  /** Heading level (1–6). */
  level?: number
  runs?: InlineRun[]
}

/** A block read back out of an existing `.docx` file. */
export type ReadBlock =
  | { kind: 'paragraph'; text: string; style: string }
  | { kind: 'table'; rows: string[][] }

/* ------------------------------------------------------------------ */
/* Inline Markdown                                                     */
/* ------------------------------------------------------------------ */

const INLINE_PATTERN = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`|\[[^\]]+\]\([^)]*\))/g

/** Split a Markdown line into formatted runs. */
export function parseInline(text: string): InlineRun[] {
  const runs: InlineRun[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  INLINE_PATTERN.lastIndex = 0
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: text.slice(lastIndex, match.index) })
    }
    const token = match[0]
    if (token.startsWith('**') || token.startsWith('__')) {
      runs.push({ text: token.slice(2, -2), bold: true })
    } else if (token.startsWith('`')) {
      runs.push({ text: token.slice(1, -1), code: true })
    } else if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]]+)\]\(([^)]*)\)$/)
      runs.push({ text: link ? link[1] : token })
    } else {
      runs.push({ text: token.slice(1, -1), italic: true })
    }
    lastIndex = match.index + token.length
  }
  if (lastIndex < text.length) runs.push({ text: text.slice(lastIndex) })
  return runs.length > 0 ? runs : [{ text: '' }]
}

/* ------------------------------------------------------------------ */
/* Markdown ⇄ blocks                                                    */
/* ------------------------------------------------------------------ */

/** Parse a Markdown document into the block model used by the DOCX writer. */
export function markdownToBlocks(markdown: string): DocxBlock[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: DocxBlock[] = []
  let paragraph: string[] = []
  let inCode = false
  let codeLines: string[] = []

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const text = paragraph.join(' ').trim()
    if (text) blocks.push({ kind: 'paragraph', text, runs: parseInline(text) })
    paragraph = []
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '')

    if (line.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({ kind: 'code', text: codeLines.join('\n') })
        codeLines = []
        inCode = false
      } else {
        flushParagraph()
        inCode = true
      }
      continue
    }
    if (inCode) {
      codeLines.push(rawLine)
      continue
    }

    if (line.trim() === '') {
      flushParagraph()
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      const level = heading[1].length
      const text = heading[2].trim()
      blocks.push({ kind: 'heading', text, level, runs: parseInline(text) })
      continue
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    if (bullet) {
      flushParagraph()
      const text = bullet[1].trim()
      blocks.push({ kind: 'bullet', text, runs: parseInline(text) })
      continue
    }

    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (numbered) {
      flushParagraph()
      const text = numbered[1].trim()
      blocks.push({ kind: 'number', text, runs: parseInline(text) })
      continue
    }

    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      flushParagraph()
      const text = quote[1].trim()
      blocks.push({ kind: 'quote', text, runs: parseInline(text) })
      continue
    }

    if (/^\s*\|.*\|\s*$/.test(line)) {
      flushParagraph()
      const text = line.trim()
      blocks.push({ kind: 'paragraph', text, runs: [{ text }] })
      continue
    }

    paragraph.push(line.trim())
  }

  if (inCode && codeLines.length > 0) {
    blocks.push({ kind: 'code', text: codeLines.join('\n') })
  }
  flushParagraph()

  return blocks
}

/** Convert blocks read from a `.docx` back into Markdown. */
export function blocksToMarkdown(blocks: ReadBlock[]): string {
  const out: string[] = []
  let inCode = false

  for (const block of blocks) {
    if (block.kind === 'table') {
      const [head, ...rest] = block.rows
      if (head) {
        out.push(`| ${head.join(' | ')} |`)
        out.push(`| ${head.map(() => '---').join(' | ')} |`)
        for (const row of rest) out.push(`| ${row.join(' | ')} |`)
      }
      out.push('')
      continue
    }

    const text = block.text.trim()
    if (!text) continue
    const style = (block.style || '').replace(/\s/g, '')

    if (style === 'Code' || style === 'HTMLPreformatted') {
      if (!inCode) {
        out.push('```')
        inCode = true
      }
      out.push(text)
      continue
    }
    if (inCode) {
      out.push('```')
      inCode = false
    }

    const heading = style.match(/^Heading([1-6])$/)
    if (heading) {
      out.push(`${'#'.repeat(Number(heading[1]))} ${text}`)
      continue
    }
    if (style === 'Title') {
      out.push(`# ${text}`)
      continue
    }
    if (style === 'Subtitle') {
      out.push(`## ${text}`)
      continue
    }
    if (style === 'Quote' || style === 'IntenseQuote') {
      out.push(`> ${text}`)
      continue
    }
    if (style === 'ListParagraph' || style === 'ListBullet' || style === 'ListNumber') {
      out.push(`- ${text}`)
      continue
    }
    out.push(text)
  }

  if (inCode) out.push('```')

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/* ------------------------------------------------------------------ */
/* DOCX writer                                                         */
/* ------------------------------------------------------------------ */

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="xml" ContentType="application/xml" />
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml" />
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml" />
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml" />
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml" />
</Types>`

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml" />
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml" />
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml" />
</Relationships>`

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml" />
</Relationships>`

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" />
        <w:sz w:val="22" />
        <w:szCs w:val="22" />
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault />
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal" />
    <w:qFormat />
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:spacing w:after="240" /></w:pPr>
    <w:rPr><w:b /><w:sz w:val="52" /></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:keepNext /><w:spacing w:before="240" w:after="120" /><w:outlineLvl w:val="0" /></w:pPr>
    <w:rPr><w:b /><w:sz w:val="36" /></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:keepNext /><w:spacing w:before="200" w:after="100" /><w:outlineLvl w:val="1" /></w:pPr>
    <w:rPr><w:b /><w:sz w:val="30" /></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:keepNext /><w:spacing w:before="160" w:after="80" /><w:outlineLvl w:val="2" /></w:pPr>
    <w:rPr><w:b /><w:sz w:val="26" /></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading4">
    <w:name w:val="heading 4" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:keepNext /><w:spacing w:before="140" w:after="70" /><w:outlineLvl w:val="3" /></w:pPr>
    <w:rPr><w:b /><w:sz w:val="24" /></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="ListParagraph">
    <w:name w:val="List Paragraph" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:ind w:left="720" /></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Quote">
    <w:name w:val="Quote" />
    <w:basedOn w:val="Normal" />
    <w:qFormat />
    <w:pPr><w:ind w:left="720" /></w:pPr>
    <w:rPr><w:i /></w:rPr>
  </w:style>
  <w:style w:type="character" w:styleId="CodeChar">
    <w:name w:val="Code Char" />
    <w:basedOn w:val="DefaultParagraphFont" />
    <w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" /></w:rPr>
  </w:style>
</w:styles>`

function coreProperties(title: string): string {
  const stamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>OpenKit</dc:creator>
  <cp:lastModifiedBy>OpenKit</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified>
</cp:coreProperties>`
}

const APP_PROPERTIES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>OpenKit</Application>
</Properties>`

function runXml(run: InlineRun): string {
  const props: string[] = []
  if (run.code) props.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" />')
  if (run.bold) props.push('<w:b />')
  if (run.italic) props.push('<w:i />')
  const rPr = props.length > 0 ? `<w:rPr>${props.join('')}</w:rPr>` : ''
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`
}

function paragraphXml(block: DocxBlock): string {
  const props: string[] = []
  let style = 'Normal'

  switch (block.kind) {
    case 'heading':
      style = `Heading${Math.min(4, Math.max(1, block.level ?? 1))}`
      break
    case 'bullet':
    case 'number':
      style = 'ListParagraph'
      props.push('<w:numPr><w:ilvl w:val="0" /><w:numId w:val="0" /></w:numPr>')
      break
    case 'quote':
      style = 'Quote'
      break
    case 'code':
      style = 'Normal'
      props.push('<w:ind w:left="720" />')
      break
    default:
      break
  }

  const pPr = `<w:pPr><w:pStyle w:val="${style}" />${props.join('')}</w:pPr>`
  const runs = block.runs ?? [{ text: block.text }]
  const prefix = block.kind === 'bullet' ? '•  ' : ''
  const body = runs.length > 0 ? runs : [{ text: prefix + block.text }]

  return `<w:p>${pPr}${body.map(runXml).join('')}</w:p>`
}

/**
 * Build a minimal but valid `.docx` file from Markdown blocks.
 *
 * The archive contains the six parts Word needs: content types, package
 * relationships, the document itself, its relationships, the stylesheet and
 * the document properties.
 */
export async function buildDocx(
  blocks: DocxBlock[],
  options: { title?: string; author?: string } = {},
): Promise<Blob> {
  const body = blocks.map(paragraphXml).join('')
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${body}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838" />
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0" />
    </w:sectPr>
  </w:body>
</w:document>`

  const zip = new JSZip()
  zip.file('[Content_Types].xml', CONTENT_TYPES)
  zip.file('_rels/.rels', ROOT_RELS)
  zip.file('word/document.xml', document)
  zip.file('word/_rels/document.xml.rels', DOCUMENT_RELS)
  zip.file('word/styles.xml', STYLES)
  zip.file('docProps/core.xml', coreProperties(options.title ?? 'Document'))
  zip.file('docProps/app.xml', APP_PROPERTIES)

  return zip.generateAsync({ type: 'blob', mimeType: DOCX_MIME })
}

/** The MIME type for Word documents. */
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/* ------------------------------------------------------------------ */
/* DOCX reader                                                         */
/* ------------------------------------------------------------------ */

const TAG_PATTERN = /<(\/?)(w:[A-Za-z0-9]+)([^>]*?)(\/?)>/g

function attributeValue(attrs: string, name: string): string | null {
  const match = attrs.match(new RegExp(`${name}="([^"]*)"`))
  return match ? match[1] : null
}

/**
 * Extract the paragraphs and tables from a `word/document.xml` payload.
 */
export function parseDocumentXml(xml: string): ReadBlock[] {
  const blocks: ReadBlock[] = []

  let inParagraph = false
  let paragraphText = ''
  let paragraphStyle = ''
  let hasList = false

  let table: { rows: string[][]; row: string[]; cell: string[] } | null = null

  TAG_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = TAG_PATTERN.exec(xml)) !== null) {
    const closing = match[1] === '/'
    const name = match[2]
    const attrs = match[3]
    const selfClosing = match[4] === '/'

    if (name === 'w:t') {
      if (!closing && !selfClosing) {
        const closeIndex = xml.indexOf('</w:t>', TAG_PATTERN.lastIndex)
        const end = closeIndex === -1 ? xml.length : closeIndex
        paragraphText += decodeEntities(xml.slice(TAG_PATTERN.lastIndex, end))
        if (closeIndex !== -1) TAG_PATTERN.lastIndex = closeIndex + 6
      }
      continue
    }

    if (name === 'w:tab') {
      if (!closing && !selfClosing) paragraphText += '\t'
      continue
    }
    if (name === 'w:br' || name === 'w:cr') {
      if (!closing && !selfClosing) paragraphText += '\n'
      continue
    }

    if (!closing) {
      switch (name) {
        case 'w:p':
          inParagraph = true
          paragraphText = ''
          paragraphStyle = ''
          hasList = false
          break
        case 'w:pStyle': {
          const value = attributeValue(attrs, 'w:val')
          if (value && inParagraph) paragraphStyle = value
          break
        }
        case 'w:numPr':
          hasList = true
          break
        case 'w:tbl':
          table = { rows: [], row: [], cell: [] }
          break
        case 'w:tr':
          if (table) table.row = []
          break
        case 'w:tc':
          if (table) table.cell = []
          break
        default:
          break
      }
      continue
    }

    // Closing tags.
    switch (name) {
      case 'w:p': {
        const text = paragraphText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim()
        const style = hasList && paragraphStyle === 'Normal' ? 'ListParagraph' : paragraphStyle
        if (table) {
          table.cell.push(text)
        } else if (text) {
          blocks.push({ kind: 'paragraph', text, style })
        }
        inParagraph = false
        paragraphText = ''
        paragraphStyle = ''
        hasList = false
        break
      }
      case 'w:tc':
        if (table) {
          table.row.push(table.cell.join(' ').trim())
          table.cell = []
        }
        break
      case 'w:tr':
        if (table) {
          table.rows.push(table.row)
          table.row = []
        }
        break
      case 'w:tbl':
        if (table) {
          const rows = table.rows.filter((row) => row.length > 0)
          if (rows.length > 0) blocks.push({ kind: 'table', rows })
          table = null
        }
        break
      default:
        break
    }
  }

  return blocks
}

/** Read a `.docx` file and return its blocks. */
export async function readDocx(file: File): Promise<ReadBlock[]> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error(
      'That file could not be opened as a Word document. Make sure it is a .docx file (not the old .doc format).',
    )
  }
  const entry = zip.file('word/document.xml')
  if (!entry) {
    throw new Error('That file does not look like a Word document — word/document.xml is missing.')
  }
  const xml = await entry.async('string')
  const blocks = parseDocumentXml(xml)
  if (blocks.length === 0) {
    throw new Error('That Word document appears to be empty.')
  }
  return blocks
}

/* ------------------------------------------------------------------ */
/* HTML ⇄ text                                                         */
/* ------------------------------------------------------------------ */

/** Convert plain text to HTML, escaping everything and keeping line breaks. */
export function textToHtml(
  text: string,
  options: { fullDocument?: boolean; title?: string; paragraphs?: boolean } = {},
): string {
  const paragraphs = options.paragraphs ?? true
  const escaped = escapeXml(text)

  let body: string
  if (paragraphs) {
    body = escaped
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => `<p>${chunk.replace(/\n/g, '<br />')}</p>`)
      .join('\n')
  } else {
    body = `<pre>${escaped}</pre>`
  }

  if (!options.fullDocument) return body

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(options.title ?? 'Document')}</title>
</head>
<body>
${body}
</body>
</html>`
}

/**
 * Convert HTML to plain text.
 *
 * Scripts and styles are removed, entities are decoded and block-level
 * elements become line breaks.
 */
export function htmlToText(html: string): string {
  let working = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<head\b[\s\S]*?<\/head\s*>/gi, '')

  working = working.replace(/<br\s*\/?>/gi, '\n')
  working = working.replace(/<hr\s*\/?>/gi, '\n---\n')
  working = working.replace(/<li\b[^>]*>/gi, '\n- ')
  working = working.replace(/<\/(p|div|section|article|header|footer|h[1-6]|li|ul|ol|tr|blockquote|pre)\s*>/gi, '\n')
  working = working.replace(/<(td|th)\b[^>]*>/gi, '\t')
  working = working.replace(/<[^>]+>/g, '')

  const decoded = decodeEntities(working)
  return decoded
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Convert a small, common subset of HTML into Markdown. */
export function htmlToMarkdown(html: string): string {
  let working = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, '')

  working = working.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
  working = working.replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
  working = working.replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
  working = working.replace(/<h[4-6]\b[^>]*>([\s\S]*?)<\/h[4-6]>/gi, '\n#### $1\n')
  working = working.replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
  working = working.replace(/<b\b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
  working = working.replace(/<em\b[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
  working = working.replace(/<i\b[^>]*>([\s\S]*?)<\/i>/gi, '*$1*')
  working = working.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
  working = working.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, '\n```\n$1\n```\n')
  working = working.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, '\n> $1\n')
  working = working.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
  working = working.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
  working = working.replace(/<br\s*\/?>/gi, '\n')
  working = working.replace(/<\/(p|div|section|article|h[1-6]|ul|ol|tr)\s*>/gi, '\n\n')
  working = working.replace(/<[^>]+>/g, '')

  return decodeEntities(working)
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
}
