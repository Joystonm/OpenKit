import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import MarkdownEditorTool from './editor'
import type { ToolMeta } from '@/types/tool'

function meta(): ToolMeta {
  return {
    id: 'markdown-editor',
    name: 'Markdown Editor',
    slug: 'markdown-editor',
    description: 'Write Markdown with a live preview.',
    categoryId: 'text',
    icon: 'PenTool',
    keywords: [],
    tags: [],
    aliases: [],
    featured: true,
    popular: true,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: MarkdownEditorTool }),
  }
}

const params = new URLSearchParams()

function renderEditor() {
  return render(<MarkdownEditorTool tool={meta()} params={params} />)
}

/** The preview panel's rendered HTML. */
function previewHtml(): string {
  const preview = document.querySelector('.prose-preview')
  return preview?.innerHTML ?? ''
}

describe('Markdown Editor', () => {
  it('renders a Markdown source field and a live preview', () => {
    renderEditor()

    expect(screen.getByLabelText('Markdown source')).toBeInTheDocument()
    // The example document is loaded by default.
    expect(previewHtml()).toContain('<h1>Notes</h1>')
  })

  it('renders the preview as the Markdown changes', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source')
    fireEvent.change(textarea, { target: { value: '## A heading' } })

    expect(previewHtml()).toContain('<h2>A heading</h2>')
  })

  it('renders inline formatting', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source')
    fireEvent.change(textarea, { target: { value: 'Some **bold** text' } })

    expect(previewHtml()).toContain('<strong>bold</strong>')
  })

  it('renders links', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source')
    fireEvent.change(textarea, {
      target: { value: '[OpenKit](https://outgoing-mongoose-664.convex.site)' },
    })

    expect(previewHtml()).toContain('href="https://outgoing-mongoose-664.convex.site"')
  })

  it('escapes HTML in the Markdown instead of rendering it', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source')
    fireEvent.change(textarea, { target: { value: '<script>alert(1)</script>' } })

    expect(previewHtml()).not.toContain('<script>')
    expect(previewHtml()).toContain('&lt;script&gt;')
  })

  it('wraps the selection in bold markers from the toolbar', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'make this bold' } })

    textarea.setSelectionRange(5, 9)
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }))

    expect((textarea as HTMLTextAreaElement).value).toBe('make **this** bold')
  })

  it('inserts a heading prefix from the toolbar', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source') as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'Title' } })

    textarea.setSelectionRange(0, 5)
    fireEvent.click(screen.getByRole('button', { name: 'Heading 1' }))

    expect((textarea as HTMLTextAreaElement).value).toBe('# Title')
  })

  it('counts the words in the document', () => {
    renderEditor()

    const textarea = screen.getByLabelText('Markdown source')
    fireEvent.change(textarea, { target: { value: 'one two three four five' } })

    const words = screen.getByText('Words').parentElement
    expect(words?.textContent).toContain('5')
  })

  it('clears the document', () => {
    renderEditor()

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

    const textarea = screen.getByLabelText('Markdown source') as HTMLTextAreaElement
    expect(textarea.value).toBe('')
    expect(screen.getByText(/The preview appears here as you type/i)).toBeInTheDocument()
  })

  it('offers the Markdown and the HTML for download', () => {
    renderEditor()

    expect(screen.getByRole('button', { name: /Download \.md/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Download \.html/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy Markdown/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy HTML/i })).toBeInTheDocument()
  })
})
