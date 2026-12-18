import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { markdownToHtml, stripMarkdown } from '@/utils/text'

export default function MarkdownTool({ tool }: ToolComponentProps) {
  const [markdown, setMarkdown] = useState('')
  const [showSource, setShowSource] = useState(false)

  const html = useMemo(() => markdownToHtml(markdown), [markdown])
  const plain = useMemo(() => stripMarkdown(markdown), [markdown])

  const isHtml = tool.id === 'markdown-to-html'

  if (!isHtml) {
    return (
      <ToolShell
        inputTitle="Markdown"
        outputTitle="Plain text"
        input={
          <>
            <ToolTextArea
              value={markdown}
              onChange={setMarkdown}
              placeholder="# Heading&#10;&#10;Write **Markdown** here…"
              rows={14}
            />
            <Button variant="primary" onClick={() => setMarkdown('')}>
              Clear
            </Button>
          </>
        }
        output={
          <>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={plain} label="Copy text" size="sm" />
              <DownloadButton value={plain} filename="document.txt" label="Download" size="sm" />
            </div>
            <pre className="output-area max-h-[560px] overflow-auto whitespace-pre-wrap break-words">
              {plain || 'Plain text appears here.'}
            </pre>
          </>
        }
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Markdown"
      outputTitle="HTML"
      input={
        <>
          <ToolTextArea
            value={markdown}
            onChange={setMarkdown}
            placeholder="# Heading&#10;&#10;Write **Markdown** here…"
            rows={14}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setMarkdown('')}>
              Clear
            </Button>
            <Button onClick={() => setShowSource((v) => !v)}>
              {showSource ? 'Show preview' : 'Show source'}
            </Button>
          </div>
        </>
      }
      output={
        <>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={html} label="Copy HTML" size="sm" />
            <DownloadButton value={html} filename="document.html" mime="text/html;charset=utf-8" label="Download .html" size="sm" />
            <CopyButton value={plain} label="Copy as text" size="sm" />
          </div>

          {showSource ? (
            <pre className="output-area max-h-[560px] overflow-auto whitespace-pre-wrap break-words">
              {html || 'HTML appears here.'}
            </pre>
          ) : (
            <div
              className="prose-preview max-h-[560px] overflow-auto border-2 border-ink bg-card p-4"
              // The Markdown is escaped before conversion, so only our own tags render.
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </>
      }
    />
  )
}
