/**
 * Text extraction for PDFs.
 *
 * `pdf-lib` has no text extraction API, so this module works directly with the
 * PDF object graph: it decodes each page's content stream, walks the text
 * showing operators (`Tj`, `TJ`, `'`, `"`) and maps character codes to Unicode
 * through the font's `/ToUnicode` CMap — falling back to the font's
 * `/Encoding` (WinAnsi, /Differences) and finally to Latin-1 when a font
 * carries no Unicode mapping at all.
 */

import {
  PDFArray,
  PDFContext,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFPage,
  PDFRawStream,
  PDFStream,
  PDFString,
  decodePDFRawStream,
} from 'pdf-lib'
import { glyphNameToChar, winAnsiTable } from './encodings'

export interface PageText {
  /** 1-based page number. */
  pageNumber: number
  /** Text recovered from the page content stream. */
  text: string
  /** Text found in annotations (sticky notes, form fields). */
  annotations: string[]
  /** True when at least one font on the page provided a /ToUnicode map. */
  unicodeMapped: boolean
}

export interface DocumentText {
  pages: PageText[]
  /** All page text joined together. */
  text: string
  /** Human readable notes about anything that could not be decoded. */
  warnings: string[]
}

/** Decode a string object's bytes as Latin-1. */
function latin1String(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += String.fromCharCode(byte)
  return out
}

/**
 * `PDFName.asString()` keeps the leading slash (`/Type0`), but content stream
 * names and the lookups below do not. Normalise to the bare name.
 */
export function stripSlash(name: string): string {
  return name.startsWith('/') ? name.slice(1) : name
}

/** Decode the (possibly filtered) contents of a stream. */
export function decodeStreamBytes(stream: PDFStream): Uint8Array | null {
  try {
    const decoder = decodePDFRawStream(stream as unknown as PDFRawStream)
    return decoder.decode()
  } catch {
    return null
  }
}

/* -------------------------------------------------------------------------- */
/* Fonts                                                                      */
/* -------------------------------------------------------------------------- */

interface FontInfo {
  /** 1 for simple fonts, 2 for composite (Type 0) fonts. */
  bytesPerCode: number
  toUnicode?: Map<number, string>
  encoding?: Map<number, string>
  widths: Map<number, number>
  defaultWidth: number
}

function baseEncodingTable(name: string): Map<number, string> {
  // WinAnsiEncoding covers Latin-1 plus the Windows punctuation block, which
  // is a close enough approximation for MacRoman and StandardEncoding.
  void name
  return winAnsiTable()
}

function parseToUnicodeCMap(bytes: Uint8Array): Map<number, string> {
  const text = latin1String(bytes)
  const map = new Map<number, string>()

  const hexToCode = (token: string): number | null => {
    const hex = token.replace(/[<>]/g, '').replace(/\s+/g, '')
    if (!hex || !/^[0-9A-Fa-f]+$/.test(hex)) return null
    return parseInt(hex, 16)
  }

  const hexToString = (token: string): string => {
    const hex = token.replace(/[<>]/g, '').replace(/\s+/g, '')
    const units: number[] = []
    for (let i = 0; i + 1 < hex.length; i += 2) {
      units.push(parseInt(hex.slice(i, i + 2), 16))
    }
    if (!units.length) return ''
    return String.fromCharCode(...units)
  }

  const increment = (base: string, offset: number): string => {
    if (offset === 0 || !base) return base
    const units = Array.from(base).map((char) => char.charCodeAt(0))
    units[units.length - 1] += offset
    return String.fromCharCode(...units)
  }

  for (const block of text.match(/beginbfchar[\s\S]*?endbfchar/g) ?? []) {
    const tokens = block.match(/<[0-9A-Fa-f\s]+>/g) ?? []
    for (let i = 0; i + 1 < tokens.length; i += 2) {
      const code = hexToCode(tokens[i])
      if (code === null) continue
      map.set(code, hexToString(tokens[i + 1]))
    }
  }

  for (const block of text.match(/beginbfrange[\s\S]*?endbfrange/g) ?? []) {
    const tokens = block.match(/<[0-9A-Fa-f\s]+>|\[[^\]]*\]/g) ?? []
    let index = 0
    while (index < tokens.length) {
      const low = hexToCode(tokens[index])
      const high = index + 1 < tokens.length ? hexToCode(tokens[index + 1]) : null
      if (low === null || high === null) {
        index += 1
        continue
      }
      const third = tokens[index + 2]
      if (third === undefined) break
      if (third.startsWith('[')) {
        const items = third.match(/<[0-9A-Fa-f\s]+>/g) ?? []
        items.forEach((item, offset) => {
          map.set(low + offset, hexToString(item))
        })
      } else {
        const base = hexToString(third)
        for (let offset = 0; offset <= high - low; offset++) {
          map.set(low + offset, increment(base, offset))
        }
      }
      index += 3
    }
  }

  return map
}

