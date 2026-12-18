/**
 * Minimal but valid XLSX reading and writing.
 *
 * The writer produces a real Office Open XML workbook (a ZIP with the six
 * required parts) so the result opens in Excel, LibreOffice and Numbers.
 * The reader understands shared strings, inline strings, numbers, booleans
 * and date-formatted serial numbers.
 */
import JSZip from 'jszip'
import { readFileAsArrayBuffer } from '@/utils/download'
import { decodeXmlEntities } from './xml-utils'

/* -------------------------------------------------------------------------- */
/* Writing                                                                     */
/* -------------------------------------------------------------------------- */

/** Convert a zero-based column index into an Excel column letter. */
export function columnLetter(index: number): string {
  let n = index
  let result = ''
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result
    n = Math.floor(n / 26) - 1
  }
  return result
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip characters XML 1.0 cannot represent.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`

const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font><font><b/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

function coreProperties(title: string): string {
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXmlText(title)}</dc:title><dc:creator>OpenKit</dc:creator><cp:lastModifiedBy>OpenKit</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`
}

const APP_PROPERTIES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>OpenKit</Application></Properties>`

function buildCellXml(reference: string, value: string, styleId: number | null): string {
  const style = styleId === null ? '' : ` s="${styleId}"`
  const trimmed = value ?? ''

  if (trimmed === '') {
    return `<c r="${reference}"${style}/>`
  }

  const numeric = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)
  if (numeric) {
    return `<c r="${reference}"${style}><v>${trimmed}</v></c>`
  }

  const lowered = trimmed.trim().toLowerCase()
  if (lowered === 'true' || lowered === 'false') {
    return `<c r="${reference}"${style} t="b"><v>${lowered === 'true' ? 1 : 0}</v></c>`
  }

  return `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXmlText(trimmed)}</t></is></c>`
}

function buildColumnWidths(headers: string[], rows: string[][]): string {
  const widths = headers.map((header, index) => {
    let longest = header.length
    for (let row = 0; row < Math.min(rows.length, 200); row += 1) {
      longest = Math.max(longest, (rows[row][index] ?? '').length)
    }
    return Math.min(Math.max(longest + 2, 8), 60)
  })

  return widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join('')
}

/**
 * Build a real `.xlsx` workbook from a header row and a cell matrix.
 */
export async function buildXlsx(
  sheetName: string,
  headers: string[],
  rows: string[][],
): Promise<Blob> {
  const safeSheetName = (sheetName || 'Sheet1').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1'

  const rowXml: string[] = []
  rowXml.push(
    `<row r="1">${headers
      .map((header, index) => buildCellXml(`${columnLetter(index)}1`, header, 1))
      .join('')}</row>`,
  )
  rows.forEach((row, rowIndex) => {
    const rowNumber = rowIndex + 2
    rowXml.push(
      `<row r="${rowNumber}">${headers
        .map((_, columnIndex) =>
          buildCellXml(`${columnLetter(columnIndex)}${rowNumber}`, row[columnIndex] ?? '', null),
        )
        .join('')}</row>`,
    )
  })

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${buildColumnWidths(headers, rows)}</cols><sheetData>${rowXml.join('')}</sheetData></worksheet>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr/><bookViews><workbookView/></bookViews><sheets><sheet name="${escapeXmlText(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`

  const zip = new JSZip()
  zip.file('[Content_Types].xml', CONTENT_TYPES)
  zip.file('_rels/.rels', ROOT_RELS)
  zip.file('xl/workbook.xml', workbookXml)
  zip.file('xl/_rels/workbook.xml.rels', WORKBOOK_RELS)
  zip.file('xl/styles.xml', STYLES)
  zip.file('xl/worksheets/sheet1.xml', sheetXml)
  zip.file('docProps/core.xml', coreProperties(safeSheetName))
  zip.file('docProps/app.xml', APP_PROPERTIES)

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

/* -------------------------------------------------------------------------- */
/* Reading                                                                     */
/* -------------------------------------------------------------------------- */

export interface XlsxSheet {
  name: string
  rows: string[][]
}

const BUILTIN_DATE_FORMATS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51,
  52, 53, 54, 55, 56, 57, 58,
])

