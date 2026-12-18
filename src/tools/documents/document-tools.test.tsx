import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import JSZip from 'jszip'
import { documentTools } from './index'
import {
  blocksToXhtml,
  buildEpub,
  countWords,
  inspectMimetypeEntry,
  parseManuscript,
  readBlobBytes,
  readEpub,
  splitChapters,
  xhtmlToMarkdown,
} from './epub-lib'
import {
  analyseResume,
  bulletLines,
  resumeToHtml,
  resumeToMarkdown,
  resumeToPlainText,
  splitList,
  type ResumeData,
} from './resume-lib'

/* ------------------------------------------------------------------ */
/* EPUB writing                                                        */
/* ------------------------------------------------------------------ */

describe('manuscript parsing', () => {
  it('reads headings, lists, quotes and code out of the text', () => {
    const blocks = parseManuscript(
      ['# Title', '', 'A paragraph.', '', '- One', '- Two', '', '> A quote', '', '```', 'code', '```'].join('\n'),
    )
    const kinds = blocks.map((block) => block.kind)
    expect(kinds).toContain('heading')
    expect(kinds).toContain('paragraph')
    expect(kinds).toContain('bullet')
    expect(kinds).toContain('quote')
    expect(kinds).toContain('code')
  })

  it('keeps the heading level', () => {
    const blocks = parseManuscript('### Third level')
    expect(blocks[0]).toMatchObject({ kind: 'heading', level: 3 })
  })

  it('turns the blocks into xhtml', () => {
    const html = blocksToXhtml([
      { kind: 'heading', text: 'Hello', level: 2 },
      { kind: 'paragraph', text: 'World' },
      { kind: 'bullet', text: 'One' },
      { kind: 'bullet', text: 'Two' },
      { kind: 'number', text: 'First' },
    ])
    expect(html).toContain('<h2>Hello</h2>')
    expect(html).toContain('<p>World</p>')
    expect(html).toContain('<ul>')
    expect(html).toContain('<li>One</li>')
    expect(html).toContain('<ol>')
  })

  it('escapes the characters that would break the xml', () => {
    const html = blocksToXhtml([{ kind: 'paragraph', text: 'a < b & c > d' }])
    expect(html).toContain('&lt;')
    expect(html).toContain('&amp;')
    expect(html).not.toContain('a < b')
  })

  it('formats bold and italic inline', () => {
    const html = blocksToXhtml([{ kind: 'paragraph', text: '**bold** and *italic*' }])
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<em>italic</em>')
  })
})

describe('chapter splitting', () => {
  it('starts a new chapter at every level two heading', () => {
    const chapters = splitChapters('## One\ntext\n## Two\nmore text')
    expect(chapters).toHaveLength(2)
    expect(chapters[0].title).toBe('One')
    expect(chapters[1].title).toBe('Two')
    expect(chapters[1].body).toContain('more text')
  })

  it('does not split on a deeper heading', () => {
    const chapters = splitChapters('## One\n### Sub\ntext')
    expect(chapters).toHaveLength(1)
    expect(chapters[0].body).toContain('### Sub')
  })

  it('treats a manuscript with no markers as one chapter', () => {
    const chapters = splitChapters('Just some words', 'Chapter 1')
    expect(chapters).toHaveLength(1)
    expect(chapters[0].title).toBe('Chapter 1')
  })
})