function readSimpleWidths(dict: PDFDict): { widths: Map<number, number>; fallback: number } {
  const widths = new Map<number, number>()
  const firstChar = dict.lookupMaybe(PDFName.of('FirstChar'), PDFNumber)?.asNumber() ?? 0
  const array = dict.lookupMaybe(PDFName.of('Widths'), PDFArray)
  if (array) {
    for (let i = 0; i < array.size(); i++) {
      const width = array.lookupMaybe(i, PDFNumber)
      if (width) widths.set(firstChar + i, width.asNumber())
    }
  }
  const descriptor = dict.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict)
  const missing = descriptor?.lookupMaybe(PDFName.of('MissingWidth'), PDFNumber)?.asNumber()
  return { widths, fallback: missing ?? 500 }
}

function readCompositeWidths(dict: PDFDict): { widths: Map<number, number>; fallback: number } {
  const widths = new Map<number, number>()
  const descendants = dict.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray)
  const child = descendants?.lookupMaybe(0, PDFDict)
  const fallback = child?.lookupMaybe(PDFName.of('DW'), PDFNumber)?.asNumber() ?? 1000
  const wArray = child?.lookupMaybe(PDFName.of('W'), PDFArray)
  if (!wArray) return { widths, fallback }

  let index = 0
  while (index < wArray.size()) {
    const first = wArray.lookupMaybe(index, PDFNumber)
    if (!first) {
      index += 1
      continue
    }
    const next = wArray.get(index + 1)
    if (next instanceof PDFArray) {
      for (let i = 0; i < next.size(); i++) {
        const width = next.lookupMaybe(i, PDFNumber)
        if (width) widths.set(first.asNumber() + i, width.asNumber())
      }
      index += 2
      continue
    }
    const last = wArray.lookupMaybe(index + 1, PDFNumber)
    const width = wArray.lookupMaybe(index + 2, PDFNumber)
    if (last && width) {
      for (let code = first.asNumber(); code <= last.asNumber(); code++) {
        widths.set(code, width.asNumber())
      }
      index += 3
      continue
    }
    index += 1
  }
  return { widths, fallback }
}

function buildFontInfo(context: PDFContext, fontDict: PDFDict): FontInfo {
  const subtype = stripSlash(
    fontDict.lookupMaybe(PDFName.of('Subtype'), PDFName)?.asString() ?? '',
  )
  const composite = subtype === 'Type0'

  const widthInfo = composite ? readCompositeWidths(fontDict) : readSimpleWidths(fontDict)
  const info: FontInfo = {
    bytesPerCode: composite ? 2 : 1,
    widths: widthInfo.widths,
    defaultWidth: widthInfo.fallback,
  }

  const toUnicodeStream = fontDict.lookupMaybe(PDFName.of('ToUnicode'), PDFStream)
  if (toUnicodeStream) {
    const bytes = decodeStreamBytes(toUnicodeStream)
    if (bytes) {
      const map = parseToUnicodeCMap(bytes)
      if (map.size) info.toUnicode = map
    }
  }

  const encoding = fontDict.lookup(PDFName.of('Encoding'))
  if (encoding instanceof PDFName) {
    info.encoding = baseEncodingTable(stripSlash(encoding.asString()))
  } else if (encoding instanceof PDFDict) {
    const base = encoding.lookupMaybe(PDFName.of('BaseEncoding'), PDFName)
    const table = base ? baseEncodingTable(stripSlash(base.asString())) : winAnsiTable()
    const differences = encoding.lookupMaybe(PDFName.of('Differences'), PDFArray)
    if (differences) {
      let code = 0
      for (let i = 0; i < differences.size(); i++) {
        const entry = differences.get(i)
        if (entry instanceof PDFNumber) {
          code = entry.asNumber()
        } else if (entry instanceof PDFName) {
          const char = glyphNameToChar(stripSlash(entry.asString()))
          if (char) table.set(code, char)
          code += 1
        }
      }
    }
    info.encoding = table
  }

  void context
  return info
}

