/**
 * EPUB 3 reading and writing, entirely in the browser.
 *
 * An EPUB file is a ZIP archive with a fixed layout: an uncompressed
 * `mimetype` entry has to be the first thing in the archive, `META-INF/
 * container.xml` points at the package document, and the package document
 * lists the manifest and the reading order.
 *
 * JSZip writes the archive for us. The `mimetype` entry is added first and
 * stored without compression, which is exactly what the specification asks
 * for — the result is checked by reading the local file header back.
 */
import JSZip from 'jszip'
import { escapeXml } from './doc-utils'

/** The MIME type every EPUB file must declare. */
export const EPUB_MIME = 'application/epub+zip'

/* ------------------------------------------------------------------ */
/* Markdown to XHTML                                                   */
/* ------------------------------------------------------------------ */

/** The kinds of block the manuscript converter produces. */
export type EpubBlockKind = 'heading' | 'paragraph' | 'bullet' | 'number' | 'quote' | 'code' | 'rule'

export interface EpubBlock {
  kind: EpubBlockKind
  text: string
  /** Heading level (1–6). */
  level?: number
}

/**
 * Split a manuscript into blocks.
 *
 * Only the small Markdown subset that reads well in an e-reader is
 * supported: headings, bullets, numbered lists, quotes, code fences, rules
 * and paragraphs.
 */
export function parseManuscript(markdown: string): EpubBlock[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: EpubBlock[] = []
  let paragraph: string[] = []
  let inCode = false
  let codeLines: string[] = []

  const flush = () => {
    const text = paragraph.join(' ').trim()
    if (text) blocks.push({ kind: 'paragraph', text })
    paragraph = []
  }

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '')

    if (line.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({ kind: 'code', text: codeLines.join('\n') })
        codeLines = []
        inCode = false
      } else {
        flush()
        inCode = true
      }
      continue
    }
    if (inCode) {
      codeLines.push(raw)
      continue
    }

    if (line.trim() === '') {
      flush()
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flush()
      blocks.push({ kind: 'heading', text: heading[2].trim(), level: heading[1].length })
      continue
    }

    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      flush()
      blocks.push({ kind: 'rule', text: '' })
      continue
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    if (bullet) {
      flush()
      blocks.push({ kind: 'bullet', text: bullet[1].trim() })
      continue
    }

    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (numbered) {
      flush()
      blocks.push({ kind: 'number', text: numbered[1].trim() })
      continue
    }

    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      flush()
      blocks.push({ kind: 'quote', text: quote[1].trim() })
      continue
    }

    paragraph.push(line.trim())
  }

  if (inCode && codeLines.length > 0) blocks.push({ kind: 'code', text: codeLines.join('\n') })
  flush()

  return blocks
}

/** Convert inline Markdown into XHTML, escaping everything first. */
export function inlineToXhtml(text: string): string {
  let out = escapeXml(text)
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
  out = out.replace(/_([^_\n]+)_/g, '<em>$1</em>')
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
  return out
}

