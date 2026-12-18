import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

interface Match {
  start: number
  end: number
  text: string
  line: number
}

/** Escape a string so it can be used inside a regular expression. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Find and Replace in File — searches a text file, replaces matches and lets
 * you download the result.
 */
export default function FindAndReplaceTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [applied, setApplied] = useState(false)

  const regexError = useMemo(() => {
    if (!useRegex || find === '') return null
    try {
      new RegExp(find)
      return null
    } catch (caught) {
      return caught instanceof Error ? caught.message : 'That regular expression is not valid.'
    }
  }, [useRegex, find])

  const matches = useMemo<Match[]>(() => {
    if (find === '' || regexError) return []
    const found: Match[] = []

    if (useRegex) {
      const pattern = new RegExp(find, caseSensitive ? 'g' : 'gi')
      let match: RegExpExecArray | null
      while ((match = pattern.exec(text)) !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex += 1
          continue
        }
        found.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          line: text.slice(0, match.index).split(/\r\n|\r|\n/).length,
        })
      }
      return found
    }

    const hay = caseSensitive ? text : text.toLowerCase()
    const pin = caseSensitive ? find : find.toLowerCase()
    let index = hay.indexOf(pin)
    while (index !== -1) {
      found.push({
        start: index,
        end: index + find.length,
        text: text.slice(index, index + find.length),
        line: text.slice(0, index).split(/\r\n|\r|\n/).length,
      })
      index = hay.indexOf(pin, index + Math.max(1, find.length))
    }
    return found
  }, [text, find, caseSensitive, useRegex, regexError])

  const result = useMemo(() => {
    if (matches.length === 0) return text
    if (useRegex) {
      const pattern = new RegExp(find, caseSensitive ? 'g' : 'gi')
      return text.replace(pattern, replace)
    }
    return text.replace(new RegExp(escapeRegExp(find), caseSensitive ? 'g' : 'gi'), replace)
  }, [text, matches.length, find, replace, useRegex, caseSensitive])

  /** A window of text around the first match, before and after. */
  const preview = useMemo(() => {
    if (matches.length === 0) return null
    const first = matches[0]
    const beforeStart = Math.max(0, first.start - 120)
    const before = text.slice(beforeStart, first.end + 120)

    const replacedFirst = useRegex
      ? text.slice(0, first.start).replace(new RegExp(find, caseSensitive ? 'g' : 'gi'), replace)
      : text.slice(0, first.start).replace(new RegExp(escapeRegExp(find), caseSensitive ? 'g' : 'gi'), replace)
    const afterStart = Math.max(0, replacedFirst.length - 120)
    const after = result.slice(afterStart, afterStart + 240)

    return { before, after }
  }, [matches, text, result, find, replace, useRegex, caseSensitive])

  function applyReplace() {
    setText(result)
    setApplied(true)
  }

  const hasFile = fileName !== '' || text.length > 0

  return (
    <ToolShell
      inputTitle="File"
      outputTitle="Result"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.json,.js,.ts,.py,.html,.xml,.yml,.yaml,.log,text/plain"
            label="Drop a text file here"
            hint="or click to browse — .txt, .md, .csv"
          />

          <div className="min-w-[140px]">
            <label className="label" htmlFor="fr-find">
              Find
            </label>
            <input
              id="fr-find"
              className="input"
              value={find}
              placeholder="Text to find"
              onChange={(event) => {
                setFind(event.target.value)
                setApplied(false)
              }}
            />
          </div>

          <div className="min-w-[140px]">
            <label className="label" htmlFor="fr-replace">
              Replace with
            </label>
            <input
              id="fr-replace"
              className="input"
              value={replace}
              placeholder="Replacement text"
              onChange={(event) => {
                setReplace(event.target.value)
                setApplied(false)
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-2 border-2 border-ink bg-card p-3 sm:grid-cols-2">
            <Toggle
              id="fr-case"
              label="Match case"
              checked={caseSensitive}
              onChange={(checked) => {
                setCaseSensitive(checked)
                setApplied(false)
              }}
            />
            <Toggle
              id="fr-regex"
              label="Regular expression"
              checked={useRegex}
              onChange={(checked) => {
                setUseRegex(checked)
                setApplied(false)
              }}
            />
          </div>

          {regexError && (
            <ErrorState title="Invalid regular expression" message={regexError} />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={applyReplace} disabled={matches.length === 0}>
              Replace {matches.length} match{matches.length === 1 ? '' : 'es'}
            </Button>
            <ResetButton
              onClick={() => {
                reset()
                setFind('')
                setReplace('')
                setApplied(false)
              }}
            />
          </div>

          {fileName && <p className="hint">{fileName}</p>}
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        hasFile ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className={matches.length > 0 ? 'chip chip-coral' : 'chip chip-ink'}>
                {matches.length} match{matches.length === 1 ? '' : 'es'}
              </span>
              {applied && <span className="chip chip-mint">replacements applied</span>}
              <CopyButton value={result} label="Copy result" size="sm" />
              <DownloadButton
                value={result}
                filename={fileName || 'output.txt'}
                mime="text/plain;charset=utf-8"
                label="Download result"
                size="sm"
              />
            </div>

            {matches.length === 0 ? (
              <p className="hint">
                {find === ''
                  ? 'Type something to search for.'
                  : 'No matches found in this file.'}
              </p>
            ) : (
              <>
                <section className="min-w-0">
                  <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    Before / after
                  </h3>
                  {preview && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="border-2 border-ink bg-card p-2">
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                          Before
                        </p>
                        <pre className="max-h-[180px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px]">
                          {preview.before}
                        </pre>
                      </div>
                      <div className="border-2 border-ink bg-accent-mint p-2">
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-600">
                          After
                        </p>
                        <pre className="max-h-[180px] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px]">
                          {preview.after}
                        </pre>
                      </div>
                    </div>
                  )}
                </section>

                <section className="min-w-0">
                  <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    Matches
                  </h3>
                  <div className="max-h-[320px] overflow-auto border-2 border-ink bg-card">
                    <table className="w-full border-collapse text-left font-mono text-[12px]">
                      <thead className="sticky top-0 bg-accent-coral">
                        <tr>
                          <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                            Line
                          </th>
                          <th className="border-b-2 border-r-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                            Found
                          </th>
                          <th className="border-b-2 border-ink px-2 py-1.5 font-display text-[11px] uppercase tracking-wide">
                            Replaced with
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {matches.slice(0, 200).map((match, index) => (
                          <tr key={index} className={index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                            <td className="border-b border-r-2 border-ink-200 px-2 py-1 text-right">
                              {match.line}
                            </td>
                            <td className="max-w-[240px] truncate border-b border-r-2 border-ink-200 px-2 py-1">
                              {match.text}
                            </td>
                            <td className="max-w-[240px] truncate border-b border-ink-200 px-2 py-1">
                              {replace || <span className="text-ink-400">(removed)</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {matches.length > 200 && (
                    <p className="hint">Showing the first 200 of {matches.length} matches.</p>
                  )}
                </section>
              </>
            )}
          </>
        ) : (
          <EmptyState
            title="No file loaded"
            description="Drop a text file on the left to search it and replace text."
          />
        )
      }
    />
  )
}
