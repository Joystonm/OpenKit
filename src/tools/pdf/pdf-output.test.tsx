import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { deflateSync } from 'node:zlib'
import { pdfTools } from './index'

const downloads: { blob: Blob; filename: string }[] = []
vi.mock('@/utils/download', async () => {
  const actual = await vi.importActual<typeof import('@/utils/download')>('@/utils/download')
  return {
    ...actual,
    downloadBlob: (blob: Blob, filename: string) => {
      downloads.push({ blob, filename })
    },
  }
})

beforeEach(() => {
  downloads.length = 0
})

/* ------------------------------------------------------------------ */
/* A tiny PNG writer so the image paths can be exercised for real.    */
/* ------------------------------------------------------------------ */

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i]
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const body = new Uint8Array(typeBytes.length + data.length)
  body.set(typeBytes, 0)
  body.set(data, typeBytes.length)
  const crc = crc32(body)
  const out = new Uint8Array(4 + body.length + 4)
  new DataView(out.buffer).setUint32(0, data.length)
  out.set(body, 4)
  new DataView(out.buffer).setUint32(4 + body.length, crc)
  return out
}

/** Build a PNG from a list of RGB triplets, one per pixel (row major). */
function makePng(pixels: [number, number, number][]): Uint8Array {
  const width = pixels.length
  const height = 1
  const ihdr = new Uint8Array(13)
  const view = new DataView(ihdr.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour
  const raw = new Uint8Array(height * (1 + width * 3))
  for (let i = 0; i < pixels.length; i += 1) {
    raw[1 + i * 3] = pixels[i][0]
    raw[1 + i * 3 + 1] = pixels[i][1]
    raw[1 + i * 3 + 2] = pixels[i][2]
  }
  const idat = new Uint8Array(deflateSync(Buffer.from(raw)))
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array(0)),
  ]
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

const RED: [number, number, number] = [255, 0, 0]
const GREEN: [number, number, number] = [0, 255, 0]
const BLUE: [number, number, number] = [0, 0, 255]
const WHITE: [number, number, number] = [255, 255, 255]

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

async function makePdf(text: string, pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([300, 400])
    page.drawText(`${text} page ${i + 1}`, { x: 20, y: 340, size: 14, font })
  }
  return doc.save()
}

/** A PDF whose single page carries a real embedded PNG image. */
async function makePdfWithImage(png: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const image = await doc.embedPng(png)
  const page = doc.addPage([300, 400])
  page.drawImage(image, { x: 20, y: 200, width: 200, height: 100 })
  return doc.save()
}

function file(bytes: Uint8Array, name: string, type: string): File {
  return new File([bytes as BlobPart], name, { type })
}

function pdfFile(bytes: Uint8Array, name = 'sample.pdf'): File {
  return new File([bytes as BlobPart], name, { type: 'application/pdf' })
}

async function dropFiles(container: HTMLElement, files: File[]) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  fireEvent.change(input)
}

function findButton(pattern: RegExp): HTMLElement {
  const button = screen.getAllByRole('button').find((b) => pattern.test(b.textContent ?? ''))
  if (!button) throw new Error(`No button matching ${pattern}`)
  return button
}

async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer())
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(new Error('could not read blob'))
    reader.readAsArrayBuffer(blob)
  })
}

async function runAndDownload(action: RegExp, download: RegExp) {
  fireEvent.click(findButton(action))
  await waitFor(() => expect(screen.getByRole('button', { name: download })).toBeTruthy(), {
    timeout: 8000,
  })
  fireEvent.click(screen.getByRole('button', { name: download }))
  await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })
  return downloads[0]
}

async function loadTool(id: string) {
  const tool = pdfTools.find((t) => t.id === id)!
  const mod = await tool.load()
  return { tool, mod }
}

/* ------------------------------------------------------------------ */
/* File in - file out tools                                            */
/* ------------------------------------------------------------------ */

describe('pdf merger', () => {
  it('produces a three page PDF', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-merger')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      pdfFile(await makePdf('Alpha', 1), 'a.pdf'),
      pdfFile(await makePdf('Beta', 2), 'b.pdf'),
    ])
    await waitFor(() => expect(screen.getByText('a.pdf')).toBeTruthy())
    expect(screen.getByText(/^1 page ·/)).toBeTruthy()
    expect(screen.getByText(/^2 pages ·/)).toBeTruthy()

    const out = await runAndDownload(/merge pdfs/i, /download merged pdf/i)
    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(3)
    expect(out.filename).toBe('merged.pdf')
  })
})