describe('building an epub', () => {
  it('puts an uncompressed mimetype entry first', async () => {
    const result = await buildEpub({
      title: 'A Book',
      author: 'An Author',
      manuscript: '## One\nHello',
    })
    const bytes = await readBlobBytes(result.blob)
    expect(inspectMimetypeEntry(bytes)).toBe(true)
    expect(result.mimetypeIsFirstAndStored).toBe(true)
  })

  it('writes the parts an epub needs', async () => {
    const result = await buildEpub({
      title: 'A Book',
      author: 'An Author',
      manuscript: '## One\nHello\n## Two\nGoodbye',
    })
    const zip = await JSZip.loadAsync(result.blob)
    expect(zip.file('mimetype')).not.toBeNull()
    expect(zip.file('META-INF/container.xml')).not.toBeNull()
    expect(zip.file('OEBPS/content.opf')).not.toBeNull()
    expect(zip.file('OEBPS/nav.xhtml')).not.toBeNull()
    expect(zip.file('OEBPS/toc.ncx')).not.toBeNull()
    expect(zip.file('OEBPS/chapter-1.xhtml')).not.toBeNull()
    expect(zip.file('OEBPS/chapter-2.xhtml')).not.toBeNull()
    expect(result.chapters).toEqual(['One', 'Two'])
  })

  it('lists both chapters in the navigation document', async () => {
    const result = await buildEpub({
      title: 'A Book',
      author: 'An Author',
      manuscript: '## One\nHello\n## Two\nGoodbye',
    })
    const zip = await JSZip.loadAsync(result.blob)
    const nav = await zip.file('OEBPS/nav.xhtml')!.async('string')
    expect(nav).toContain('chapter-1.xhtml')
    expect(nav).toContain('chapter-2.xhtml')
  })

  it('writes the title and the author into the package document', async () => {
    const result = await buildEpub({
      title: 'The Title',
      author: 'The Author',
      manuscript: '## One\nHello',
    })
    const zip = await JSZip.loadAsync(result.blob)
    const opf = await zip.file('OEBPS/content.opf')!.async('string')
    expect(opf).toContain('<dc:title>The Title</dc:title>')
    expect(opf).toContain('<dc:creator>The Author</dc:creator>')
    expect(opf).toContain('dcterms:modified')
  })
})

/* ------------------------------------------------------------------ */
/* EPUB reading                                                        */
/* ------------------------------------------------------------------ */

describe('reading an epub', () => {
  it('reads back the book it just built', async () => {
    const built = await buildEpub({
      title: 'Round Trip',
      author: 'The Author',
      manuscript: '## First\nThe first chapter.\n## Second\nThe second chapter.',
    })
    const bytes = await readBlobBytes(built.blob)
    const file = new File([bytes as BlobPart], 'book.epub', { type: 'application/epub+zip' })

    const book = await readEpub(file)
    expect(book.title).toBe('Round Trip')
    expect(book.author).toBe('The Author')
    expect(book.chapters).toHaveLength(2)
    expect(book.chapters[0].text).toContain('The first chapter')
    expect(book.chapters[1].text).toContain('The second chapter')
    expect(book.wordCount).toBeGreaterThan(0)
  })

  it('reads the table of contents out of the navigation document', async () => {
    const built = await buildEpub({
      title: 'Round Trip',
      author: 'The Author',
      manuscript: '## First\nOne.\n## Second\nTwo.',
    })
    const bytes = await readBlobBytes(built.blob)
    const file = new File([bytes as BlobPart], 'book.epub', { type: 'application/epub+zip' })

    const book = await readEpub(file)
    expect(book.toc.map((entry) => entry.title)).toEqual(['First', 'Second'])
  })

  it('complains when the file is not an epub', async () => {
    const file = new File(['not a zip'], 'book.epub', { type: 'application/epub+zip' })
    await expect(readEpub(file)).rejects.toThrow(/could not be opened/i)
  })

  it('turns xhtml into markdown', () => {
    const markdown = xhtmlToMarkdown(
      '<html><body><h1>Title</h1><p>Some <strong>bold</strong> text.</p><ul><li>One</li><li>Two</li></ul></body></html>',
    )
    expect(markdown).toContain('# Title')
    expect(markdown).toContain('**bold**')
    expect(markdown).toContain('- One')
  })

  it('counts words', () => {
    expect(countWords('one two three')).toBe(3)
    expect(countWords('  ')).toBe(0)
  })
})

/* ------------------------------------------------------------------ */
/* The resume                                                          */
/* ------------------------------------------------------------------ */

const SAMPLE_RESUME: ResumeData = {
  contact: {
    name: 'Alex Morgan',
    headline: 'Product Designer',
    email: 'alex@example.com',
    phone: '0123 456 789',
    location: 'Bristol',
    website: '',
    linkedin: '',
  },
  summary: 'Designer who builds clear interfaces.',
  experience: [
    {
      id: 'e1',
      role: 'Product Designer',
      company: 'Northwind',
      location: 'Remote',
      start: '2022',
      end: 'Present',
      bullets: 'Led the checkout redesign, lifting conversion by 12%.\nBuilt the design system used by four teams.',
    },
  ],
  education: [
    {
      id: 'ed1',
      qualification: 'BSc Design',
      school: 'University of Bristol',
      year: '2019',
      detail: 'First class',
    },
  ],
  skills: 'Figma, TypeScript, React',
  languages: 'English',
}