/** Collect the fonts referenced by a page's resource dictionary. */
function pageFonts(page: PDFPage): Map<string, FontInfo> {
  const fonts = new Map<string, FontInfo>()
  const context = page.node.context
  const resources = page.node.getInheritableAttribute(PDFName.of('Resources'))
  if (!(resources instanceof PDFDict)) return fonts
  const fontDict = resources.lookupMaybe(PDFName.of('Font'), PDFDict)
  if (!fontDict) return fonts

  for (const [name, ref] of fontDict.entries()) {
    const resolved = context.lookup(ref)
    if (resolved instanceof PDFDict) {
      fonts.set(stripSlash(name.asString()), buildFontInfo(context, resolved))
    }
  }
  return fonts
}

/* -------------------------------------------------------------------------- */
/* Content stream interpretation                                              */
/* -------------------------------------------------------------------------- */

interface NameToken {
  name: string
}

type Operand = number | NameToken | Uint8Array | Operand[]

function multiply(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ]
}

function isWhite(code: number): boolean {
  return (
    code === 0x20 ||
    code === 0x0a ||
    code === 0x0d ||
    code === 0x09 ||
    code === 0x0c ||
    code === 0x00
  )
}

function isDelimiter(code: number): boolean {
  return (
    code === 0x28 ||
    code === 0x29 ||
    code === 0x3c ||
    code === 0x3e ||
    code === 0x5b ||
    code === 0x5d ||
    code === 0x7b ||
    code === 0x7d ||
    code === 0x2f ||
    code === 0x25
  )
}

type ContentToken =
  | { kind: 'number'; value: number }
  | { kind: 'string'; bytes: Uint8Array }
  | { kind: 'name'; value: string }
  | { kind: 'operator'; value: string }
  | { kind: 'arrayStart' }
  | { kind: 'arrayEnd' }
  | { kind: 'dictStart' }
  | { kind: 'dictEnd' }