describe('pdf splitter', () => {
  it('produces a ZIP with three single page PDFs', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-splitter')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Split', 3))])
    await waitFor(() => expect(screen.getByText(/3 pages/)).toBeTruthy())

    const out = await runAndDownload(/split pdf/i, /download zip archive/i)
    expect(out.filename).toBe('sample-split.zip')

    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(await blobToBytes(out.blob))
    const names = Object.keys(zip.files).filter((n) => n.endsWith('.pdf'))
    expect(names).toHaveLength(3)
    const first = await zip.files[names[0]].async('uint8array')
    const doc = await PDFDocument.load(first)
    expect(doc.getPageCount()).toBe(1)
  })
})

describe('pdf page numbering', () => {
  it('stamps a footer on every page', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-page-numbering')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Numbered', 3))])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const out = await runAndDownload(/add page numbers/i, /download numbered pdf/i)
    expect(out.filename).toBe('sample-numbered.pdf')

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(3)
    const { extractDocumentText } = await import('./lib/text-extract')
    const text = extractDocumentText(doc).text
    expect(text).toContain('Page 1 of 3')
    expect(text).toContain('Page 3 of 3')
  })
})

describe('pdf watermark', () => {
  it('stamps the watermark text', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-watermark')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Body'))])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const textInput = container.querySelector('input[type="text"]') as HTMLInputElement
    fireEvent.change(textInput, { target: { value: 'DRAFT' } })

    const out = await runAndDownload(/apply watermark/i, /download watermarked pdf/i)
    expect(out.filename).toBe('sample-watermarked.pdf')

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    const { extractDocumentText } = await import('./lib/text-extract')
    expect(extractDocumentText(doc).text).toContain('DRAFT')
  })
})

describe('pdf cropper', () => {
  it('sets a crop box', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-cropper')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Crop'))])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const out = await runAndDownload(/crop pdf/i, /download cropped pdf/i)
    expect(out.filename).toBe('sample-cropped.pdf')

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    const page = doc.getPage(0)
    const box = page.getCropBox()
    expect(box.width).toBeLessThanOrEqual(page.getWidth())
    expect(box.height).toBeLessThanOrEqual(page.getHeight())
  })
})

describe('pdf password protection', () => {
  it('produces a genuinely encrypted PDF', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-password-protection')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Secret'))])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const passwordInput = container.querySelector('input[type="password"]') as HTMLInputElement
    expect(passwordInput).toBeTruthy()
    fireEvent.change(passwordInput, { target: { value: 'hunter2' } })

    const out = await runAndDownload(/protect pdf/i, /download protected pdf/i)
    expect(out.filename).toBe('sample-protected.pdf')

    const bytes = await blobToBytes(out.blob)
    const raw = new TextDecoder('latin1').decode(bytes)
    expect(raw).toContain('/Encrypt')
    await expect(PDFDocument.load(bytes)).rejects.toThrow()
  })
})

describe('pdf metadata viewer', () => {
  it('saves the edited title', async () => {
    const doc = await PDFDocument.create()
    doc.setTitle('Old Title')
    doc.setAuthor('The Author')
    const page = doc.addPage()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    page.drawText('body', { x: 10, y: 10, size: 12, font })
    const bytes = await doc.save()

    const tool = pdfTools.find((t) => t.id === 'pdf-metadata-viewer')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)
    await dropFiles(container, [pdfFile(bytes)])

    await waitFor(() => expect(screen.getByDisplayValue('Old Title')).toBeTruthy())
    fireEvent.change(screen.getByDisplayValue('Old Title'), { target: { value: 'New Title' } })

    const out = await runAndDownload(/save metadata/i, /download updated pdf/i)
    const saved = await PDFDocument.load(await blobToBytes(out.blob))
    expect(saved.getTitle()).toBe('New Title')
    expect(saved.getAuthor()).toBe('The Author')
  })
})

describe('pdf page rotator', () => {
  it('rotates the pages', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-page-rotator')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Rotate', 2))])
    await waitFor(() => expect(screen.getByText(/2 pages/)).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'Rotate page 1 right' }))
    const out = await runAndDownload(/apply rotation/i, /download result pdf/i)

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(2)
    expect(doc.getPage(0).getRotation().angle).toBe(90)
    expect(doc.getPage(1).getRotation().angle).toBe(0)
  })
})

describe('pdf page deleter', () => {
  it('removes the ticked pages', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-page-deleter')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Delete', 3))])
    await waitFor(() => expect(screen.getByText(/3 pages/)).toBeTruthy())

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select page 1' }))
    const out = await runAndDownload(/delete pages/i, /download result pdf/i)

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(2)
  })
})