/** Render a list of blocks as XHTML. */
export function blocksToXhtml(blocks: EpubBlock[]): string {
  const parts: string[] = []
  let listType: 'bullet' | 'number' | null = null

  const closeList = () => {
    if (listType === 'bullet') parts.push('</ul>')
    if (listType === 'number') parts.push('</ol>')
    listType = null
  }

  for (const block of blocks) {
    if (block.kind === 'bullet' || block.kind === 'number') {
      const wanted = block.kind === 'bullet' ? 'bullet' : 'number'
      if (listType !== wanted) {
        closeList()
        parts.push(wanted === 'bullet' ? '<ul>' : '<ol>')
        listType = wanted
      }
      parts.push(`<li>${inlineToXhtml(block.text)}</li>`)
      continue
    }

    closeList()

    switch (block.kind) {
      case 'heading':
        parts.push(`<h${Math.min(6, Math.max(1, block.level ?? 1))}>${inlineToXhtml(block.text)}</h${Math.min(6, Math.max(1, block.level ?? 1))}>`)
        break
      case 'quote':
        parts.push(`<blockquote><p>${inlineToXhtml(block.text)}</p></blockquote>`)
        break
      case 'code':
        parts.push(`<pre><code>${escapeXml(block.text)}</code></pre>`)
        break
      case 'rule':
        parts.push('<hr />')
        break
      default:
        parts.push(`<p>${inlineToXhtml(block.text)}</p>`)
        break
    }
  }

  closeList()
  return parts.join('\n')
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */

export interface ManuscriptChapter {
  title: string
  body: string
}

/**
 * Split a manuscript into chapters.
 *
 * A line that starts with `## ` starts a new chapter. A manuscript with no
 * such marker is treated as a single chapter.
 */
export function splitChapters(manuscript: string, fallbackTitle = 'Chapter 1'): ManuscriptChapter[] {
  const lines = manuscript.replace(/\r\n?/g, '\n').split('\n')
  const chapters: ManuscriptChapter[] = []
  let current: ManuscriptChapter | null = null

  for (const line of lines) {
    const marker = line.match(/^##\s+(?!#)(.*)$/)
    if (marker) {
      if (current) chapters.push(current)
      current = { title: marker[1].trim() || fallbackTitle, body: '' }
      continue
    }
    if (!current) current = { title: fallbackTitle, body: '' }
    current.body += (current.body ? '\n' : '') + line
  }

  if (current) chapters.push(current)

  return chapters
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

export interface EpubCover {
  /** The raw bytes of the cover image. */
  data: Uint8Array
  /** The media type, e.g. `image/jpeg`. */
  mediaType: string
  /** The file extension used inside the archive. */
  extension: string
  width?: number
  height?: number
}

export interface EpubBuildOptions {
  title: string
  author: string
  language?: string
  publisher?: string
  description?: string
  identifier?: string
  /** The full manuscript, with `## ` chapter markers. */
  manuscript: string
  /** An optional cover image. */
  cover?: EpubCover | null
}

export interface EpubBuildResult {
  blob: Blob
  /** The chapter titles that were written. */
  chapters: string[]
  /** The number of files in the archive. */
  fileCount: number
  /**
   * Whether the archive starts with an uncompressed `mimetype` entry, as the
   * specification requires. Read back from the produced bytes.
   */
  mimetypeIsFirstAndStored: boolean
}

/** A random identifier for the package, falling back when crypto is missing. */
export function makeIdentifier(): string {
  const cryptoRef = globalThis.crypto as Crypto | undefined
  if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
    return `urn:uuid:${cryptoRef.randomUUID()}`
  }
  const random = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')
  return `urn:uuid:00000000-0000-4000-8000-${random}${random}`
}

/** The current time as the `dcterms:modified` stamp the specification wants. */
export function modifiedStamp(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
}

/**
 * Check that the archive starts with a stored `mimetype` entry.
 *
 * The check reads the raw local file header rather than trusting the
 * writer, so it reports what the file really contains.
 */
export function inspectMimetypeEntry(bytes: Uint8Array): boolean {
  if (bytes.length < 30) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // Local file header signature.
  if (view.getUint32(0, true) !== 0x04034b50) return false
  const method = view.getUint16(8, true)
  const nameLength = view.getUint16(26, true)
  const extraLength = view.getUint16(28, true)
  if (method !== 0) return false
  if (extraLength !== 0) return false
  const name = new TextDecoder().decode(bytes.subarray(30, 30 + nameLength))
  return name === 'mimetype'
}

const CONTAINER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`

const STYLE_CSS = `body { font-family: Georgia, "Times New Roman", serif; line-height: 1.5; margin: 1em; }
h1, h2, h3 { font-family: "Helvetica Neue", Arial, sans-serif; line-height: 1.2; }
p { margin: 0 0 0.8em 0; text-align: justify; }
blockquote { margin: 1em 2em; font-style: italic; }
pre { background: #f2f2f2; padding: 0.6em; overflow-x: auto; white-space: pre; }
code { font-family: "Courier New", monospace; }
hr { border: none; border-top: 1px solid #999; margin: 2em 0; }
.cover { margin: 0 0 2em 0; text-align: center; }
.cover img { max-width: 100%; height: auto; }`

/**
 * Build an EPUB 3 file from a manuscript.
 *
 * The archive holds the `mimetype` marker, the container, the package
 * document, a navigation document, a NCX table of contents for older
 * readers, a stylesheet and one XHTML file per chapter.
 */
export async function buildEpub(options: EpubBuildOptions): Promise<EpubBuildResult> {
  const title = options.title.trim() || 'Untitled'
  const author = options.author.trim() || 'Unknown'
  const language = options.language?.trim() || 'en'
  const identifier = options.identifier || makeIdentifier()
  const chapters = splitChapters(options.manuscript, 'Chapter 1')

  const zip = new JSZip()
  // The mimetype entry must come first and must not be compressed.
  zip.file('mimetype', EPUB_MIME, { compression: 'STORE' })
  zip.file('META-INF/container.xml', CONTAINER_XML)

  const manifest: string[] = []
  const spine: string[] = []
  const navPoints: string[] = []
  const ncxPoints: string[] = []

  const cover = options.cover ?? null
  if (cover) {
    manifest.push(
      `<item id="cover-image" href="images/cover.${cover.extension}" media-type="${escapeXml(cover.mediaType)}" properties="cover-image" />`,
    )
  }

  manifest.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />')
  manifest.push('<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />')
  manifest.push('<item id="style" href="style.css" media-type="text/css" />')

  if (cover) {
    zip.file(`OEBPS/images/cover.${cover.extension}`, cover.data)
    const coverPage = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(language)}" lang="${escapeXml(language)}">
<head>
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <section epub:type="cover" xmlns:epub="http://www.idpf.org/2007/ops">
    <div class="cover"><img src="images/cover.${cover.extension}" alt="${escapeXml(title)}" /></div>
  </section>
</body>
</html>`
    zip.file('OEBPS/cover.xhtml', coverPage)
    manifest.push('<item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml" />')
    spine.push('<itemref idref="cover-page" />')
  }

  chapters.forEach((chapter, index) => {
    const id = `chapter-${index + 1}`
    const href = `${id}.xhtml`
    const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(language)}" lang="${escapeXml(language)}">
<head>
  <title>${escapeXml(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <section epub:type="chapter" xmlns:epub="http://www.idpf.org/2007/ops">
    <h1>${escapeXml(chapter.title)}</h1>
${blocksToXhtml(parseManuscript(chapter.body))}
  </section>
</body>
</html>`
    zip.file(`OEBPS/${href}`, xhtml)
    manifest.push(`<item id="${id}" href="${href}" media-type="application/xhtml+xml" />`)
    spine.push(`<itemref idref="${id}" />`)
    navPoints.push(`      <li><a href="${href}">${escapeXml(chapter.title)}</a></li>`)
    ncxPoints.push(
      `    <navPoint id="navpoint-${index + 1}" playOrder="${index + 1}"><navLabel><text>${escapeXml(chapter.title)}</text></navLabel><content src="${href}" /></navPoint>`,
    )
  })

  const nav = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(language)}" lang="${escapeXml(language)}">
<head>
  <title>Contents</title>
  <meta charset="utf-8" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
${navPoints.join('\n')}
    </ol>
  </nav>
</body>
</html>`

  const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(identifier)}" />
    <meta name="dtb:depth" content="1" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>
${ncxPoints.join('\n')}
  </navMap>
</ncx>`

  const metadata: string[] = [
    `<dc:identifier id="pub-id">${escapeXml(identifier)}</dc:identifier>`,
    `<dc:title>${escapeXml(title)}</dc:title>`,
    `<dc:creator>${escapeXml(author)}</dc:creator>`,
    `<dc:language>${escapeXml(language)}</dc:language>`,
    `<dc:date>${new Date().toISOString().slice(0, 10)}</dc:date>`,
    `<meta property="dcterms:modified">${modifiedStamp()}</meta>`,
  ]
  if (options.publisher?.trim()) {
    metadata.push(`<dc:publisher>${escapeXml(options.publisher.trim())}</dc:publisher>`)
  }
  if (options.description?.trim()) {
    metadata.push(`<dc:description>${escapeXml(options.description.trim())}</dc:description>`)
  }
  if (cover) {
    metadata.push('<meta name="cover" content="cover-image" />')
  }

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escapeXml(language)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
${metadata.map((line) => `    ${line}`).join('\n')}
  </metadata>
  <manifest>
${manifest.map((line) => `    ${line}`).join('\n')}
  </manifest>
  <spine toc="ncx">
${spine.map((line) => `    ${line}`).join('\n')}
  </spine>
</package>`

  zip.file('OEBPS/content.opf', opf)
  zip.file('OEBPS/nav.xhtml', nav)
  zip.file('OEBPS/toc.ncx', ncx)
  zip.file('OEBPS/style.css', STYLE_CSS)

  const blob = await zip.generateAsync({ type: 'blob', mimeType: EPUB_MIME })
  const bytes = new Uint8Array(await readBlobBytes(blob))
  const fileCount = Object.keys(zip.files).filter((path) => !zip.files[path].dir).length

  return {
    blob,
    chapters: chapters.map((chapter) => chapter.title),
    fileCount,
    mimetypeIsFirstAndStored: inspectMimetypeEntry(bytes),
  }
}

/** Read a blob into bytes without relying on `Blob.arrayBuffer`. */
export async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer())
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(new Error('could not read the generated file'))
    reader.readAsArrayBuffer(blob)
  })
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

export interface EpubChapter {
  /** The chapter title, taken from the first heading in the file. */
  title: string
  /** The href of the XHTML file inside the archive. */
  href: string
  /** The chapter body as plain text. */
  text: string
  /** The chapter body as Markdown. */
  markdown: string
}

export interface EpubDocument {
  title: string
  author: string
  language: string
  publisher: string
  date: string
  identifier: string
  description: string
  chapters: EpubChapter[]
  /** The table of contents, taken from the navigation document or the NCX. */
  toc: { title: string; href: string }[]
  /** The cover image bytes and its media type. */
  cover: { data: Uint8Array; mediaType: string } | null
  /** The paths of every file in the archive. */
  files: string[]
  /** The size of the `.epub` file that was read. */
  archiveSize: number
  /** The total number of words in the chapters. */
  wordCount: number
}

/**
 * Parse a piece of markup, trying XML first and falling back to HTML.
 *
 * XML is needed to read the namespaced elements of a package document
 * (`dc:title` and friends). Some books in the wild have small markup
 * errors, and the forgiving HTML parser reads those well enough.
 */
function parseMarkup(markup: string): Document {
  const parser = new DOMParser()
  try {
    const xml = parser.parseFromString(markup, 'application/xml')
    if (!xml.getElementsByTagName('parsererror').length) return xml
  } catch {
    // Fall through to the HTML parser.
  }
  return parser.parseFromString(markup, 'text/html')
}

/**
 * Every element with the given local name, whatever namespace it is in.
 *
 * `getElementsByTagName` only matches the exact qualified name, which in an
 * XHTML file means it finds nothing at all.
 */
export function elementsByLocalName(root: Document | Element, name: string): Element[] {
  const all = root.getElementsByTagName('*')
  const found: Element[] = []
  for (let i = 0; i < all.length; i += 1) {
    const element = all[i]
    const local = element.localName ?? element.tagName.toLowerCase()
    if (local.toLowerCase() === name.toLowerCase()) found.push(element)
  }
  return found
}

/** Find the first element with the given local tag name. */
function findTag(doc: Document, tag: string): Element | null {
  return elementsByLocalName(doc, tag)[0] ?? null
}

/** The text of the first element with the given local tag name. */
function tagText(doc: Document, tag: string): string {
  const element = findTag(doc, tag)
  return element?.textContent?.trim() ?? ''
}

/**
 * Convert an XHTML document into Markdown.
 *
 * The document is parsed as HTML rather than XML so that books with small
 * markup errors still read correctly.
 */
export function xhtmlToMarkdown(html: string): string {
  const doc = parseMarkup(html)
  const body = elementsByLocalName(doc, 'body')[0] ?? doc.documentElement
  if (!body) return ''

  const inline = (node: Node): string => {
    let out = ''
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        out += (child.textContent ?? '').replace(/\s+/g, ' ')
        return
      }
      if (child.nodeType !== 1) return
      const element = child as Element
      const tag = element.localName.toLowerCase()
      const inner = inline(element)
      switch (tag) {
        case 'strong':
        case 'b':
          out += `**${inner.trim()}**`
          break
        case 'em':
        case 'i':
          out += `*${inner.trim()}*`
          break
        case 'code':
          out += `\`${inner.trim()}\``
          break
        case 'a': {
          const href = element.getAttribute('href') ?? ''
          out += href ? `[${inner.trim()}](${href})` : inner.trim()
          break
        }
        case 'img': {
          const src = element.getAttribute('src') ?? ''
          const alt = element.getAttribute('alt') ?? ''
          out += `![${alt}](${src})`
          break
        }
        case 'br':
          out += '\n'
          break
        default:
          out += inner
          break
      }
    })
    return out
  }

  const block = (element: Element): string[] => {
    const tag = element.localName.toLowerCase()
    switch (tag) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        return [`${'#'.repeat(Number(tag[1]))} ${inline(element).trim()}`]
      case 'p':
        return [inline(element).trim()]
      case 'li':
        return [inline(element).trim()]
      case 'blockquote': {
        const text = inline(element).trim()
        return text ? [text] : []
      }
      case 'pre':
        return ['```', element.textContent ?? '', '```']
      case 'hr':
        return ['---']
      case 'ul':
      case 'ol': {
        const lines: string[] = []
        element.childNodes.forEach((child) => {
          if (child.nodeType === 1 && (child as Element).localName.toLowerCase() === 'li') {
            const text = inline(child as Element).trim()
            if (!text) return
            lines.push(tag === 'ol' ? `1. ${text}` : `- ${text}`)
          }
        })
        return lines
      }
      case 'section':
      case 'article':
      case 'div':
      case 'body': {
        const lines: string[] = []
        element.childNodes.forEach((child) => {
          if (child.nodeType === 1) lines.push(...block(child as Element))
        })
        return lines
      }
      default: {
        const text = inline(element).trim()
        return text ? [text] : []
      }
    }
  }

  const lines: string[] = []
  body.childNodes.forEach((child) => {
    if (child.nodeType === 1) lines.push(...block(child as Element))
  })

  return lines
    .filter((line) => line !== '')
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** The plain text of a Markdown document. */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Count the words in a piece of text. */
export function countWords(text: string): number {
  const matches = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu)
  return matches ? matches.length : 0
}