/** Tokenise a content stream into operands and operators. */
export function tokenizeContent(bytes: Uint8Array): ContentToken[] {
  const tokens: ContentToken[] = []
  let index = 0

  const pushOperator = (text: string) => {
    if (text) tokens.push({ kind: 'operator', value: text })
  }

  while (index < bytes.length) {
    const code = bytes[index]

    if (isWhite(code)) {
      index += 1
      continue
    }
    if (code === 0x25) {
      while (index < bytes.length && bytes[index] !== 0x0a && bytes[index] !== 0x0d) index += 1
      continue
    }
    if (code === 0x28) {
      const out: number[] = []
      index += 1
      let depth = 1
      while (index < bytes.length && depth > 0) {
        const current = bytes[index]
        if (current === 0x5c) {
          index += 1
          const escape = bytes[index]
          switch (escape) {
            case 0x6e:
              out.push(10)
              index += 1
              break
            case 0x72:
              out.push(13)
              index += 1
              break
            case 0x74:
              out.push(9)
              index += 1
              break
            case 0x62:
              out.push(8)
              index += 1
              break
            case 0x66:
              out.push(12)
              index += 1
              break
            case 0x28:
              out.push(40)
              index += 1
              break
            case 0x29:
              out.push(41)
              index += 1
              break
            case 0x5c:
              out.push(92)
              index += 1
              break
            case 0x0d:
              index += 1
              if (bytes[index] === 0x0a) index += 1
              break
            case 0x0a:
              index += 1
              break
            default:
              if (escape >= 0x30 && escape <= 0x37) {
                let octal = ''
                while (
                  octal.length < 3 &&
                  bytes[index] >= 0x30 &&
                  bytes[index] <= 0x37
                ) {
                  octal += String.fromCharCode(bytes[index])
                  index += 1
                }
                out.push(parseInt(octal, 8) & 0xff)
              } else if (escape !== undefined) {
                out.push(escape)
                index += 1
              }
          }
          continue
        }
        if (current === 0x28) {
          depth += 1
          out.push(current)
          index += 1
          continue
        }
        if (current === 0x29) {
          depth -= 1
          if (depth > 0) out.push(current)
          index += 1
          continue
        }
        out.push(current)
        index += 1
      }
      tokens.push({ kind: 'string', bytes: Uint8Array.from(out) })
      continue
    }
    if (code === 0x3c && bytes[index + 1] === 0x3c) {
      tokens.push({ kind: 'dictStart' })
      index += 2
      continue
    }
    if (code === 0x3e && bytes[index + 1] === 0x3e) {
      tokens.push({ kind: 'dictEnd' })
      index += 2
      continue
    }
    if (code === 0x3c) {
      index += 1
      let hex = ''
      while (index < bytes.length && bytes[index] !== 0x3e) {
        const current = bytes[index]
        const isHex =
          (current >= 0x30 && current <= 0x39) ||
          (current >= 0x41 && current <= 0x46) ||
          (current >= 0x61 && current <= 0x66)
        if (isHex) hex += String.fromCharCode(current)
        index += 1
      }
      index += 1
      if (hex.length % 2 === 1) hex += '0'
      const out = new Uint8Array(hex.length / 2)
      for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
      }
      tokens.push({ kind: 'string', bytes: out })
      continue
    }
    if (code === 0x5b) {
      tokens.push({ kind: 'arrayStart' })
      index += 1
      continue
    }
    if (code === 0x5d) {
      tokens.push({ kind: 'arrayEnd' })
      index += 1
      continue
    }
    if (code === 0x2f) {
      index += 1
      let name = ''
      while (index < bytes.length && !isWhite(bytes[index]) && !isDelimiter(bytes[index])) {
        const current = bytes[index]
        if (current === 0x23 && index + 2 < bytes.length) {
          const hex = String.fromCharCode(bytes[index + 1], bytes[index + 2])
          const parsed = parseInt(hex, 16)
          if (!Number.isNaN(parsed)) name += String.fromCharCode(parsed)
          index += 3
          continue
        }
        name += String.fromCharCode(current)
        index += 1
      }
      tokens.push({ kind: 'name', value: name })
      continue
    }

    let text = ''
    while (index < bytes.length && !isWhite(bytes[index]) && !isDelimiter(bytes[index])) {
      text += String.fromCharCode(bytes[index])
      index += 1
    }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) {
      const value = Number(text)
      if (!Number.isNaN(value)) {
        tokens.push({ kind: 'number', value })
        continue
      }
    }
    pushOperator(text)
  }

  return tokens
}

function decodeShowString(bytes: Uint8Array, font: FontInfo | null): string {
  if (!font) return latin1String(bytes)
  const out: string[] = []
  if (font.bytesPerCode === 2) {
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1]
      const mapped = font.toUnicode?.get(code) ?? font.encoding?.get(code)
      if (mapped) out.push(mapped)
    }
  } else {
    for (const byte of bytes) {
      const mapped = font.toUnicode?.get(byte) ?? font.encoding?.get(byte)
      out.push(mapped ?? String.fromCharCode(byte))
    }
  }
  return out.join('')
}

function measureAdvance(bytes: Uint8Array, font: FontInfo | null, fontSize: number): number {
  if (!font) return bytes.length * fontSize * 0.5
  let total = 0
  const codes: number[] = []
  if (font.bytesPerCode === 2) {
    for (let i = 0; i + 1 < bytes.length; i += 2) codes.push((bytes[i] << 8) | bytes[i + 1])
  } else {
    for (const byte of bytes) codes.push(byte)
  }
  for (const code of codes) {
    const width = font.widths.get(code) ?? font.defaultWidth
    total += (width / 1000) * fontSize
  }
  return total
}

export interface ContentTextResult {
  text: string
  unicodeMapped: boolean
}

/**
 * A stretch of text drawn on a page, with where it was drawn.
 *
 * The position is the origin of the text in PDF user space (points from the
 * bottom left of the page) and `width` is how far the run reaches.
 */