function attributeValue(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`))
  return match ? match[1] : null
}

/** Extract and decode every `<t>` element inside a fragment. */
function extractAllText(fragment: string): string {
  const regex = /<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g
  let out = ''
  let match = regex.exec(fragment)
  while (match !== null) {
    out += match[1] ? decodeXmlEntities(match[1]) : ''
    match = regex.exec(fragment)
  }
  return out
}

/** Parse `xl/sharedStrings.xml` into an array of strings. */
export function parseSharedStrings(xml: string): string[] {
  const strings: string[] = []
  const regex = /<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g
  let match = regex.exec(xml)
  while (match !== null) {
    strings.push(match[1] ? extractAllText(match[1]) : '')
    match = regex.exec(xml)
  }
  return strings
}

/** Work out which cell style indexes represent a date. */
export function parseDateStyles(stylesXml: string): Set<number> {
  const dateStyles = new Set<number>()
  const customDateFormats = new Set<number>()

  const numFmts = stylesXml.match(/<numFmts\b[^>]*>([\s\S]*?)<\/numFmts>/)
  if (numFmts) {
    const regex = /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g
    let match = regex.exec(numFmts[1])
    while (match !== null) {
      const code = match[2].replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, '')
      if (/[ymdhs]/i.test(code)) customDateFormats.add(Number(match[1]))
      match = regex.exec(numFmts[1])
    }
  }

  const cellXfs = stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)
  if (cellXfs) {
    const regex = /<xf\b[^>]*>/g
    let match = regex.exec(cellXfs[1])
    let index = 0
    while (match !== null) {
      const numFmtId = attributeValue(match[0], 'numFmtId')
      if (numFmtId !== null) {
        const id = Number(numFmtId)
        if (BUILTIN_DATE_FORMATS.has(id) || customDateFormats.has(id)) dateStyles.add(index)
      }
      index += 1
      match = regex.exec(cellXfs[1])
    }
  }

  return dateStyles
}

/** Convert a letter reference such as "AB" into a zero-based column index. */
export function columnIndexFromLetters(letters: string): number {
  let index = 0
  for (const char of letters.toUpperCase()) {
    index = index * 26 + (char.charCodeAt(0) - 64)
  }
  return index - 1
}

/** Convert an Excel date serial number into an ISO date string. */
export function excelSerialToDate(serial: number): string {
  const days = Math.floor(serial)
  const fraction = serial - days
  let ms = Date.UTC(1899, 11, 30) + days * 86400000
  if (days < 61) ms += 86400000
  const date = new Date(ms)
  const iso = date.toISOString()
  if (fraction === 0) return iso.slice(0, 10)
  const seconds = Math.round(fraction * 86400)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${iso.slice(0, 10)} ${pad(hours)}:${pad(minutes)}:${pad(secs)}`
}

/** Parse one worksheet XML part into a matrix of strings. */
export function parseWorksheet(
  sheetXml: string,
  sharedStrings: string[],
  dateStyles: Set<number>,
): string[][] {
  const rows: string[][] = []

  // Collect the start of every <row> element, then read the body up to the
  // next row. This avoids the greedy-matching problems a single regex has
  // with self-closing rows.
  const rowStarts: { index: number; attributes: string; bodyStart: number; selfClosing: boolean }[] = []
  const rowTag = /<row([^>]*?)(\/?)>/g
  let tag = rowTag.exec(sheetXml)
  while (tag !== null) {
    rowStarts.push({
      index: tag.index,
      attributes: tag[1] ?? '',
      bodyStart: tag.index + tag[0].length,
      selfClosing: tag[2] === '/',
    })
    tag = rowTag.exec(sheetXml)
  }

  rowStarts.forEach((rowStart, position) => {
    const rowClose = sheetXml.indexOf('</row>', rowStart.bodyStart)
    const bodyEnd = rowClose === -1 ? sheetXml.length : rowClose
    const body = rowStart.selfClosing ? '' : sheetXml.slice(rowStart.bodyStart, bodyEnd)

    const rowNumberAttribute = attributeValue(rowStart.attributes, 'r')
    const rowIndex = rowNumberAttribute !== null ? Number(rowNumberAttribute) - 1 : position

    const cells: string[] = []

    // Same trick for the cells inside the row.
    const cellStarts: { attributes: string; bodyStart: number; selfClosing: boolean }[] = []
    const cellTag = /<c([^>]*?)(\/?)>/g
    let cell = cellTag.exec(body)
    while (cell !== null) {
      cellStarts.push({
        attributes: cell[1] ?? '',
        bodyStart: cell.index + cell[0].length,
        selfClosing: cell[2] === '/',
      })
      cell = cellTag.exec(body)
    }

    cellStarts.forEach((cellStart, cellPosition) => {
      const cellClose = body.indexOf('</c>', cellStart.bodyStart)
      const cellBodyEnd = cellClose === -1 ? body.length : cellClose
      const inner = cellStart.selfClosing
        ? ''
        : body.slice(cellStart.bodyStart, Math.max(cellStart.bodyStart, cellBodyEnd))

      const reference = attributeValue(cellStart.attributes, 'r')
      const type = attributeValue(cellStart.attributes, 't')
      const style = attributeValue(cellStart.attributes, 's')

      const columnIndex =
        reference !== null
          ? columnIndexFromLetters(reference.replace(/[0-9]/g, ''))
          : cellPosition

      let value = ''
      if (type === 's') {
        const raw = /<v>([^<]*)<\/v>/.exec(inner)
        const index = Number(raw ? raw[1] : '0')
        value = sharedStrings[index] ?? ''
      } else if (type === 'inlineStr') {
        value = extractAllText(inner)
      } else if (type === 'b') {
        const raw = /<v>([^<]*)<\/v>/.exec(inner)
        const flag = raw ? raw[1] : ''
        value = flag === '1' ? 'TRUE' : flag === '0' ? 'FALSE' : flag
      } else if (type === 'e' || type === 'd' || type === 'str') {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(inner)
        value = decodeXmlEntities(raw ? raw[1] : '')
      } else {
        const raw = /<v>([^<]*)<\/v>/.exec(inner)
        const text = raw ? raw[1] : ''
        const numeric = Number(text)
        if (text !== '' && Number.isFinite(numeric)) {
          const isDate = style !== null && dateStyles.has(Number(style))
          value = isDate ? excelSerialToDate(numeric) : text
        } else {
          value = decodeXmlEntities(text)
        }
      }

      while (cells.length < columnIndex) cells.push('')
      cells[columnIndex] = value
    })

    while (rows.length < rowIndex) rows.push([])
    rows[rowIndex] = cells
  })

  return rows
}