/**
 * Read an EPUB file and pull its structure and text apart.
 */
export async function readEpub(file: File): Promise<EpubDocument> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error(
      'That file could not be opened as an EPUB. It has to be a ZIP archive — if it is a DRM-protected EPUB the text cannot be read.',
    )
  }

  const containerEntry = zip.file('META-INF/container.xml')
  if (!containerEntry) {
    throw new Error('That archive has no META-INF/container.xml, so it is not a valid EPUB file.')
  }
  const containerXml = await containerEntry.async('string')
  const containerDoc = parseMarkup(containerXml)
  const rootfile = findTag(containerDoc, 'rootfile')
  const opfPath = rootfile?.getAttribute('full-path')
  if (!opfPath) {
    throw new Error('That EPUB does not say where its package document is, so it cannot be read.')
  }

  const opfEntry = zip.file(opfPath)
  if (!opfEntry) {
    throw new Error(`The package document "${opfPath}" is missing from that archive.`)
  }
  const opfXml = await opfEntry.async('string')
  const opfDoc = parseMarkup(opfXml)

  const title = tagText(opfDoc, 'title')
  const creator = tagText(opfDoc, 'creator')
  const language = tagText(opfDoc, 'language')
  const publisher = tagText(opfDoc, 'publisher')
  const date = tagText(opfDoc, 'date')
  const description = tagText(opfDoc, 'description')
  const identifier = tagText(opfDoc, 'identifier')

  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : ''

  // The manifest lists every file; the spine gives the reading order.
  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>()
  const itemElements = elementsByLocalName(opfDoc, 'item')
  for (let i = 0; i < itemElements.length; i += 1) {
    const item = itemElements[i]
    const id = item.getAttribute('id')
    const href = item.getAttribute('href')
    if (!id || !href) continue
    manifest.set(id, {
      href,
      mediaType: item.getAttribute('media-type') ?? '',
      properties: item.getAttribute('properties') ?? '',
    })
  }

  const spineOrder: { id: string; href: string }[] = []
  const itemrefs = elementsByLocalName(opfDoc, 'itemref')
  for (let i = 0; i < itemrefs.length; i += 1) {
    const idref = itemrefs[i].getAttribute('idref')
    if (!idref) continue
    const item = manifest.get(idref)
    if (item) spineOrder.push({ id: idref, href: item.href })
  }

  const chapters: EpubChapter[] = []
  for (const item of spineOrder) {
    if (!item.href.toLowerCase().endsWith('.xhtml') && !item.href.toLowerCase().endsWith('.html')) {
      continue
    }
    const entry = zip.file(`${base}${item.href}`)
    if (!entry) continue
    const html = await entry.async('string')
    const markdown = xhtmlToMarkdown(html)
    const heading = markdown.match(/^#{1,6}\s+(.*)$/m)
    chapters.push({
      title: heading ? heading[1].trim() : item.href.replace(/\.[^.]+$/, ''),
      href: item.href,
      text: markdownToPlainText(markdown),
      markdown,
    })
  }

  // The table of contents comes from the navigation document, or the NCX.
  let toc: { title: string; href: string }[] = []
  const navItem = [...manifest.values()].find((item) => item.properties.includes('nav'))
  if (navItem) {
    const navEntry = zip.file(`${base}${navItem.href}`)
    if (navEntry) {
      const navDoc = parseMarkup(await navEntry.async('string'))
      const links = elementsByLocalName(navDoc, 'a')
      for (let i = 0; i < links.length; i += 1) {
        const link = links[i]
        const href = link.getAttribute('href')
        if (!href) continue
        toc.push({ title: link.textContent?.trim() ?? '', href })
      }
    }
  }
  if (toc.length === 0) {
    const ncxItem = [...manifest.values()].find((item) => item.mediaType.includes('dtbncx'))
    if (ncxItem) {
      const ncxEntry = zip.file(`${base}${ncxItem.href}`)
      if (ncxEntry) {
        const ncxDoc = parseMarkup(await ncxEntry.async('string'))
        const points = elementsByLocalName(ncxDoc, 'navPoint')
        for (let i = 0; i < points.length; i += 1) {
          const point = points[i]
          const label = elementsByLocalName(point, 'text')[0]?.textContent?.trim() ?? ''
          const src = elementsByLocalName(point, 'content')[0]?.getAttribute('src') ?? ''
          if (src) toc.push({ title: label, href: src })
        }
      }
    }
  }

  // The cover is the manifest item flagged as the cover image.
  let cover: EpubDocument['cover'] = null
  const coverItem =
    [...manifest.values()].find((item) => item.properties.includes('cover-image')) ??
    (() => {
      const meta = elementsByLocalName(opfDoc, 'meta')
      for (let i = 0; i < meta.length; i += 1) {
        if (meta[i].getAttribute('name') === 'cover') {
          const id = meta[i].getAttribute('content')
          return id ? manifest.get(id) : undefined
        }
      }
      return undefined
    })()
  if (coverItem) {
    const entry = zip.file(`${base}${coverItem.href}`)
    if (entry) {
      cover = {
        data: await entry.async('uint8array'),
        mediaType: coverItem.mediaType || 'application/octet-stream',
      }
    }
  }

  const files = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .map((entry) => entry.name)

  const wordCount = chapters.reduce((total, chapter) => total + countWords(chapter.text), 0)

  return {
    title,
    author: creator,
    language,
    publisher,
    date,
    identifier,
    description,
    chapters,
    toc,
    cover,
    files,
    archiveSize: file.size,
    wordCount,
  }
}