describe('pdf page reorder', () => {
  it('reorders the pages', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-page-reorder')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Order', 3))])
    await waitFor(() => expect(screen.getByText(/3 pages/)).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'Move page 3 to the start' }))
    const out = await runAndDownload(/save new order/i, /download result pdf/i)

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(3)
    const { extractDocumentText } = await import('./lib/text-extract')
    const text = extractDocumentText(doc).text
    expect(text.indexOf('page 3')).toBeLessThan(text.indexOf('page 1'))
  })
})

describe('pdf page extractor', () => {
  it('keeps only the selected pages', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-page-extractor')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Extract', 3))])
    await waitFor(() => expect(screen.getByText(/3 pages/)).toBeTruthy())

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select page 2' }))
    const out = await runAndDownload(/extract pages/i, /download result pdf/i)

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(1)
    const { extractDocumentText } = await import('./lib/text-extract')
    expect(extractDocumentText(doc).text).toContain('page 2')
  })
})

describe('pdf comparison', () => {
  it('reports the differences between two documents', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-comparison')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    const inputs = container.querySelectorAll('input[type="file"]')
    expect(inputs.length).toBe(2)

    const first = inputs[0] as HTMLInputElement
    const second = inputs[1] as HTMLInputElement
    Object.defineProperty(first, 'files', {
      value: [pdfFile(await makePdf('One', 2), 'one.pdf')],
      configurable: true,
    })
    fireEvent.change(first)
    await waitFor(() => expect(screen.getByText(/one\.pdf/)).toBeTruthy())

    Object.defineProperty(second, 'files', {
      value: [pdfFile(await makePdf('Two', 3), 'two.pdf')],
      configurable: true,
    })
    fireEvent.change(second)
    await waitFor(() => expect(screen.getByText(/two\.pdf/)).toBeTruthy())

    fireEvent.click(findButton(/compare/i))
    await waitFor(() => expect(screen.getByText(/Identical pages/i)).toBeTruthy(), { timeout: 8000 })
    expect(screen.getAllByText('changed').length).toBeGreaterThan(0)
  })
})

describe('pdf to word', () => {
  it('produces a real docx', async () => {
    const tool = pdfTools.find((t) => t.id === 'pdf-to-word')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Convert me', 2))])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const out = await runAndDownload(/convert to word/i, /download \.docx/i)
    expect(out.filename).toMatch(/\.docx$/)

    const JSZip = (await import('jszip')).default
    const zip = await JSZip.loadAsync(await blobToBytes(out.blob))
    expect(zip.file('word/document.xml')).toBeTruthy()
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('Convert me')
  })
})

describe('word to pdf', () => {
  it('turns a docx back into a PDF', async () => {
    const JSZip = (await import('jszip')).default
    const zip = new JSZip()
    zip.file(
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    )
    zip.folder('_rels')!.file(
      '.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    )
    zip.folder('word')!.file(
      'document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Docx paragraph one</w:t></w:r></w:p><w:p><w:r><w:t>Docx paragraph two</w:t></w:r></w:p></w:body></w:document>',
    )
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const file = new File([bytes as BlobPart], 'input.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })

    const tool = pdfTools.find((t) => t.id === 'word-to-pdf')!
    const mod = await tool.load()
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [file])
    await waitFor(() => expect(screen.getByText(/input\.docx/)).toBeTruthy())

    const out = await runAndDownload(/convert to pdf/i, /download pdf/i)
    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1)
    const { extractDocumentText } = await import('./lib/text-extract')
    const text = extractDocumentText(doc).text
    expect(text).toContain('Docx paragraph one')
    expect(text).toContain('Docx paragraph two')
  })
})

describe('pdf compressor', () => {
  it('rewrites the file and keeps the pages and the text', async () => {
    const { tool, mod } = await loadTool('pdf-compressor')
    const { container } = render(<mod.default tool={tool} />)

    const source = await makePdf('Compress me', 2)
    await dropFiles(container, [file(source, 'sample.pdf', 'application/pdf')])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const out = await runAndDownload(/compress pdf/i, /download compressed pdf/i)
    expect(out.filename).toBe('sample-compressed.pdf')

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(2)
    const { extractDocumentText } = await import('./lib/text-extract')
    expect(extractDocumentText(doc).text).toContain('Compress me page 1')
  })

  it('reports the size difference between the old and the new file', async () => {
    const { tool, mod } = await loadTool('pdf-compressor')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Size', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/compress pdf/i))
    await waitFor(() => expect(screen.getByText(/Images found:/)).toBeTruthy(), { timeout: 8000 })
    expect(screen.getByText(/New size/)).toBeTruthy()
  })

  it('says plainly when a page holds no extractable image', async () => {
    const { tool, mod } = await loadTool('pdf-compressor')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('No pictures', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/compress pdf/i))
    await waitFor(
      () => expect(screen.getByText(/Pages with no extractable images: 1/)).toBeTruthy(),
      { timeout: 8000 },
    )
  })
})