function readRelationships(xml: string): Map<string, string> {
  const map = new Map<string, string>()
  const regex = /<Relationship\b([^>]*)\/>/g
  let match = regex.exec(xml)
  while (match !== null) {
    const id = attributeValue(match[1], 'Id')
    const target = attributeValue(match[1], 'Target')
    if (id && target) map.set(id, target)
    match = regex.exec(xml)
  }
  return map
}

/**
 * Read an `.xlsx` file and return every sheet as a matrix of strings.
 */
export async function readXlsx(file: File): Promise<XlsxSheet[]> {
  const buffer = await readFileAsArrayBuffer(file)
  const zip = await JSZip.loadAsync(buffer)

  const workbookFile = zip.file('xl/workbook.xml')
  if (!workbookFile) {
    throw new Error('That file is not a valid .xlsx workbook (xl/workbook.xml is missing).')
  }
  const workbookXml = await workbookFile.async('string')

  const sharedStringsFile = zip.file('xl/sharedStrings.xml')
  const sharedStrings = sharedStringsFile
    ? parseSharedStrings(await sharedStringsFile.async('string'))
    : []

  const stylesFile = zip.file('xl/styles.xml')
  const dateStyles = stylesFile
    ? parseDateStyles(await stylesFile.async('string'))
    : new Set<number>()

  const relsFile = zip.file('xl/_rels/workbook.xml.rels')
  const relationships = relsFile
    ? readRelationships(await relsFile.async('string'))
    : new Map<string, string>()

  const sheets: XlsxSheet[] = []
  const sheetRegex = /<sheet\b([^>]*)\/>/g
  let match = sheetRegex.exec(workbookXml)
  while (match !== null) {
    const name = attributeValue(match[1], 'name') ?? `Sheet${sheets.length + 1}`
    const relationshipId = attributeValue(match[1], 'r:id') ?? attributeValue(match[1], 'id')
    const target = relationshipId ? relationships.get(relationshipId) : undefined

    let path = target
      ? target.replace(/^\//, '')
      : `xl/worksheets/sheet${sheets.length + 1}.xml`
    if (!path.startsWith('xl/')) path = `xl/${path.replace(/^\.\//, '')}`

    const sheetFile = zip.file(path)
    if (sheetFile) {
      const sheetXml = await sheetFile.async('string')
      sheets.push({ name, rows: parseWorksheet(sheetXml, sharedStrings, dateStyles) })
    }
    match = sheetRegex.exec(workbookXml)
  }

  if (sheets.length === 0) {
    const fallback = zip.file('xl/worksheets/sheet1.xml')
    if (fallback) {
      const sheetXml = await fallback.async('string')
      sheets.push({ name: 'Sheet1', rows: parseWorksheet(sheetXml, sharedStrings, dateStyles) })
    }
  }

  if (sheets.length === 0) {
    throw new Error('No worksheets were found inside that workbook.')
  }

  return sheets
}
