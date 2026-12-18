import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { pdfTools } from './index'
import { describePageSize, planResize, PAGE_SIZE_PRESETS } from './lib/page-sizes'
import { describeFields } from './lib/form-fields'
import { findMatches } from './lib/redact'
import { extractTextRuns } from './lib/text-extract'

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
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** A one page PDF with some text on it. */
async function makePdf(text = 'Hello', pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([300, 400])
    page.drawText(text, { x: 40, y: 340, size: 12, font })
  }
  return doc.save()
}

/** A PDF that already has a text field on it. */
async function makeFormPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([300, 400])
  const form = doc.getForm()
  const field = form.createTextField('full_name')
  field.addToPage(page, { x: 40, y: 300, width: 200, height: 20, font })
  const tick = form.createCheckBox('agreed')
  tick.addToPage(page, { x: 40, y: 260, width: 14, height: 14 })
  return doc.save()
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

async function loadTool(id: string) {
  const tool = pdfTools.find((t) => t.id === id)!
  const mod = await tool.load()
  return { tool, mod }
}

/* ------------------------------------------------------------------ */
/* Page sizes                                                          */
/* ------------------------------------------------------------------ */

describe('page size maths', () => {
  it('scales to fit and centres the content', () => {
    const a4 = PAGE_SIZE_PRESETS.find((size) => size.id === 'a4')!
    const plan = planResize(300, 300, a4, 'fit')
    expect(plan.width).toBe(a4.width)
    expect(plan.height).toBe(a4.height)
    expect(plan.scaleX).toBeCloseTo(plan.scaleY, 6)
    // The scaled content is smaller than the page on both axes.
    expect(300 * plan.scaleX).toBeLessThanOrEqual(a4.width)
    expect(300 * plan.scaleY).toBeLessThanOrEqual(a4.height)
    // And it is centred.
    expect(plan.offsetX).toBeCloseTo((a4.width - 300 * plan.scaleX) / 2, 6)
    expect(plan.offsetY).toBeCloseTo((a4.height - 300 * plan.scaleY) / 2, 6)
  })

  it('leaves the content alone when cropping', () => {
    const a4 = PAGE_SIZE_PRESETS.find((size) => size.id === 'a4')!
    const plan = planResize(300, 300, a4, 'crop')
    expect(plan.scaleX).toBe(1)
    expect(plan.scaleY).toBe(1)
    expect(plan.offsetX).toBe(0)
    expect(plan.offsetY).toBe(0)
  })

  it('scales each axis on its own when stretching', () => {
    const a4 = PAGE_SIZE_PRESETS.find((size) => size.id === 'a4')!
    const plan = planResize(300, 300, a4, 'stretch')
    expect(plan.scaleX).toBeCloseTo(a4.width / 300, 6)
    expect(plan.scaleY).toBeCloseTo(a4.height / 300, 6)
  })

  it('names a known size and falls back to points', () => {
    expect(describePageSize(595.28, 841.89)).toBe('A4')
    expect(describePageSize(841.89, 595.28)).toBe('A4')
    expect(describePageSize(100, 200)).toBe('100 × 200 pt')
  })
})

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

describe('form field reader', () => {
  it('lists the fields of a document', async () => {
    const doc = await PDFDocument.load(await makeFormPdf())
    const fields = describeFields(doc)
    expect(fields.map((field) => field.name)).toEqual(['full_name', 'agreed'])
    expect(fields[0].type).toBe('Text')
    expect(fields[1].type).toBe('CheckBox')
    expect(fields[0].page).toBe(1)
  })
})

/* ------------------------------------------------------------------ */
/* Text positions                                                      */
/* ------------------------------------------------------------------ */

describe('redaction finder', () => {
  it('finds a word and gives the box it sits in', async () => {
    const doc = await PDFDocument.load(await makePdf('John Smith'))
    const matches = findMatches(extractTextRuns(doc), 'john')
    expect(matches.length).toBe(1)
    expect(matches[0].label).toBe('John')
    expect(matches[0].page).toBe(1)
    expect(matches[0].x).toBeGreaterThan(30)
    expect(matches[0].width).toBeGreaterThan(0)
  })

  it('finds nothing when the word is not there', async () => {
    const doc = await PDFDocument.load(await makePdf('John Smith'))
    expect(findMatches(extractTextRuns(doc), 'Zebra')).toHaveLength(0)
  })

  it('ignores an empty search', async () => {
    const doc = await PDFDocument.load(await makePdf('John Smith'))
    expect(findMatches(extractTextRuns(doc), '   ')).toHaveLength(0)
  })
})

/* ------------------------------------------------------------------ */
/* The tools themselves                                                */
/* ------------------------------------------------------------------ */

describe('pdf form filler', () => {
  it('writes the value into the field and downloads a copy', async () => {
    const { tool, mod } = await loadTool('pdf-form-filler')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makeFormPdf())])
    await waitFor(() => expect(screen.getByText('full_name')).toBeTruthy())
    expect(screen.getByText('agreed')).toBeTruthy()

    const input = screen.getByLabelText('Value for full_name') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Ada Lovelace' } })

    fireEvent.click(findButton(/fill and download/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download filled pdf/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download filled pdf/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const doc = await PDFDocument.load(await blobToBytes(downloads[0].blob))
    expect(doc.getForm().getTextField('full_name').getText()).toBe('Ada Lovelace')
  })
})