describe('the resume', () => {
  it('writes the sections as markdown', () => {
    const markdown = resumeToMarkdown(SAMPLE_RESUME)
    expect(markdown).toContain('# Alex Morgan')
    expect(markdown).toContain('## Summary')
    expect(markdown).toContain('## Experience')
    expect(markdown).toContain('## Education')
    expect(markdown).toContain('## Skills')
    expect(markdown).toContain('- Led the checkout redesign')
  })

  it('writes a plain text version without the markdown marks', () => {
    const plain = resumeToPlainText(SAMPLE_RESUME)
    expect(plain).not.toContain('#')
    expect(plain).not.toContain('**')
    expect(plain).toContain('Alex Morgan')
    expect(plain).toContain('• Led the checkout redesign')
  })

  it('writes an html document with no tables', () => {
    const html = resumeToHtml(SAMPLE_RESUME)
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain('<h1>Alex Morgan</h1>')
    expect(html).not.toContain('<table')
  })

  it('escapes the html', () => {
    const html = resumeToHtml({
      ...SAMPLE_RESUME,
      summary: 'A & B <script>',
    })
    expect(html).toContain('&amp;')
    expect(html).not.toContain('<script>')
  })

  it('splits a skills list', () => {
    expect(splitList('One, Two\nThree')).toEqual(['One', 'Two', 'Three'])
  })

  it('reads the bullets of an entry', () => {
    const bullets = bulletLines({ ...SAMPLE_RESUME.experience[0], bullets: '- One\n• Two\nThree' })
    expect(bullets).toEqual(['One', 'Two', 'Three'])
  })
})

describe('the resume report', () => {
  it('counts the words and the bullets', () => {
    const report = analyseResume(SAMPLE_RESUME)
    expect(report.wordCount).toBeGreaterThan(20)
    expect(report.bulletCount).toBe(2)
    expect(report.missingSections).toEqual([])
  })

  it('names the sections that are missing', () => {
    const report = analyseResume({
      ...SAMPLE_RESUME,
      summary: '',
      skills: '',
    })
    expect(report.missingSections).toContain('summary')
    expect(report.missingSections).toContain('skills')
  })

  it('finds the words from a job description that the resume does not use', () => {
    const report = analyseResume(
      SAMPLE_RESUME,
      'We are looking for a designer who knows Figma, typography and accessibility.',
    )
    expect(report.matchedKeywords).toContain('figma')
    expect(report.missingKeywords).toContain('typography')
    expect(report.missingKeywords).toContain('accessibility')
  })

  it('leaves out the words that mean nothing', () => {
    const report = analyseResume(SAMPLE_RESUME, 'the and for with that')
    expect(report.matchedKeywords).toEqual([])
    expect(report.missingKeywords).toEqual([])
  })

  it('counts the bullets that start with a verb', () => {
    const report = analyseResume(SAMPLE_RESUME)
    expect(report.bulletsWithVerb).toBe(2)
    expect(report.bulletsWithoutVerb).toEqual([])
  })
})

/* ------------------------------------------------------------------ */
/* The registry                                                        */
/* ------------------------------------------------------------------ */

describe('the new document tools', () => {
  const expected = ['epub-maker', 'epub-extractor', 'resume-builder']

  it('registers every new tool', () => {
    for (const id of expected) {
      expect(documentTools.some((tool) => tool.id === id)).toBe(true)
    }
  })

  it('keeps every id and slug unique', () => {
    const ids = new Set(documentTools.map((tool) => tool.id))
    const slugs = new Set(documentTools.map((tool) => tool.slug))
    expect(ids.size).toBe(documentTools.length)
    expect(slugs.size).toBe(documentTools.length)
  })

  it('loads and renders each new tool', async () => {
    for (const id of expected) {
      const tool = documentTools.find((entry) => entry.id === id)!
      const module = await tool.load()
      const { container } = render(<module.default tool={tool} />)
      expect(container.textContent).not.toHaveLength(0)
    }
  })

  it('gives every new tool a description and keywords', () => {
    for (const id of expected) {
      const tool = documentTools.find((entry) => entry.id === id)!
      expect(tool.description.length).toBeGreaterThan(20)
      expect(tool.keywords.length).toBeGreaterThan(2)
      expect(tool.aliases.length).toBeGreaterThan(2)
    }
  })
})
