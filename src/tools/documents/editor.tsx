import { useMemo, useRef, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { splitWords } from '@/utils/text'
import { ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

interface Match {
  start: number
  end: number
}

/** Find every occurrence of `needle` in `haystack`. */
function findMatches(
  haystack: string,
  needle: string,
  caseSensitive: boolean,
  useRegex: boolean,
): Match[] {
  if (needle === '') return []
  const matches: Match[] = []

  if (useRegex) {
    let pattern: RegExp
    try {
      pattern = new RegExp(needle, caseSensitive ? 'g' : 'gi')
    } catch {
      return []
    }
    let match: RegExpExecArray | null
    while ((match = pattern.exec(haystack)) !== null) {
      if (match[0].length === 0) {
        pattern.lastIndex += 1
        continue
      }
      matches.push({ start: match.index, end: match.index + match[0].length })
    }
    return matches
  }

  const hay = caseSensitive ? haystack : haystack.toLowerCase()
  const pin = caseSensitive ? needle : needle.toLowerCase()
  let index = hay.indexOf(pin)
  while (index !== -1) {
    matches.push({ start: index, end: index + needle.length })
    index = hay.indexOf(pin, index + Math.max(1, needle.length))
  }
  return matches
}

/**
 * Plain Text Editor — a small editor with word counts, find & replace, line
 * numbers and a save-as download.
 */
export default function PlainTextEditorTool(_props: ToolComponentProps) {
  const { fileName, fileSize, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [replaced, setReplaced] = useState(0)
  const gutterRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const words = useMemo(() => splitWords(text).length, [text])
  const lines = useMemo(() => (text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length), [text])

  const matches = useMemo(
    () => findMatches(text, find, caseSensitive, useRegex),
    [text, find, caseSensitive, useRegex],
  )

  const regexError = useMemo(() => {
    if (!useRegex || find === '') return null
    try {
      new RegExp(find)
      return null
    } catch (caught) {
      return caught instanceof Error ? caught.message : 'That regular expression is not valid.'
    }
  }, [useRegex, find])

  function jumpToMatch(index: number) {
    const node = textareaRef.current
    const match = matches[index]
    if (!node || !match) return
    node.focus()
    node.setSelectionRange(match.start, match.end)
    // Scroll the match into view.
    const before = text.slice(0, match.start).split('\n').length - 1
    const lineHeight = 20
    node.scrollTop = Math.max(0, before * lineHeight - 80)
    if (gutterRef.current) gutterRef.current.scrollTop = node.scrollTop
  }

  function replaceAll() {
    if (matches.length === 0) return
    let result: string
    if (useRegex) {
      const pattern = new RegExp(find, caseSensitive ? 'g' : 'gi')
      result = text.replace(pattern, replace)
    } else {
      result = text.replace(new RegExp(escapeRegExp(find), caseSensitive ? 'g' : 'gi'), replace)
    }
    setText(result)
    setReplaced(matches.length)
  }

  const hasContent = text.length > 0

  return (
    <ToolShell
      inputTitle="Editor"
      outputTitle="Summary"
      inputAccent="mint"
      outputAccent="blue"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.json,.log,text/plain"
            label="Drop a text file here"
            hint="or click to browse — .txt, .md"
          />

          <div className="flex flex-wrap items-center gap-2 border-2 border-ink bg-card p-2">
            <div className="min-w-[140px] flex-1">
              <label className="label" htmlFor="editor-find">
                Find
              </label>
              <input
                id="editor-find"
                className="input"
                value={find}
                placeholder="Text to find"
                onChange={(event) => {
                  setFind(event.target.value)
                  setReplaced(0)
                }}
              />
            </div>
            <div className="min-w-[140px] flex-1">
              <label className="label" htmlFor="editor-replace">
                Replace with
              </label>
              <input
                id="editor-replace"
                className="input"
                value={replace}
                placeholder="Replacement"
                onChange={(event) => setReplace(event.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3 sm:grid-cols-2">
            <Toggle
              id="editor-case"
              label="Match case"
              checked={caseSensitive}
              onChange={(checked) => {
                setCaseSensitive(checked)
                setReplaced(0)
              }}
            />
            <Toggle
              id="editor-regex"
              label="Regular expression"
              checked={useRegex}
              onChange={(checked) => {
                setUseRegex(checked)
                setReplaced(0)
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => jumpToMatch(matches.length > 0 ? 0 : -1)}
              disabled={matches.length === 0}
            >
              Find first
            </Button>
            <Button size="sm" onClick={replaceAll} disabled={matches.length === 0}>
              Replace all
            </Button>
            <ResetButton onClick={reset} />
          </div>

          <div className="flex min-h-[420px] overflow-hidden border-2 border-ink bg-card">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="min-w-[48px] overflow-hidden border-r-2 border-ink bg-paper py-2 text-right font-mono text-[12px] leading-5 text-ink-400"
            >
              {Array.from({ length: Math.max(1, lines) }, (_, index) => (
                <div key={index} className="pr-2">
                  {index + 1}
                </div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              aria-label="Text editor"
              className="min-h-[420px] flex-1 resize-y border-0 bg-card p-2 font-mono text-[13px] leading-5 outline-none focus:outline-none"
              value={text}
              spellCheck={false}
              placeholder="Start typing, or drop a file above…"
              onChange={(event) => setText(event.target.value)}
              onScroll={(event) => {
                if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop
              }}
            />
          </div>

          {regexError && (
            <p className="hint text-coral">Invalid regular expression — {regexError}</p>
          )}
          {fileName && (
            <p className="hint">
              {fileName} · {(fileSize / 1024).toFixed(1)} KB
            </p>
          )}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-blue">{words.toLocaleString()} words</span>
            <span className="chip chip-mint">{text.length.toLocaleString()} characters</span>
            <span className="chip chip-yellow">{lines.toLocaleString()} lines</span>
            <CopyButton value={text} label="Copy text" size="sm" />
            <DownloadButton
              value={text}
              filename={fileName || 'notes.txt'}
              mime="text/plain;charset=utf-8"
              label="Download"
              size="sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {find !== '' && (
              <span className={matches.length > 0 ? 'chip chip-coral' : 'chip chip-ink'}>
                {matches.length} match{matches.length === 1 ? '' : 'es'}
              </span>
            )}
            {replaced > 0 && <span className="chip chip-mint">{replaced} replaced</span>}
          </div>

          {hasContent ? (
            <section className="min-w-0">
              <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Preview
              </h3>
              <pre className="output-area max-h-[320px] overflow-auto whitespace-pre-wrap break-words">
                {text}
              </pre>
            </section>
          ) : (
            <EmptyState
              title="The editor is empty"
              description="Load a file or start typing in the editor on the left."
            />
          )}
        </>
      }
    />
  )
}

/** Escape a string so it can be used inside a regular expression. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
