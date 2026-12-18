import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
} from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { markdownToHtml, splitWords } from '@/utils/text'

/**
 * A Markdown editor.
 *
 * The preview is rendered from the same converter the Markdown-to-HTML tool
 * uses, so what you see in the preview is what that tool produces.
 */

const SAMPLE = `# Notes

Write **Markdown** on the left and see the rendered result on the right.

- Format the text with the toolbar
- Links like [OpenKit](https://outgoing-mongoose-664.convex.site) work
- Inline \`code\` and code blocks work too

> Everything runs in your browser.
`

/** One entry in the formatting toolbar. */
interface FormatAction {
  id: string
  label: string
  icon: typeof Bold
  /** The text inserted when nothing is selected. */
  placeholder: string
  /** Wrap the selection in these markers. */
  wrap?: [string, string]
  /** Put these markers on their own line around the selection. */
  block?: string
}

const ACTIONS: FormatAction[] = [
  { id: 'bold', label: 'Bold', icon: Bold, placeholder: 'bold text', wrap: ['**', '**'] },
  { id: 'italic', label: 'Italic', icon: Italic, placeholder: 'italic text', wrap: ['_', '_'] },
  {
    id: 'strike',
    label: 'Strikethrough',
    icon: Strikethrough,
    placeholder: 'struck text',
    wrap: ['~~', '~~'],
  },
  { id: 'h1', label: 'Heading 1', icon: Heading1, placeholder: 'Heading', block: '# ' },
  { id: 'h2', label: 'Heading 2', icon: Heading2, placeholder: 'Heading', block: '## ' },
  { id: 'bullet', label: 'Bullet list', icon: List, placeholder: 'List item', block: '- ' },
  { id: 'ordered', label: 'Numbered list', icon: ListOrdered, placeholder: 'List item', block: '1. ' },
  { id: 'quote', label: 'Quote', icon: Quote, placeholder: 'Quoted text', block: '> ' },
  { id: 'code', label: 'Code', icon: Code, placeholder: 'code', wrap: ['`', '`'] },
  { id: 'link', label: 'Link', icon: Link, placeholder: 'link text', wrap: ['[', '](https://)'] },
]

export default function MarkdownEditorTool(_props: ToolComponentProps) {
  const [markdown, setMarkdown] = useState(SAMPLE)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const html = useMemo(() => markdownToHtml(markdown), [markdown])

  const wordCount = useMemo(
    () => splitWords(markdown.replace(/```[\s\S]*?```/g, ' ')).length,
    [markdown],
  )
  const characterCount = markdown.length
  const lineCount = markdown.length === 0 ? 0 : markdown.split('\n').length

  /**
   * Apply a formatting action to the current selection.
   *
   * The textarea keeps focus and the caret lands after the inserted text, so
   * the user can keep typing.
   */
  const applyFormat = useCallback((action: FormatAction) => {
    const textarea = textareaRef.current
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selected = markdown.slice(start, end)
    const value = selected || action.placeholder

    let next: string
    let caret: number

    if (action.wrap) {
      const [open, close] = action.wrap
      next = markdown.slice(0, start) + open + value + close + markdown.slice(end)
      // Put the caret inside the wrapper so the user can type there.
      caret = start + open.length + value.length
    } else {
      const prefix = action.block ?? ''
      next = markdown.slice(0, start) + prefix + value + markdown.slice(end)
      caret = start + prefix.length + value.length
    }

    setMarkdown(next)

    // The textarea is uncontrolled for the caret, so restore it after the
    // value lands.
    requestAnimationFrame(() => {
      textarea.focus()
      textarea.setSelectionRange(caret, caret)
    })
  }, [markdown])

  const reset = () => {
    setMarkdown('')
    textareaRef.current?.focus()
  }

  return (
    <ToolShell
      inputTitle="Markdown"
      outputTitle="Preview"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-wrap gap-1.5">
            {ACTIONS.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.id}
                  type="button"
                  title={action.label}
                  aria-label={action.label}
                  onClick={() => applyFormat(action)}
                  className="flex h-8 w-8 items-center justify-center border-2 border-ink bg-card transition-transform hover:-translate-y-[2px] hover:bg-accent-yellow"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              )
            })}
          </div>

          <textarea
            ref={textareaRef}
            className="textarea font-mono text-[13px]"
            rows={18}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="# Your title&#10;&#10;Start writing…"
            spellCheck={false}
            aria-label="Markdown source"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset}>
              Clear
            </Button>
            <Button onClick={() => setMarkdown(SAMPLE)}>Load example</Button>
          </div>
        </>
      }
      output={
        <>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={html} label="Copy HTML" size="sm" />
            <CopyButton value={markdown} label="Copy Markdown" size="sm" />
            <DownloadButton
              value={markdown}
              filename="document.md"
              mime="text/markdown;charset=utf-8"
              label="Download .md"
              size="sm"
            />
            <DownloadButton
              value={html}
              filename="document.html"
              mime="text/html;charset=utf-8"
              label="Download .html"
              size="sm"
            />
          </div>

          {markdown.trim() === '' ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              The preview appears here as you type.
            </div>
          ) : (
            <div className="prose-preview max-h-[560px] overflow-auto border-2 border-ink bg-card p-4">
              {/* The Markdown is escaped before conversion, so only our own tags render. */}
              <div dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          )}

          <StatRow>
            <StatBox label="Words" value={wordCount} tone="yellow" />
            <StatBox label="Characters" value={characterCount} tone="blue" />
            <StatBox label="Lines" value={lineCount} tone="mint" />
            <StatBox label="Reading time" value={`${Math.max(1, Math.ceil(wordCount / 225))} min`} />
          </StatRow>
        </>
      }
    />
  )
}