describe('pdf form builder', () => {
  it('builds a PDF that really has a form field in it', async () => {
    const { tool, mod } = await loadTool('pdf-form-builder')
    render(<mod.default tool={tool} />)

    const label = screen.getAllByLabelText('Label')[0] as HTMLInputElement
    fireEvent.change(label, { target: { value: 'Full name' } })

    fireEvent.click(findButton(/build pdf/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download the form/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download the form/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const doc = await PDFDocument.load(await blobToBytes(downloads[0].blob))
    expect(doc.getForm().getFields().length).toBeGreaterThan(0)
  })
})

describe('pdf form flattener', () => {
  it('flattens the form and leaves no fields behind', async () => {
    const { tool, mod } = await loadTool('pdf-form-flattener')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makeFormPdf())])
    await waitFor(() => expect(screen.getByText('full_name')).toBeTruthy())

    fireEvent.click(findButton(/flatten the form/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download flat pdf/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download flat pdf/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const doc = await PDFDocument.load(await blobToBytes(downloads[0].blob))
    expect(doc.getForm().getFields()).toHaveLength(0)
  })
})

describe('pdf blackout', () => {
  it('covers the text it was asked to cover', async () => {
    const { tool, mod } = await loadTool('pdf-blackout')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('John Smith'))])
    await waitFor(() => expect(screen.getByText('sample.pdf')).toBeTruthy())

    const search = screen.getByLabelText('Text to cover') as HTMLTextAreaElement
    fireEvent.change(search, { target: { value: 'John' } })

    await waitFor(() => expect(screen.getByText(/^Page 1/)).toBeTruthy())

    fireEvent.click(findButton(/apply and download/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download redacted pdf/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download redacted pdf/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const doc = await PDFDocument.load(await blobToBytes(downloads[0].blob))
    expect(doc.getPageCount()).toBe(1)
  })
})

describe('pdf page size converter', () => {
  it('changes the size of every page', async () => {
    const { tool, mod } = await loadTool('pdf-page-size-converter')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf('Hello', 2))])
    await waitFor(() => expect(screen.getByText('sample.pdf')).toBeTruthy())

    fireEvent.click(findButton(/resize and download/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download resized pdf/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download resized pdf/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const doc = await PDFDocument.load(await blobToBytes(downloads[0].blob))
    expect(doc.getPageCount()).toBe(2)
    for (const page of doc.getPages()) {
      expect(describePageSize(page.getWidth(), page.getHeight())).toBe('A4')
    }
  })
})

describe('pdf attachment adder', () => {
  it('packs the file into the document', async () => {
    const { tool, mod } = await loadTool('pdf-attachment-adder')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(await makePdf())])
    await waitFor(() => expect(screen.getByText('sample.pdf')).toBeTruthy())

    const inputs = container.querySelectorAll('input[type="file"]')
    const attachInput = inputs[inputs.length - 1] as HTMLInputElement
    Object.defineProperty(attachInput, 'files', {
      value: [new File([new Uint8Array([1, 2, 3, 4])], 'notes.txt', { type: 'text/plain' })],
      configurable: true,
    })
    fireEvent.change(attachInput)

    await waitFor(() => expect(screen.getByText('notes.txt')).toBeTruthy())

    fireEvent.click(findButton(/attach and download/i))
    await waitFor(
      () =>
        expect(screen.getByRole('button', { name: /download pdf with attachments/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download pdf with attachments/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    const bytes = await blobToBytes(downloads[0].blob)
    // The attachment is written as an embedded file stream in the document.
    const raw = new TextDecoder('latin1').decode(bytes)
    expect(raw).toContain('/Type /EmbeddedFile')
    expect(raw).toContain('/Subtype /text#2Fplain')
  })
})

describe('pdf metadata scrubber', () => {
  it('takes the author and title out of the file', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([300, 400])
    doc.setTitle('Secret project')
    doc.setAuthor('Ada Lovelace')
    doc.setCreator('Some editor')
    const bytes = await doc.save()

    const { tool, mod } = await loadTool('pdf-metadata-scrubber')
    const { container } = render(<mod.default tool={tool} />)

    await dropFiles(container, [pdfFile(bytes, 'meta.pdf')])
    await waitFor(() => expect(screen.getByText('Secret project')).toBeTruthy())
    expect(screen.getByText('Ada Lovelace')).toBeTruthy()

    fireEvent.click(findButton(/strip metadata and download/i))
    await waitFor(
      () => expect(screen.getByRole('button', { name: /download clean pdf/i })).toBeTruthy(),
      { timeout: 8000 },
    )
    fireEvent.click(screen.getByRole('button', { name: /download clean pdf/i }))
    await waitFor(() => expect(downloads.length).toBe(1), { timeout: 8000 })

    // The document is read back without letting pdf-lib add its own
    // properties, so the check sees only what the tool left in the file.
    const out = await PDFDocument.load(await blobToBytes(downloads[0].blob), {
      updateMetadata: false,
    })
    expect(out.getTitle()).toBeUndefined()
    expect(out.getAuthor()).toBeUndefined()
    expect(out.getCreator()).toBeUndefined()
  })
})
