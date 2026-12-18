import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, withExtension } from '@/utils/download'
import {
  DOCX_MIME,
  blocksToMarkdown,
  buildDocx,
  markdownToBlocks,
  readDocx,
  type ReadBlock,
} from './doc-utils'
import { ResetButton, TextError, TextFileDrop, useTextFile } from './shared'

/** Describe a paragraph style in a human readable way. */
function describeStyle(style: string): string {
  const heading = style.match(/^Heading([1-6])$/)
  if (heading) return `Heading ${heading[1]}`
  if (style === 'Title') return 'Title'
  if (style === 'Subtitle') return 'Subtitle'
  if (style === 'Quote' || style === 'IntenseQuote') return 'Quote'
  if (style === 'ListParagraph' || style.startsWith('List')) return 'List item'
  if (style === 'Code' || style === 'HTMLPreformatted') return 'Code'
  return style || 'Normal'
}

/**
 * DOCX Text Extractor — reads a Word file and shows its text and structure.
 */
function DocxTextExtractorTool(_props: ToolComponentProps) {
  const { fileName, setText, error, loading, noteFile, reset } = useTextFile()
  const [blocks, setBlocks] = useState<ReadBlock[]>([])
  const [extractError, setExtractError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openDocx(file: File) {
    setBusy(true)
    setExtractError(null)
    noteFile(file)
    try {
      const parsed = await readDocx(file)
      setBlocks(parsed)
      setText(
        parsed
          .map((block) =>
            block.kind === 'table'
              ? block.rows.map((row) => row.join(' | ')).join('\n')
              : block.text,
          )
          .join('\n\n'),
      )
    } catch (caught) {
      setBlocks([])
      setExtractError(caught instanceof Error ? caught.message : 'Could not read that Word file.')
    } finally {
      setBusy(false)
    }
  }

  const plainText = useMemo(
    () =>
      blocks
        .map((block) =>
          block.kind === 'table'
            ? block.rows.map((row) => row.join('\t')).join('\n')
            : block.text,
        )
        .join('\n\n'),
    [blocks],
  )

  const markdown = useMemo(() => blocksToMarkdown(blocks), [blocks])

  const headings = useMemo(
    () => blocks.filter((block) => block.kind === 'paragraph' && /Heading|Title/i.test(block.style)),
    [blocks],
  )

  return (
    <ToolShell
      inputTitle="Word document"
      outputTitle="Extracted text"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void openDocx(file)}
            loading={loading || busy}
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            label="Drop a .docx file here"
            hint="or click to browse — Word documents only"
          />
          <ResetButton
            onClick={() => {
              reset()
              setBlocks([])
              setExtractError(null)
            }}
          />
          {fileName && <p className="hint">{fileName}</p>}
          <TextError error={error} />
        </>
      }
      output={
        extractError ? (
          <ErrorState title="Could not read that Word file" message={extractError} />
        ) : blocks.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-blue">{blocks.length} block(s)</span>
              <span className="chip chip-mint">{headings.length} heading(s)</span>
              <CopyButton value={plainText} label="Copy text" size="sm" />
              <DownloadButton
                value={plainText}
                filename="document.txt"
                mime="text/plain;charset=utf-8"
                label="Download .txt"
                size="sm"
              />
              <DownloadButton
                value={markdown}
                filename="document.md"
                mime="text/markdown;charset=utf-8"
                label="Download .md"
                size="sm"
              />
            </div>

            <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
              <table className="w-full border-collapse text-left font-mono text-[12px]">
                <thead className="sticky top-0 bg-accent-blue">
                  <tr>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      #
                    </th>
                    <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Style
                    </th>
                    <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                      Text
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {blocks.map((block, index) => (
                    <tr key={index} className={index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right text-ink-400">
                        {index + 1}
                      </td>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 whitespace-nowrap">
                        {block.kind === 'table' ? 'Table' : describeStyle(block.style)}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1">
                        {block.kind === 'table'
                          ? block.rows.map((row) => row.join(' | ')).join(' ⏎ ')
                          : block.text}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <EmptyState
            title="No document opened"
            description="Drop a .docx file on the left to read its paragraphs, headings and tables."
          />
        )
      }
    />
  )
}

/**
 * Markdown to DOCX — turns Markdown into a real Word document.
 */
function MarkdownToDocxTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [title, setTitle] = useState('Document')
  const [busy, setBusy] = useState(false)
  const [buildError, setBuildError] = useState<string | null>(null)

  const blocks = useMemo(() => markdownToBlocks(text), [text])

  async function download() {
    setBusy(true)
    setBuildError(null)
    try {
      const blob = await buildDocx(blocks, { title })
      const base = fileName ? withExtension(fileName, 'docx') : 'document.docx'
      downloadBlob(blob, base)
    } catch (caught) {
      setBuildError(caught instanceof Error ? caught.message : 'Could not build the Word document.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      inputTitle="Markdown"
      outputTitle="Word document"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".md,.markdown,.txt,text/plain"
            label="Drop a Markdown file here"
            hint="or click to browse — .md"
          />
          <ToolTextArea
            id="md-to-docx-input"
            label="Markdown source"
            value={text}
            onChange={setText}
            rows={14}
            placeholder={'# Report\n\nSome **bold** text.\n\n- First item'}
            hint="Headings, lists, quotes, code fences and inline emphasis are converted."
          />
          <div className="min-w-[200px]">
            <label className="label" htmlFor="md-to-docx-title">
              Document title
            </label>
            <input
              id="md-to-docx-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          <TextError error={error} />
        </>
      }
      output={
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-blue">{blocks.length} block(s)</span>
            <Button variant="primary" onClick={() => void download()} disabled={busy || blocks.length === 0}>
              {busy ? 'Building…' : 'Download .docx'}
            </Button>
          </div>
          {buildError && <ErrorState title="Could not build the document" message={buildError} />}
          <p className="hint">
            The download is a standard Word document — it opens in Word, LibreOffice, Google Docs and
            Pages.
          </p>

          <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
            <table className="w-full border-collapse text-left font-mono text-[12px]">
              <thead className="sticky top-0 bg-accent-blue">
                <tr>
                  <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                    Kind
                  </th>
                  <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                    Content
                  </th>
                </tr>
              </thead>
              <tbody>
                {blocks.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-2 py-4 text-center text-ink-400">
                      Nothing to convert yet.
                    </td>
                  </tr>
                ) : (
                  blocks.map((block, index) => (
                    <tr key={index} className={index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                      <td className="border-b border-r-2 border-ink-200 px-2 py-1 whitespace-nowrap">
                        {block.kind === 'heading'
                          ? `Heading ${block.level ?? 1}`
                          : block.kind === 'code'
                            ? 'Code'
                            : block.kind === 'quote'
                              ? 'Quote'
                              : block.kind === 'bullet'
                                ? 'Bullet'
                                : block.kind === 'number'
                                  ? 'Numbered'
                                  : 'Paragraph'}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1">
                        {block.kind === 'code' ? (
                          <pre className="whitespace-pre-wrap">{block.text}</pre>
                        ) : (
                          block.text
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      }
    />
  )
}

/**
 * DOCX to Markdown — converts a Word document into Markdown source.
 */
function DocxToMarkdownTool(_props: ToolComponentProps) {
  const { fileName, error, loading, noteFile, reset } = useTextFile()
  const [blocks, setBlocks] = useState<ReadBlock[]>([])
  const [extractError, setExtractError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openDocx(file: File) {
    setBusy(true)
    setExtractError(null)
    noteFile(file)
    try {
      const parsed = await readDocx(file)
      setBlocks(parsed)
    } catch (caught) {
      setBlocks([])
      setExtractError(caught instanceof Error ? caught.message : 'Could not read that Word file.')
    } finally {
      setBusy(false)
    }
  }

  const markdown = useMemo(() => blocksToMarkdown(blocks), [blocks])

  return (
    <ToolShell
      inputTitle="Word document"
      outputTitle="Markdown"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void openDocx(file)}
            loading={loading || busy}
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            label="Drop a .docx file here"
            hint="or click to browse — Word documents only"
          />
          <ResetButton
            onClick={() => {
              reset()
              setBlocks([])
              setExtractError(null)
            }}
          />
          {fileName && <p className="hint">{fileName}</p>}
          <TextError error={error} />
        </>
      }
      output={
        extractError ? (
          <ErrorState title="Could not read that Word file" message={extractError} />
        ) : markdown ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={markdown} label="Copy Markdown" size="sm" />
              <DownloadButton
                value={markdown}
                filename="document.md"
                mime="text/markdown;charset=utf-8"
                label="Download .md"
                size="sm"
              />
              <DownloadButton
                value={markdown}
                filename="document.txt"
                mime="text/plain;charset=utf-8"
                label="Download .txt"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {markdown}
            </pre>
          </>
        ) : (
          <EmptyState
            title="No document opened"
            description="Drop a .docx file on the left to convert it into Markdown."
          />
        )
      }
    />
  )
}

/**
 * The three DOCX catalogue entries share this file.
 */
export default function DocxTool({ tool }: ToolComponentProps) {
  if (tool.id === 'markdown-to-docx') return <MarkdownToDocxTool tool={tool} />
  if (tool.id === 'docx-to-markdown') return <DocxToMarkdownTool tool={tool} />
  return <DocxTextExtractorTool tool={tool} />
}

/** Re-exported so other document tools can reuse the MIME type. */
export { DOCX_MIME }
