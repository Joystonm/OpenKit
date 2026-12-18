import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { htmlToText, textToHtml } from './doc-utils'
import { OptionSelect, ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

/**
 * Text to HTML — wraps plain text in escaped, well-formed HTML.
 */
function TextToHtmlTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [mode, setMode] = useState<'paragraphs' | 'pre'>('paragraphs')
  const [fullDocument, setFullDocument] = useState(false)
  const [title, setTitle] = useState('Document')

  const html = useMemo(
    () =>
      textToHtml(text, {
        paragraphs: mode === 'paragraphs',
        fullDocument,
        title,
      }),
    [text, mode, fullDocument, title],
  )

  return (
    <ToolShell
      inputTitle="Plain text"
      outputTitle="HTML"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,text/plain"
            label="Drop a text file here"
            hint="or click to browse — .txt, .md"
          />
          <ToolTextArea
            id="text-to-html-input"
            label="Text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste plain text here…"
            hint="Everything is escaped, so no markup in the text can break the page."
          />
          <OptionSelect
            id="text-to-html-mode"
            label="Output style"
            value={mode}
            onChange={(value) => setMode(value as 'paragraphs' | 'pre')}
            options={[
              { value: 'paragraphs', label: 'Paragraphs' },
              { value: 'pre', label: 'Preformatted (preserve spacing)' },
            ]}
          />
          <div className="min-w-[200px]">
            <label className="label" htmlFor="text-to-html-title">
              Page title
            </label>
            <input
              id="text-to-html-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={!fullDocument}
            />
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="text-to-html-document"
              label="Wrap in a complete HTML document"
              checked={fullDocument}
              onChange={setFullDocument}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        html ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={html} label="Copy HTML" size="sm" />
              <DownloadButton
                value={html}
                filename="page.html"
                mime="text/html;charset=utf-8"
                label="Download HTML"
                size="sm"
              />
            </div>
            <iframe
              title="HTML preview"
              className="h-[420px] w-full border-2 border-ink bg-card"
              srcDoc={html}
            />
            <pre className="output-area max-h-[240px] overflow-auto whitespace-pre-wrap break-words">
              {html}
            </pre>
          </>
        ) : (
          <EmptyState
            title="Nothing to convert"
            description="Paste some text on the left to generate HTML."
          />
        )
      }
    />
  )
}

/**
 * HTML to Text — strips markup while keeping the line structure.
 */
function HtmlToTextTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [collapseSpaces, setCollapseSpaces] = useState(true)

  const plain = useMemo(() => {
    const converted = htmlToText(text)
    return collapseSpaces
      ? converted.replace(/[ \t]{2,}/g, ' ').replace(/ *\n */g, '\n')
      : converted
  }, [text, collapseSpaces])

  return (
    <ToolShell
      inputTitle="HTML"
      outputTitle="Plain text"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".html,.htm,.txt,text/html,text/plain"
            label="Drop an HTML file here"
            hint="or click to browse — .html"
          />
          <ToolTextArea
            id="html-to-text-input"
            label="HTML source"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="<h1>Hello</h1><p>Some <b>bold</b> text.</p>"
            hint="Scripts and styles are removed, entities are decoded and line breaks are kept."
          />
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="html-to-text-collapse"
              label="Collapse repeated spaces"
              checked={collapseSpaces}
              onChange={setCollapseSpaces}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        plain ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={plain} label="Copy text" size="sm" />
              <DownloadButton
                value={plain}
                filename="document.txt"
                mime="text/plain;charset=utf-8"
                label="Download .txt"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {plain}
            </pre>
          </>
        ) : (
          <EmptyState
            title="Nothing to convert"
            description="Paste some HTML on the left to strip it down to plain text."
          />
        )
      }
    />
  )
}

/**
 * Text ⇄ HTML — two catalogue entries share this component.
 */
export default function TextHtmlTool({ tool }: ToolComponentProps) {
  if (tool.id === 'html-to-text') return <HtmlToTextTool tool={tool} />
  return <TextToHtmlTool tool={tool} />
}