export interface TextRun {
  text: string
  x: number
  y: number
  /** The font size in points. */
  size: number
  width: number
  /** The 1-based page the run was found on. */
  page?: number
}

/** Interpret a page's content stream and return the visible text. */
export function extractTextFromContent(
  bytes: Uint8Array,
  fonts: Map<string, FontInfo>,
  runs?: TextRun[],
): ContentTextResult {
  const tokens = tokenizeContent(bytes)
  const stack: Operand[] = []

  let textMatrix = [1, 0, 0, 1, 0, 0]
  let lineMatrix = [1, 0, 0, 1, 0, 0]
  let leading = 0
  let fontSize = 0
  let font: FontInfo | null = null
  let lastX: number | null = null
  let lastY: number | null = null

  const output: string[] = []
  let unicodeMapped = false

  const pushText = (value: string) => {
    if (!value) return
    if (output.length && !output[output.length - 1].endsWith('\n')) output.push(value)
    else output.push(value)
  }

  const showString = (raw: Uint8Array) => {
    const x = textMatrix[4]
    const y = textMatrix[5]
    const threshold = Math.max(1, fontSize * 0.3)
    if (lastX !== null && lastY !== null) {
      const deltaY = Math.abs(y - lastY)
      const deltaX = x - lastX
      if (deltaY > threshold) {
        output.push('\n')
      } else if (deltaX < -Math.max(1, fontSize * 0.1)) {
        output.push('\n')
      } else if (deltaX > fontSize * 0.22) {
        output.push(' ')
      }
    }
    const decoded = decodeShowString(raw, font)
    if (font?.toUnicode) unicodeMapped = true
    pushText(decoded)
    const advance = measureAdvance(raw, font, fontSize)
    if (runs && decoded && fontSize > 0) {
      runs.push({ text: decoded, x, y, size: fontSize, width: advance })
    }
    textMatrix = multiply([1, 0, 0, 1, advance, 0], textMatrix)
    lastX = textMatrix[4]
    lastY = textMatrix[5]
  }

  const numberOf = (value: Operand | undefined, fallback = 0): number =>
    typeof value === 'number' ? value : fallback

  const nameOf = (value: Operand | undefined): string =>
    value && typeof value === 'object' && !(value instanceof Uint8Array) && !Array.isArray(value)
      ? (value as NameToken).name
      : ''

  const bytesOf = (value: Operand | undefined): Uint8Array | null =>
    value instanceof Uint8Array ? value : null

  for (const token of tokens) {
    if (token.kind === 'number') {
      stack.push(token.value)
      continue
    }
    if (token.kind === 'string') {
      stack.push(token.bytes)
      continue
    }
    if (token.kind === 'name') {
      stack.push({ name: token.value })
      continue
    }
    if (token.kind === 'arrayStart') {
      const items: Operand[] = []
      stack.push(items)
      continue
    }
    if (token.kind === 'arrayEnd' || token.kind === 'dictStart' || token.kind === 'dictEnd') {
      continue
    }

    const operator = token.value
    switch (operator) {
      case 'BT':
        textMatrix = [1, 0, 0, 1, 0, 0]
        lineMatrix = [1, 0, 0, 1, 0, 0]
        break
      case 'ET':
        break
      case 'Tf': {
        const name = nameOf(stack[stack.length - 2])
        fontSize = numberOf(stack[stack.length - 1], 0)
        font = fonts.get(name) ?? null
        break
      }
      case 'TL':
        leading = numberOf(stack[stack.length - 1], 0)
        break
      case 'Td':
      case 'TD': {
        const tx = numberOf(stack[stack.length - 2], 0)
        const ty = numberOf(stack[stack.length - 1], 0)
        if (operator === 'TD') leading = -ty
        lineMatrix = multiply([1, 0, 0, 1, tx, ty], lineMatrix)
        textMatrix = [...lineMatrix]
        break
      }
      case 'Tm': {
        const values = stack.slice(-6).map((value) => numberOf(value, 0))
        if (values.length === 6) {
          textMatrix = [...values]
          lineMatrix = [...values]
        }
        break
      }
      case 'T*': {
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix)
        textMatrix = [...lineMatrix]
        break
      }
      case 'Tj': {
        const raw = bytesOf(stack[stack.length - 1])
        if (raw) showString(raw)
        break
      }
      case "'": {
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix)
        textMatrix = [...lineMatrix]
        const raw = bytesOf(stack[stack.length - 1])
        if (raw) showString(raw)
        break
      }
      case '"': {
        lineMatrix = multiply([1, 0, 0, 1, 0, -leading], lineMatrix)
        textMatrix = [...lineMatrix]
        const raw = bytesOf(stack[stack.length - 1])
        if (raw) showString(raw)
        break
      }
      case 'TJ': {
        const items = stack[stack.length - 1]
        if (Array.isArray(items)) {
          for (const item of items) {
            if (item instanceof Uint8Array) {
              showString(item)
            } else if (typeof item === 'number' && item < -180) {
              output.push(' ')
            }
          }
        }
        break
      }
      default:
        break
    }
    stack.length = 0
  }

  const text = output
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { text, unicodeMapped }
}