describe('pdf grayscale', () => {
  it('reports the pages that hold no picture', async () => {
    const { tool, mod } = await loadTool('pdf-grayscale')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Vector only', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/convert to grayscale/i))
    await waitFor(
      () => expect(screen.getByText(/Pages with no embedded image: 1/)).toBeTruthy(),
      { timeout: 8000 },
    )
    expect(screen.getByText(/Images found: 0/)).toBeTruthy()
  })

  it('still produces a readable PDF', async () => {
    const { tool, mod } = await loadTool('pdf-grayscale')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Gray', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    const out = await runAndDownload(/convert to grayscale/i, /download grayscale pdf/i)
    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(1)
  })
})

describe('images to pdf', () => {
  it('builds one page per image', async () => {
    const { tool, mod } = await loadTool('images-to-pdf')
    const { container } = render(<mod.default tool={tool} />)

    const png = makePng([RED, GREEN, BLUE, WHITE])
    await dropFiles(container, [file(png, 'picture.png', 'image/png')])
    await waitFor(() => expect(screen.getByText(/picture\.png/)).toBeTruthy())

    const out = await runAndDownload(/create pdf/i, /download pdf/i)
    expect(out.filename).toBe('images.pdf')

    const doc = await PDFDocument.load(await blobToBytes(out.blob))
    expect(doc.getPageCount()).toBe(1)
    const page = doc.getPage(0)
    expect(Math.round(page.getWidth())).toBe(595) // A4
    expect(Math.round(page.getHeight())).toBe(842)
  })

  it('rejects a file that is not an image', async () => {
    const { tool, mod } = await loadTool('images-to-pdf')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [file(new Uint8Array([1, 2, 3, 4]), 'notes.txt', 'text/plain')])
    await waitFor(() => expect(screen.getByText(/not a PNG or JPEG image/)).toBeTruthy(), {
      timeout: 8000,
    })
  })
})

describe('pdf text extractor', () => {
  it('shows the text of the document', async () => {
    const { tool, mod } = await loadTool('pdf-text-extractor')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Readable words', 2), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getByText(/Readable words page 1/)).toBeTruthy(), {
      timeout: 8000,
    })
    expect(screen.getByText(/Readable words page 2/)).toBeTruthy()
  })
})

describe('pdf to images', () => {
  it('says so when nothing can be exported', async () => {
    const { tool, mod } = await loadTool('pdf-to-images')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Vector only', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/extract images/i))
    await waitFor(
      () =>
        expect(screen.getByText(/No embedded image could be exported from this PDF/)).toBeTruthy(),
      { timeout: 8000 },
    )
    expect(screen.getByText(/page 1: 300 × 400 pt/)).toBeTruthy()
  })
})

describe('pdf signer', () => {
  it('refuses to sign without a signature', async () => {
    const { tool, mod } = await loadTool('pdf-signer')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [
      file(await makePdf('Sign me', 1), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/sign pdf/i))
    await waitFor(() => expect(screen.getByText(/Draw or type a signature first/)).toBeTruthy(), {
      timeout: 8000,
    })
  })

  it('states that it places a picture and not a certificate', async () => {
    const { tool, mod } = await loadTool('pdf-signer')
    render(<mod.default tool={tool} />)
    expect(screen.getByText(/not a cryptographic digital signature/)).toBeTruthy()
  })
})

describe('pdf to images with a picture', () => {
  it('lists the images it found', async () => {
    const { tool, mod } = await loadTool('pdf-to-images')
    const { container } = render(<mod.default tool={tool} />)

    const png = makePng([RED, GREEN])
    await dropFiles(container, [
      file(await makePdfWithImage(png), 'sample.pdf', 'application/pdf'),
    ])
    await waitFor(() => expect(screen.getAllByText(/sample\.pdf/).length).toBeGreaterThan(0))

    fireEvent.click(findButton(/extract images/i))
    await waitFor(() => expect(screen.getByText('Images found')).toBeTruthy(), {
      timeout: 15000,
    })
    // The browser has no canvas in this environment, so the tool must say that
    // the image could not be encoded rather than pretending it succeeded.
    expect(screen.getByText(/this browser could not encode the image/)).toBeTruthy()
    expect(screen.getByText('Images exported')).toBeTruthy()
  }, 20000)
})
