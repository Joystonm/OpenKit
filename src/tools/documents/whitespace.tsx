import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

interface LineInfo {
  text: string
  /** How the line ended in the source file. */
  ending: 'lf' | 'crlf' | 'cr' | 'none'
}

/** Split text into lines while remembering how each line ended. */
function splitLines(text: string): LineInfo[] {
  const lines: LineInfo[] = []
  const pattern = /\r\n|\r|\n/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    lines.push({
      text: text.slice(lastIndex, match.index),
      ending: match[0] === '\r\n' ? 'crlf' : match[0] === '\r' ? 'cr' : 'lf',
    })
    lastIndex = pattern.lastIndex
  }
  lines.push({ text: text.slice(lastIndex), ending: 'none' })
  return lines
}

const ENDING_MARK: Record<LineInfo['ending'], string> = {
  lf: '↵',
  crlf: '↵',
  cr: '↵',
  none: '',
}

/**
 * Whitespace Visualiser — makes tabs, spaces and line endings visible.
 */
export default function WhitespaceVisualiserTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [showSpaces, setShowSpaces] = useState(true)
  const [showTabs, setShowTabs] = useState(true)
  const [showEndings, setShowEndings] = useState(true)
  const [highlightTrailing, setHighlightTrailing] = useState(true)

  const lines = useMemo(() => splitLines(text), [text])

  const stats = useMemo(() => {
    let tabs = 0
    let spaces = 0
    let trailing = 0
    let indentedWithTab = 0
    let crlf = 0
    let lf = 0
    let cr = 0

    for (const line of lines) {
      for (const ch of line.text) {
        if (ch === '\t') tabs += 1
        else if (ch === ' ') spaces += 1
      }
      if (/[ \t]+$/.test(line.text)) trailing += 1
      if (/^\t+/.test(line.text)) indentedWithTab += 1
      if (line.ending === 'crlf') crlf += 1
      else if (line.ending === 'lf') lf += 1
      else if (line.ending === 'cr') cr += 1
    }

    const kinds = [crlf > 0, lf > 0, cr > 0].filter(Boolean).length
    return { tabs, spaces, trailing, indentedWithTab, crlf, lf, cr, mixed: kinds > 1 }
  }, [lines])

  const visual = useMemo(() => {
    return lines.map((line, index) => {
      const trailingMatch = line.text.match(/[ \t]+$/)
      const body = trailingMatch ? line.text.slice(0, -trailingMatch[0].length) : line.text
      const tail = trailingMatch ? trailingMatch[0] : ''

      const renderBody = body.split('').map((ch, position) => {
        if (ch === '\t' && showTabs) {
          return (
            <span
              key={position}
              className="rounded-sm bg-accent-coral px-0.5 text-accent-ink"
              title="Tab"
            >
              →
            </span>
          )
        }
        if (ch === ' ' && showSpaces) {
          return (
            <span key={position} className="text-ink-400" title="Space">
              ·
            </span>
          )
        }
        return <span key={position}>{ch}</span>
      })

      const renderTail = tail.split('').map((ch, position) => {
        const label = ch === '\t' ? 'Tab' : 'Space'
        const glyph = ch === '\t' ? '→' : '·'
        if (!highlightTrailing) {
          return ch === '\t' && showTabs ? <span key={position}>{glyph}</span> : <span key={position}>{ch === ' ' && showSpaces ? glyph : ch}</span>
        }
        return (
          <span
            key={position}
            className="bg-accent-yellow text-ink"
            title={`Trailing ${label.toLowerCase()}`}
          >
            {ch === '\t' && showTabs ? glyph : ch === ' ' && showSpaces ? glyph : ch}
          </span>
        )
      })

      const ending = showEndings ? (
        <span className="ml-1 text-ink-400" title={`Line ending: ${line.ending}`}>
          {ENDING_MARK[line.ending]}
        </span>
      ) : null

      return (
        <div key={index} className="flex">
          <span className="mr-3 inline-block w-10 shrink-0 select-none text-right text-ink-400">
            {index + 1}
          </span>
          <span className="whitespace-pre-wrap break-all">
            {renderBody}
            {renderTail}
            {ending}
          </span>
        </div>
      )
    })
  }, [lines, showSpaces, showTabs, showEndings, highlightTrailing])

  const plainPreview = useMemo(
    () =>
      lines
        .map((line) => {
          let body = line.text
          if (showSpaces) body = body.replace(/ /g, '·')
          if (showTabs) body = body.replace(/\t/g, '→')
          return showEndings && line.ending !== 'none' ? `${body}↵` : body
        })
        .join('\n'),
    [lines, showSpaces, showTabs, showEndings],
  )

  const hasContent = text.length > 0

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Visualised whitespace"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.json,.js,.ts,.py,.yml,.yaml,text/plain"
            label="Drop a text file here"
            hint="or click to browse — .txt, .md"
          />
          <ToolTextArea
            id="whitespace-input"
            label="Text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste text with tabs and trailing spaces…"
          />
          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3 sm:grid-cols-2">
            <Toggle
              id="ws-spaces"
              label="Show spaces (·)"
              checked={showSpaces}
              onChange={setShowSpaces}
            />
            <Toggle id="ws-tabs" label="Show tabs (→)" checked={showTabs} onChange={setShowTabs} />
            <Toggle
              id="ws-endings"
              label="Show line endings (↵)"
              checked={showEndings}
              onChange={setShowEndings}
            />
            <Toggle
              id="ws-trailing"
              label="Highlight trailing whitespace"
              checked={highlightTrailing}
              onChange={setHighlightTrailing}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        hasContent ? (
          <>
            <StatRow>
              <StatBox label="Tabs" value={stats.tabs.toLocaleString()} tone="coral" />
              <StatBox label="Spaces" value={stats.spaces.toLocaleString()} tone="blue" />
              <StatBox
                label="Trailing whitespace"
                value={`${stats.trailing} line(s)`}
                tone="yellow"
              />
              <StatBox
                label="Line endings"
                value={stats.mixed ? 'Mixed' : 'Consistent'}
                tone={stats.mixed ? 'coral' : 'mint'}
                hint={`${stats.crlf} CRLF · ${stats.lf} LF · ${stats.cr} CR`}
              />
            </StatRow>

            {stats.indentedWithTab > 0 && (
              <p className="hint">
                {stats.indentedWithTab} line(s) are indented with tabs — mixing tabs and spaces can
                break diffs.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={plainPreview} label="Copy visualisation" size="sm" />
              <DownloadButton
                value={plainPreview}
                filename="whitespace.txt"
                mime="text/plain;charset=utf-8"
                label="Download"
                size="sm"
              />
            </div>

            <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card p-2 font-mono text-[12px] leading-5">
              {visual}
            </div>
          </>
        ) : (
          <EmptyState
            title="Nothing to visualise"
            description="Paste text on the left to see where the tabs, spaces and line endings are."
          />
        )
      }
    />
  )
}