/* -------------------------------------------------------------------------- */
/* Page and document level extraction                                         */
/* -------------------------------------------------------------------------- */

/** All content stream bytes for a page, concatenated. */
export function pageContentBytes(page: PDFPage): Uint8Array {
  const context = page.node.context
  const contents = page.node.Contents()
  const parts: Uint8Array[] = []

  const collect = (value: PDFObject) => {
    const resolved = context.lookup(value)
    if (resolved instanceof PDFStream) {
      const bytes = decodeStreamBytes(resolved)
      if (bytes) parts.push(bytes)
    }
  }

  if (contents instanceof PDFStream) {
    collect(contents)
  } else if (contents instanceof PDFArray) {
    for (let i = 0; i < contents.size(); i++) collect(contents.get(i))
  }

  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const merged = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    merged.set(part, offset)
    offset += part.length
  }
  return merged
}

/** Annotation (sticky note) text attached to a page. */
export function pageAnnotationText(page: PDFPage): string[] {
  const context = page.node.context
  const annots = page.node.Annots()
  if (!annots) return []
  const notes: string[] = []
  for (let i = 0; i < annots.size(); i++) {
    const annot = context.lookup(annots.get(i))
    if (!(annot instanceof PDFDict)) continue
    const value = annot.lookup(PDFName.of('Contents'))
    if (value instanceof PDFString || value instanceof PDFHexString) {
      const text = value.decodeText().trim()
      if (text) notes.push(text)
    }
  }
  return notes
}

/** Extract the text of every page in a document. */
/**
 * Every stretch of text in the document, with the place it was drawn.
 *
 * This is what the redaction tool uses to find where a word sits on a page.
 */
export function extractTextRuns(doc: PDFDocument): TextRun[] {
  const all: TextRun[] = []

  for (let index = 0; index < doc.getPageCount(); index += 1) {
    const page = doc.getPage(index)
    const bytes = pageContentBytes(page)
    const fonts = pageFonts(page)
    const runs: TextRun[] = []
    extractTextFromContent(bytes, fonts, runs)
    for (const run of runs) {
      all.push({ ...run, page: index + 1 })
    }
  }

  return all
}

export function extractDocumentText(doc: PDFDocument): DocumentText {
  const pages: PageText[] = []
  const warnings: string[] = []
  let sawUnmapped = false

  for (let index = 0; index < doc.getPageCount(); index++) {
    const page = doc.getPage(index)
    const bytes = pageContentBytes(page)
    const fonts = pageFonts(page)
    const result = extractTextFromContent(bytes, fonts)
    if (!result.unicodeMapped && fonts.size > 0) sawUnmapped = true
    pages.push({
      pageNumber: index + 1,
      text: result.text,
      annotations: pageAnnotationText(page),
      unicodeMapped: result.unicodeMapped,
    })
  }

  if (sawUnmapped) {
    warnings.push(
      'Some fonts have no /ToUnicode map, so their characters were decoded with the font encoding and may be inaccurate.',
    )
  }

  return {
    pages,
    text: pages.map((page) => page.text).join('\n\n'),
    warnings,
  }
}
